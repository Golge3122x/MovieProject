"use strict";

function movieScore(movie) {
    return Number(movie.movieIMDBPoint).toFixed(1);
}

function posterAddress(path) {
    const value = path?.trim().replace(/^~\//, "/");
    if (!value || value.includes("\\") || value.startsWith("//")) return "";
    if (/^\/Movie\/Poster\/[a-f0-9]{32}$/i.test(value)) return movieApi.posterUrl(value);
    if (!/^https?:\/\//i.test(value) && !value.startsWith("/") && !/\.(avif|jpe?g|png|webp|gif|svg)([?#]|$)/i.test(value)) return "";
    try {
        const url = new URL(value, document.baseURI);
        if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch { /* Geçersiz adreslerde film adıyla oluşturulan kapağı kullan. */ }
    return "";
}

function setPoster(container, movie, lazy = false, onError, previewUrl) {
    container.querySelector("img")?.remove();
    let cover = container.querySelector(".cover-art");
    if (!cover) {
        cover = document.createElement("span");
        cover.className = "cover-art";
        cover.setAttribute("aria-hidden", "true");
        cover.append(icon("reel"), document.createElement("strong"));
        container.prepend(cover);
    }
    const title = movie.movieName?.trim() || "Film adı";
    const palette = Array.from(title).reduce((value, letter) => value + letter.codePointAt(0), 0);
    cover.dataset.palette = palette % 4;
    cover.lastElementChild.textContent = title;
    const address = previewUrl || posterAddress(movie.photoPath);
    if (!address) return;
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    if (lazy) image.loading = "lazy";
    image.onerror = () => {
        if (!image.isConnected) return;
        image.remove();
        onError?.();
    };
    cover.after(image);
    image.src = address;
}

function moviePreview(movie, showArrow = true) {
    const cover = document.createElement("span");
    cover.className = "poster";
    setPoster(cover, movie, true);
    const summary = document.createElement("span");
    summary.className = "preview-info";
    const name = document.createElement("strong");
    name.textContent = movie.movieName;
    const details = document.createElement("span");
    const score = document.createElement("b");
    score.textContent = "★ " + movieScore(movie);
    details.append(score);
    if (movie.isSeries) details.append(" · Dizi");
    const genres = catalog.genres(movie.movieID).slice(0, 2);
    if (genres.length) details.append(" · " + genres.map(c => c.categoryName).join(", "));
    summary.append(name, details);
    const preview = document.createDocumentFragment();
    preview.append(cover, summary);
    if (showArrow) preview.append(icon("right"));
    return preview;
}

function createPager(container, goTo) {
    const pageSize = 12;
    let page = 1;

    function button(number, label) {
        const item = document.createElement("button");
        item.type = "button";
        item.textContent = label || number;
        if (number === page) item.setAttribute("aria-current", "page");
        else item.addEventListener("click", () => goTo(number));
        return item;
    }

    function slice(items) {
        const total = Math.ceil(items.length / pageSize);
        page = Math.max(1, Math.min(page, total));
        container.replaceChildren();
        container.hidden = total <= 1;
        if (total <= 1) return items;

        const prev = button(page - 1, "Önceki");
        const next = button(page + 1, "Sonraki");
        prev.disabled = page === 1;
        next.disabled = page === total;
        prev.prepend(icon("right"));
        next.append(icon("right"));
        container.append(prev);
        const first = Math.max(1, Math.min(page - 2, total - 4));
        for (let i = first; i <= Math.min(first + 4, total); i++) container.append(button(i));
        container.append(next);
        const start = (page - 1) * pageSize;
        return items.slice(start, start + pageSize);
    }

    return { slice, setPage(number) { page = number; }, get page() { return page; } };
}

function catalogHash(page) {
    return page > 1 ? "#filmler/" + page : "#filmler";
}

function createMovieCatalog() {
    const list = find("#movie-list");
    const template = find("#movie-card");
    const kind = find("#catalog-kind");
    const sort = find("#catalog-sort");
    const count = find("#catalog-count");
    const sortBy = {
        latest: (a, b) => b.movieID - a.movieID,
        score: (a, b) => b.movieIMDBPoint - a.movieIMDBPoint || a.movieID - b.movieID,
        name: (a, b) => a.movieName.localeCompare(b.movieName, "tr")
    };
    const remove = find("#remove-item");
    const pager = createPager(find("#movie-pages"), number => {
        location.hash = catalogHash(number);
    });
    let previousSelection = "all:";
    let previousFilter = null;
    let renderedPage;
    let movies = [];
    let showcaseIds = [];
    let showcaseError = "";
    let links = new Map();
    let busy = true;
    let error = "";
    let revision = 0;
    let removeAction;

    function genres(id) {
        const ids = links.get(id);
        return ids ? categories.filter(category => ids.has(category.categoryID)) : [];
    }

    function suggestions(id) {
        const selected = [...(links.get(id) || [])];
        return movies.filter(movie => movie.movieID !== id)
            .map(movie => {
                const ids = links.get(movie.movieID);
                const shared = selected.filter(category => ids?.has(category)).length;
                return { movie, shared };
            })
            .sort((a, b) => b.shared - a.shared || b.movie.movieIMDBPoint - a.movie.movieIMDBPoint)
            .slice(0, 3)
            .map(item => item.movie);
    }

    function filter() {
        const selected = [...activeCategories.keys()];
        const key = kind.value + ":" + selected.join(",");
        if (key !== previousSelection || previousFilter !== activeMovieFilter) {
            previousSelection = key;
            previousFilter = activeMovieFilter;
            pager.setPage(1);
            renderedPage = null;
        }
        if (!busy && !error) {
            if (renderedPage === pager.page) return;
            const { actor, query } = activeMovieFilter || {};
            let matches = movies;
            if (kind.value !== "all") matches = matches.filter(movie => !!movie.isSeries === (kind.value === "series"));
            if (actor) matches = matches.filter(movie => actor.roles.has(movie.movieID));
            if (query) matches = rankedMatches(matches, movie => movie.movieName, query).items;
            if (selected.length)
                matches = matches.filter(movie => selected.some(id => links.get(movie.movieID)?.has(id)));
            sort.querySelector('[value="catalog"]').textContent = query ? "En alakalı" : "Katalog sırası";
            const compare = sortBy[sort.value];
            const ordered = compare ? [...matches].sort(compare) : matches;
            list.replaceChildren(...pager.slice(ordered).map(card));
            count.textContent = matches.length + (kind.value === "series" ? " dizi" : kind.value === "movies" ? " film" : " içerik");
            renderedPage = pager.page;
            const address = catalogHash(pager.page);
            if (location.hash.startsWith("#filmler/") && location.hash !== address)
                history.replaceState(null, "", address);
            find(".film-nav a").href = address;
        } else {
            count.textContent = "";
            renderedPage = null;
            list.replaceChildren();
            find("#movie-pages").hidden = true;
        }
        find(".movie-empty p").textContent = busy ? "Filmler yükleniyor…" : error ||
            (activeMovieFilter || activeCategories.size || kind.value !== "all" ? "Seçilen filtrelere uygun içerik bulunamadı." : "Henüz içerik eklenmedi.");
        find(".movie-empty [data-action=reload-movies]").hidden = !error;
    }

    function card(movie) {
        const item = template.content.firstElementChild.cloneNode(true);
        item.querySelector("a").href = "#film/" + movie.movieID;
        item.querySelector("h3").textContent = movie.movieName;
        item.querySelector(".movie-score").textContent = movieScore(movie);
        if (movie.isSeries) {
            const badge = document.createElement("span");
            badge.className = "series-badge";
            badge.textContent = "Dizi";
            item.querySelector(".poster").append(badge);
        }
        item.querySelector(".movie-genres").textContent = genres(movie.movieID).map(c => c.categoryName).join(" · ");
        setPoster(item.querySelector(".poster"), movie, true);
        return item;
    }

    function render() {
        renderedPage = null;
        filter();
        moviePanel.render();
        filmPage.refreshCatalog();
        globalSearch.refresh();
        showcase.refresh();
        showcasePanel.render();
    }

    async function load() {
        const request = ++revision;
        busy = true;
        error = "";
        moviePanel.render();
        showcasePanel.render();
        filter();
        try {
            const [items, connections, order] = await Promise.all([
                movieApi.movies(), movieApi.movieCategories(), movieApi.showcase().catch(() => null)
            ]);
            if (request !== revision) return;
            showcaseError = Array.isArray(order) ? "" : "Vitrin sırası yüklenemedi. API sürümünü ve bağlantıyı kontrol et.";
            showcaseIds = Array.isArray(order) ? order : [];
            links = new Map();
            for (const { movieID, categoryID } of connections) {
                if (!links.has(movieID)) links.set(movieID, new Set());
                links.get(movieID).add(categoryID);
            }
            // Yeni eklenen filmler önceki sayfalardaki sırayı değiştirmesin.
            movies = items.sort((a, b) => a.movieID - b.movieID);
        } catch (e) {
            if (request !== revision) return;
            error = e.message;
            movies = [];
            links.clear();
        } finally {
            if (request === revision) {
                busy = false;
                render();
            }
        }
    }

    function askRemove(title, question, action, confirmText = "Sil") {
        removeAction = action;
        find("#remove-title").textContent = title;
        remove.querySelector(".question").textContent = question;
        remove.querySelector("[type=submit]").textContent = confirmText;
        showError(remove);
        remove.showModal();
    }

    onSubmit(remove.querySelector("form"), async () => {
        await removeAction();
        remove.close();
    });

    kind.addEventListener("change", () => {
        pager.setPage(1);
        renderedPage = null;
        filter();
    });

    sort.addEventListener("change", () => {
        pager.setPage(1);
        renderedPage = null;
        filter();
    });

    return {
        load, render, filter, genres, suggestions, askRemove, setPage: pager.setPage,
        get showcaseIds() { return showcaseIds; },
        get showcaseError() { return showcaseError; },
        setShowcase(ids) {
            showcaseIds = ids;
            showcaseError = "";
            showcase.refresh();
            showcasePanel.render();
        },
        get movies() { return movies; },
        get busy() { return busy; },
        get error() { return error; }
    };
}

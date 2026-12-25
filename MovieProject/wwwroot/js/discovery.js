"use strict";

function searchKey(value) {
    return value.trim().toLocaleLowerCase("tr").replaceAll("ı", "i");
}

function catalogSearchKey(value) {
    return searchKey(value).normalize("NFD").replace(/\p{M}/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ").trim() || searchKey(value);
}

// Küçük puan daha yakın eşleşme demek. Örneğin "ay" için Ay, Ay Işığı, Ayla, Hayat.
function matchRank(name, query, words) {
    if (name === query) return 0;
    if (name.startsWith(query + " ")) return 1;
    if ((" " + name + " ").includes(" " + query + " ")) return 2;
    if (name.startsWith(query)) return 3;
    if (name.includes(" " + query)) return 4;
    if (name.includes(query)) return 5;
    if (words.length > 1 && words.every(word => name.includes(word))) {
        return name.split(" ").length === words.length ? 6 : 7;
    }
    return Infinity;
}

const searchOrder = new Intl.Collator("tr", { numeric: true });

function rankedMatches(items, getName, value) {
    const query = catalogSearchKey(value);
    if (!query) return { items, rank: Infinity };
    const exact = value.trim().toLocaleLowerCase("tr");
    const words = query.split(" ");
    const hits = [];
    for (const item of items) {
        const title = getName(item);
        const name = catalogSearchKey(title);
        const rank = name === query && title.trim().toLocaleLowerCase("tr") === exact
            ? -1 : matchRank(name, query, words);
        if (Number.isFinite(rank)) hits.push({ item, name, rank });
    }
    hits.sort((a, b) => a.rank - b.rank || searchOrder.compare(a.name, b.name));
    return { items: hits.map(hit => hit.item), rank: hits[0]?.rank ?? Infinity };
}

function initCatalogSearch(root) {
    const dialog = root.closest("dialog");
    const input = root.querySelector("input");
    const results = root.querySelector(".search-results");
    const empty = root.querySelector(".search-empty");
    const status = root.querySelector(".match-count");
    const directory = find("#search-directory");
    const directoryInput = find("#directory-query");
    const directoryList = find("#directory-results");
    const pages = find("#directory-pages");
    const previewLimit = 4;
    const pager = createPager(pages, number => {
        location.hash = directoryHash(currentGroup, directoryInput.value, number);
    });
    let currentGroup;
    let actorItems = [];
    let actorBusy = false;
    let actorError = "";

    const films = {
        list: root.querySelector(".film-matches"),
        get items() { return catalog.movies; },
        get message() { return catalog.busy ? "Filmler yükleniyor…" : catalog.error; },
        get retry() { return catalog.error && catalog.load; },
        name: movie => movie.movieName,
        select(movie) { location.hash = "#film/" + movie.movieID; }
    };
    const actors = {
        list: root.querySelector(".actor-matches"),
        slug: "oyuncular", title: "Oyuncular", label: "oyuncu",
        get items() { return actorItems; },
        get message() { return actorBusy ? "Oyuncular yükleniyor…" : actorError; },
        get retry() { return actorError && loadActors; },
        name: actor => actor.fullName,
        select: filmCast.openProfile
    };
    const genres = {
        list: root.querySelector(".genre-matches"),
        slug: "kategoriler", title: "Kategoriler", label: "kategori",
        get items() { return categories; },
        get message() { return loading ? "Kategoriler yükleniyor…" : loadError; },
        get retry() { return loadError && loadCategories; },
        name: category => category.categoryName,
        select(category) {
            resetFilters();
            toggleCategory(category.categoryID);
            showMovies();
        }
    };
    const groups = [films, actors, genres];

    function choice(group, item) {
        const button = document.createElement("button");
        button.type = "button";
        if (group === films) {
            button.append(moviePreview(item));
        } else {
            if (group === actors) {
                const photo = document.createElement("span");
                photo.className = "portrait";
                setPortrait(photo, item);
                button.setAttribute("aria-haspopup", "dialog");
                button.append(photo);
            }
            const name = document.createElement("strong");
            name.textContent = group.name(item);
            button.append(name, icon("right"));
        }
        button.addEventListener("click", () => {
            if (dialog.open) dialog.close();
            input.value = "";
            group.select(item);
        });
        return button;
    }

    function notice(group) {
        const note = document.createElement("p");
        note.textContent = group.message || "Aramana uygun sonuç bulunamadı.";
        if (group.retry) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = "Tekrar dene";
            button.addEventListener("click", group.retry);
            note.append(button);
        }
        return note;
    }

    function preview(group) {
        const { list } = group;
        const section = list.closest("section");
        const { items, rank } = rankedMatches(group.message ? [] : group.items, group.name, input.value);
        const total = items.length;
        section.hidden = !total && !group.message;
        section.querySelector("h3 span").textContent = !total ? "" : total > previewLimit ? previewLimit + " / " + total : total;
        section.querySelector(".more-matches").hidden = total <= previewLimit;
        if (group.message) list.replaceChildren(notice(group));
        else list.replaceChildren(...items.slice(0, previewLimit).map(item => choice(group, item)));
        return { section, rank, total };
    }

    function render() {
        // Geç yüklenen bir grup, ok tuşlarıyla seçilmiş sonucu kaybettirmesin.
        const focused = document.activeElement;
        const parent = results.contains(focused) ? focused.parentElement : null;
        const position = parent ? [...parent.children].indexOf(focused) : -1;
        const choices = groups.map(preview);
        status.textContent = choices[0].total + " içerik, " + choices[1].total + " oyuncu, " + choices[2].total + " kategori";
        // En iyi eşleşen grup aynı zamanda Enter ile açılacak ilk sonucu içerir.
        choices.sort((a, b) => a.rank - b.rank);
        for (const group of choices) empty.before(group.section);
        empty.hidden = choices.some(group => !group.section.hidden);
        empty.textContent = input.value.trim() ? "Aramana uygun sonuç bulunamadı." : "Henüz içerik eklenmedi.";
        results.hidden = false;
        if (parent) (parent.children[position] || input).focus();
        else if (focused === input) results.scrollTop = 0;
    }

    function directoryHash(group, query, page = 1) {
        const path = "#ara/" + group.slug + (page > 1 ? "/" + page : "");
        return query ? path + "?" + new URLSearchParams({ q: query }) : path;
    }

    function renderDirectory() {
        const count = find("#directory-count");
        const group = currentGroup;
        if (group.message) {
            count.textContent = "";
            pages.hidden = true;
            directoryList.replaceChildren(notice(group));
            return;
        }
        const { items } = rankedMatches(group.items, group.name, directoryInput.value);
        count.textContent = items.length + " " + group.label;
        const page = pager.slice(items);
        if (page.length) directoryList.replaceChildren(...page.map(item => choice(group, item)));
        else directoryList.replaceChildren(notice(group));
    }

    function showDirectory(route) {
        directory.hidden = !route;
        if (!route) return;
        const [, slug, page, params] = route;
        currentGroup = slug === actors.slug ? actors : genres;
        find("#directory-title").textContent = currentGroup.title;
        directoryInput.placeholder = currentGroup === actors ? "Oyuncu ara" : "Kategori ara";
        directoryInput.value = (new URLSearchParams(params).get("q") || "").slice(0, 120);
        pager.setPage(Number(page || 1));
        if (currentGroup === actors && !actorItems.length && !actorBusy) loadActors();
        else renderDirectory();
    }

    directoryInput.addEventListener("input", () => {
        pager.setPage(1);
        history.replaceState(null, "", directoryHash(currentGroup, directoryInput.value));
        renderDirectory();
    });

    for (const group of groups) {
        const more = group.list.closest("section").querySelector(".more-matches");
        more.addEventListener("click", () => {
            const query = input.value.trim();
            dialog.close();
            input.value = "";
            if (group === films) showFilteredMovies(query ? { query } : null);
            else location.hash = directoryHash(group, query);
        });
    }

    async function loadActors() {
        if (actorBusy) return;
        actorBusy = true;
        actorError = "";
        refresh();
        try {
            actorItems = await movieApi.actors();
        } catch {
            actorItems = [];
            actorError = "Oyuncular yüklenemedi.";
        } finally {
            actorBusy = false;
            refresh();
        }
    }

    function refresh() {
        if (dialog.open) render();
        if (!directory.hidden) renderDirectory();
    }

    function open() {
        if (!dialog.open) dialog.showModal();
        results.scrollTop = 0;
        if (actorBusy || (!directory.hidden && currentGroup === actors)) render();
        else loadActors();
        input.focus();
        input.select();
    }

    input.addEventListener("input", render);
    root.querySelector("form").addEventListener("submit", event => {
        event.preventDefault();
        if (input.value.trim()) results.querySelector("section:not([hidden]) > div > button")?.click();
    });
    root.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            dialog.close();
            return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const choices = [input, ...results.querySelectorAll("section:not([hidden]) button:not([hidden])")];
        const step = event.key === "ArrowDown" ? 1 : -1;
        choices[(choices.indexOf(document.activeElement) + step + choices.length) % choices.length].focus();
    });
    dialog.addEventListener("close", () => results.hidden = true);
    return { open, refresh, showDirectory };
}

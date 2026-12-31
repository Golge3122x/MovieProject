import { createPager } from "../core/pager.js";
import { find, icon } from "../core/ui.js";
import * as categoriesService from "../services/categories.js";
import * as moviesService from "../services/movies.js";
import * as showcaseService from "../services/showcase.js";
import { movieScore, setPoster } from "./poster.js";
import { rankedMatches, searchKey } from "./search-rank.js";
import { categories, filterCount, selection } from "./state.js";

export function moviePreview(movie, showArrow = true) {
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
    if (genres.length) details.append(" · " + genres.map((c) => c.categoryName).join(", "));
    summary.append(name, details);
    const preview = document.createDocumentFragment();
    preview.append(cover, summary);
    if (showArrow) preview.append(icon("right"));
    return preview;
}

function catalogHash(page) {
    return page > 1 ? "#filmler/" + page : "#filmler";
}

function createMovieCatalog() {
    const list = find("#movie-list");
    const template = find("#movie-card");
    const sort = find("#catalog-sort");
    const count = find("#catalog-count");
    const resultCount = find("#result-count");
    const filterHint = find("#filter-hint");
    const sortBy = {
        latest: (a, b) =>
            (Date.parse(b.createDate) || 0) - (Date.parse(a.createDate) || 0) || b.movieID - a.movieID,
        score: (a, b) => b.movieIMDBPoint - a.movieIMDBPoint || a.movieID - b.movieID,
        name: (a, b) => a.movieName.localeCompare(b.movieName, "tr")
    };
    const pager = createPager(find("#movie-pages"), (number) => {
        location.hash = catalogHash(number);
    });
    let renderedPage;
    let movies = [];
    let showcaseIds = [];
    let showcaseError = "";
    let links = new Map();
    let busy = true;
    let error = "";
    let revision = 0;

    function genres(id) {
        const ids = links.get(id);
        return ids ? categories.filter((category) => ids.has(category.categoryID)) : [];
    }

    function searchByNameOrGenre(query) {
        return movies.filter((movie) => {
            if (searchKey(movie.movieName).includes(query)) return true;
            return genres(movie.movieID).some((category) =>
                searchKey(category.categoryName).includes(query)
            );
        });
    }

    function suggestions(id) {
        const selected = [...(links.get(id) || [])];
        return movies
            .filter((movie) => movie.movieID !== id)
            .map((movie) => {
                const ids = links.get(movie.movieID);
                const shared = selected.filter((category) => ids?.has(category)).length;
                return { movie, shared };
            })
            .sort((a, b) => b.shared - a.shared || b.movie.movieIMDBPoint - a.movie.movieIMDBPoint)
            .slice(0, 3)
            .map((item) => item.movie);
    }

    function matchingMovies(filters) {
        const { kind, query } = filters;
        const selected = [...filters.categories.keys()];
        const actors = [...filters.actors.values()];
        const directors = [...filters.directors.values()];
        // Aynı grupta bir eşleşme yeterli. Farklı gruplarda her koşul sağlanmalı.
        const matches = movies.filter(
            ({ movieID, isSeries }) =>
                (kind === "all" || !!isSeries === (kind === "series")) &&
                (!selected.length || selected.some((id) => links.get(movieID)?.has(id))) &&
                (!actors.length || actors.some((actor) => actor.roles.has(movieID))) &&
                (!directors.length || directors.some((director) => director.roles.has(movieID)))
        );
        return query ? rankedMatches(matches, (movie) => movie.movieName, query).items : matches;
    }

    function optionCounts(group, items) {
        // Seçenek sayıları diğer gruplara göre hesaplanır. Örneğin "Diziler" seçilince
        // her kategoride kaç dizi olduğunu o kategoriyi seçmeden de görebilirsin.
        const candidates = matchingMovies({ ...selection, [group]: new Map() });
        const totals = new Map();
        if (group === "categories") {
            for (const movie of candidates) {
                for (const id of links.get(movie.movieID) || []) {
                    totals.set(id, (totals.get(id) || 0) + 1);
                }
            }
        } else {
            const ids = new Set(candidates.map((movie) => movie.movieID));
            for (const person of items) {
                let total = 0;
                for (const id of person.roles.keys()) if (ids.has(id)) total++;
                totals.set(person.actorID ?? person.directorID, total);
            }
        }
        return totals;
    }

    function filter() {
        find("#filmler").setAttribute("aria-busy", String(busy));
        if (!busy && !error) {
            if (renderedPage === pager.page) return;
            const { kind, query } = selection;
            const matches = matchingMovies(selection);
            sort.querySelector('[value="catalog"]').textContent = query
                ? "En alakalı"
                : "Katalog sırası";
            const compare = sortBy[sort.value];
            const ordered = compare ? [...matches].sort(compare) : matches;
            list.replaceChildren(...pager.slice(ordered).map(card));
            const labels = { movies: "film", series: "dizi", all: "yapım" };
            count.textContent = matches.length + " " + labels[kind];
            resultCount.textContent = matches.length;
            resultCount.hidden = false;
            if (filterHint) filterHint.hidden = matches.length > 0 || !filterCount();
            renderedPage = pager.page;
            const address = catalogHash(pager.page);
            if (location.hash.startsWith("#filmler/") && location.hash !== address)
                history.replaceState(null, "", address);
        } else {
            count.textContent = "";
            resultCount.hidden = true;
            if (filterHint) filterHint.hidden = true;
            renderedPage = null;
            list.replaceChildren();
            find("#movie-pages").hidden = true;
        }
        const filtered = filterCount() > 0;
        find(".movie-empty [data-action=all]").hidden = busy || !!error || !filtered;
        find(".movie-empty p").textContent = busy
            ? "Filmler yükleniyor…"
            : error ||
              (filtered ? "Seçilen filtrelere uygun içerik bulunamadı." : "Henüz içerik eklenmedi.");
        find(".movie-empty [data-action=reload-movies]").hidden = !error;
        find(".movie-empty").classList.toggle("load-error", !!error);
    }

    function card(movie) {
        const item = template.content.firstElementChild.cloneNode(true);
        item.querySelector("a").href = "#film/" + movie.movieID;
        item.querySelector("h3").textContent = movie.movieName;
        const score = item.querySelector(".movie-score");
        score.textContent = movieScore(movie);
        score.setAttribute("aria-label", "IMDb " + score.textContent);
        if (movie.isSeries) {
            const badge = document.createElement("span");
            badge.className = "series-badge";
            badge.textContent = "Dizi";
            item.querySelector(".poster").append(badge);
        }
        item.querySelector(".movie-genres").textContent = genres(movie.movieID)
            .map((c) => c.categoryName)
            .join(" · ");
        setPoster(item.querySelector(".poster"), movie, true);
        return item;
    }

    function render() {
        renderedPage = null;
        filter();
        changes.dispatchEvent(new Event("change"));
    }

    async function load() {
        const request = ++revision;
        busy = true;
        error = "";
        changes.dispatchEvent(new Event("change"));
        filter();
        try {
            const [items, connections, order] = await Promise.all([
                moviesService.list(),
                categoriesService.movieLinks(),
                showcaseService.list().catch(() => null)
            ]);
            if (request !== revision) return;
            showcaseError = Array.isArray(order)
                ? ""
                : "Vitrin sırası yüklenemedi. API sürümünü ve bağlantıyı kontrol et.";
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

    function resetPage() {
        pager.setPage(1);
        renderedPage = null;
        filter();
    }

    sort.addEventListener("change", resetPage);

    const changes = new EventTarget();
    return {
        onChange(callback) {
            changes.addEventListener("change", callback);
        },
        get address() {
            return catalogHash(pager.page);
        },
        load,
        render,
        filter,
        resetPage,
        genres,
        optionCounts,
        moviesInGenre(categoryID) {
            return movies.filter((movie) => links.get(movie.movieID)?.has(categoryID));
        },
        suggestions,
        searchByNameOrGenre,
        setPage: pager.setPage,
        get showcaseIds() {
            return showcaseIds;
        },
        get showcaseError() {
            return showcaseError;
        },
        setShowcase(ids) {
            showcaseIds = ids;
            showcaseError = "";
            changes.dispatchEvent(new Event("change"));
        },
        get movies() {
            return movies;
        },
        get busy() {
            return busy;
        },
        get error() {
            return error;
        }
    };
}

export const catalog = createMovieCatalog();

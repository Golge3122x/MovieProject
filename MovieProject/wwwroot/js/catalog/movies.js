import { createPager } from "../core/pager.js";
import { find, icon } from "../core/ui.js";
import * as categoriesService from "../services/categories.js";
import * as moviesService from "../services/movies.js";
import * as showcaseService from "../services/showcase.js";
import { movieScore, setPoster } from "./poster.js";
import { rankedMatches, searchKey } from "./search-rank.js";
import { activeCategories, activeMovieFilter, categories } from "./state.js";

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
    const kind = find("#catalog-kind");
    const sort = find("#catalog-sort");
    const count = find("#catalog-count");
    const sortBy = {
        latest: (a, b) => b.movieID - a.movieID,
        score: (a, b) => b.movieIMDBPoint - a.movieIMDBPoint || a.movieID - b.movieID,
        name: (a, b) => a.movieName.localeCompare(b.movieName, "tr")
    };
    const pager = createPager(find("#movie-pages"), (number) => {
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
            if (kind.value !== "all")
                matches = matches.filter((movie) => !!movie.isSeries === (kind.value === "series"));
            if (actor) matches = matches.filter((movie) => actor.roles.has(movie.movieID));
            if (query) matches = rankedMatches(matches, (movie) => movie.movieName, query).items;
            if (selected.length)
                matches = matches.filter((movie) =>
                    selected.some((id) => links.get(movie.movieID)?.has(id))
                );
            sort.querySelector('[value="catalog"]').textContent = query
                ? "En alakalı"
                : "Katalog sırası";
            const compare = sortBy[sort.value];
            const ordered = compare ? [...matches].sort(compare) : matches;
            list.replaceChildren(...pager.slice(ordered).map(card));
            const labels = { movies: "film", series: "dizi", all: "içerik" };
            count.textContent = matches.length + " " + labels[kind.value];
            renderedPage = pager.page;
            const address = catalogHash(pager.page);
            if (location.hash.startsWith("#filmler/") && location.hash !== address)
                history.replaceState(null, "", address);
        } else {
            count.textContent = "";
            renderedPage = null;
            list.replaceChildren();
            find("#movie-pages").hidden = true;
        }
        find(".movie-empty p").textContent = busy
            ? "Filmler yükleniyor…"
            : error ||
              (activeMovieFilter || activeCategories.size || kind.value !== "all"
                  ? "Seçilen filtrelere uygun içerik bulunamadı."
                  : "Henüz içerik eklenmedi.");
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

    kind.addEventListener("change", resetPage);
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
        genres,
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

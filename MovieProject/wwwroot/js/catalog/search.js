import { createPager } from "../core/pager.js";
import { find, icon } from "../core/ui.js";
import * as actorsService from "../services/actors.js";
import * as directorsService from "../services/directors.js";
import { personProfile } from "./people.js";
import {
    loadCategories,
    resetFilters,
    showFilteredMovies,
    showMovies,
    toggleCategory
} from "./filters.js";
import { catalog, moviePreview } from "./movies.js";
import { setPoster } from "./poster.js";
import { setPortrait } from "./portrait.js";
import { rankedMatches } from "./search-rank.js";
import { categories, indexWorks, loadError, loading } from "./state.js";

export function initCatalogSearch(root) {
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
    const pager = createPager(pages, (number) => {
        location.hash = directoryHash(currentGroup, directoryInput.value, number);
    });
    let currentGroup;

    const films = {
        list: root.querySelector(".film-matches"),
        get items() {
            return catalog.movies;
        },
        get message() {
            return catalog.busy ? "Filmler yükleniyor…" : catalog.error;
        },
        get retry() {
            return catalog.error && catalog.load;
        },
        name: (movie) => movie.movieName,
        select(movie) {
            location.hash = "#film/" + movie.movieID;
        }
    };
    function peopleGroup(selector, slug, title, label, service) {
        const isActor = service === actorsService;
        const group = {
            list: root.querySelector(selector),
            works: new Map(),
            slug,
            title,
            label,
            items: [],
            message: "",
            name: (person) => person.fullName,
            select: personProfile.openProfile,
            async load() {
                if (group.busy) return;
                group.busy = true;
                group.retry = null;
                group.message = title + " yükleniyor…";
                refresh();
                try {
                    // Sadece kişi dizininde kartlara film adlarını da ekle.
                    const showWorks = !directory.hidden && group === currentGroup;
                    const connections = isActor ? actorsService.cast : directorsService.forMovie;
                    const [people, links] = await Promise.all([
                        service.list(),
                        showWorks ? connections().catch(() => []) : []
                    ]);
                    group.items = people;
                    if (showWorks) group.works = indexWorks(links, isActor ? "actorID" : "directorID");
                    group.message = "";
                } catch {
                    group.items = [];
                    group.message = title + " yüklenemedi.";
                    group.retry = group.load;
                } finally {
                    group.busy = false;
                    refresh();
                }
            }
        };
        return group;
    }
    const actors = peopleGroup("#actor-matches", "oyuncular", "Oyuncular", "oyuncu", actorsService);
    const directors = peopleGroup(
        ".director-matches",
        "yonetmenler",
        "Yönetmenler",
        "yönetmen",
        directorsService
    );
    const genres = {
        list: root.querySelector(".genre-matches"),
        slug: "kategoriler",
        title: "Kategoriler",
        label: "kategori",
        get items() {
            return categories;
        },
        get message() {
            return loading ? "Kategoriler yükleniyor…" : loadError;
        },
        get retry() {
            return loadError && loadCategories;
        },
        name: (category) => category.categoryName,
        select(category) {
            resetFilters();
            toggleCategory(category.categoryID);
            showMovies();
        }
    };
    const groups = [films, actors, directors, genres];

    function choice(group, item) {
        const button = document.createElement("button");
        button.type = "button";
        if (group === films) {
            button.append(moviePreview(item));
        } else {
            if (group === actors || group === directors) {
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
        section.querySelector("h3 span").textContent = total || "";
        section.querySelector(".more-matches").hidden = total <= previewLimit;
        if (group.message) list.replaceChildren(notice(group));
        else list.replaceChildren(...items.slice(0, previewLimit).map((item) => choice(group, item)));
        return { section, rank, total };
    }

    function render() {
        // Geç yüklenen bir grup, ok tuşlarıyla seçilmiş sonucu kaybettirmesin.
        const focused = document.activeElement;
        const parent = results.contains(focused) ? focused.parentElement : null;
        const position = parent ? [...parent.children].indexOf(focused) : -1;
        const choices = groups.map(preview);
        status.textContent =
            choices[0].total +
            " içerik, " +
            choices[1].total +
            " oyuncu, " +
            choices[2].total +
            " yönetmen, " +
            choices[3].total +
            " kategori";
        // En iyi eşleşen grup aynı zamanda Enter ile açılacak ilk sonucu içerir.
        choices.sort((a, b) => a.rank - b.rank);
        for (const group of choices) empty.before(group.section);
        empty.hidden = choices.some((group) => !group.section.hidden);
        empty.textContent = input.value.trim()
            ? "Aramana uygun sonuç bulunamadı."
            : "Henüz içerik eklenmedi.";
        results.hidden = false;
        if (parent) (parent.children[position] || input).focus();
        else if (focused === input) results.scrollTop = 0;
    }

    function directoryHash(group, query, page = 1) {
        const path = "#ara/" + group.slug + (page > 1 ? "/" + page : "");
        return query ? path + "?" + new URLSearchParams({ q: query }) : path;
    }

    function directoryCard(group, item, covers) {
        const button = choice(group, item);
        if (group !== genres) {
            const ids = group.works.get(item.actorID ?? item.directorID);
            const names = ids ? catalog.movies.filter((film) => ids.has(film.movieID)) : [];
            const works = document.createElement("small");
            works.textContent =
                names
                    .slice(0, 2)
                    .map((film) => film.movieName)
                    .join(" · ") || "Profili görüntüle";
            button.className = "person-card";
            button.append(works);
            return button;
        }
        if (catalog.busy || catalog.error) return button;

        const matches = catalog.moviesInGenre(item.categoryID);
        const count = document.createElement("span");
        count.textContent = matches.length + " yapım";
        const artwork = document.createElement("span");
        artwork.className = "genre-art";
        artwork.setAttribute("aria-hidden", "true");
        // Aynı yapım birkaç kategorideyse ön sırada farklı afişler göster.
        const first = matches.find((film) => film.photoPath && !covers.has(film.photoPath));
        if (first) {
            covers.add(first.photoPath);
            matches.splice(matches.indexOf(first), 1);
            matches.unshift(first);
        }
        for (const movie of matches.slice(0, 3).reverse()) {
            const poster = document.createElement("span");
            poster.className = "poster";
            setPoster(poster, movie, true);
            artwork.append(poster);
        }
        button.className = "genre-card";
        button.append(count, artwork);
        return button;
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
        const covers = new Set();
        if (page.length)
            directoryList.replaceChildren(...page.map((item) => directoryCard(group, item, covers)));
        else directoryList.replaceChildren(notice(group));
    }

    function showDirectory(route) {
        directory.hidden = !route;
        if (!route) {
            currentGroup = null;
            return;
        }
        const previousGroup = currentGroup;
        const [, slug, page, params] = route;
        currentGroup = groups.find((group) => group.slug === slug);
        find("#directory-title").textContent = currentGroup.title;
        const label = currentGroup.label;
        directoryInput.placeholder = label[0].toLocaleUpperCase("tr") + label.slice(1) + " ara";
        directoryInput.value = (new URLSearchParams(params).get("q") || "").slice(0, 120);
        pager.setPage(Number(page || 1));
        if (currentGroup.load && !currentGroup.busy && currentGroup !== previousGroup)
            currentGroup.load();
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

    function refresh() {
        if (dialog.open) render();
        if (!directory.hidden) renderDirectory();
    }

    function open() {
        if (!dialog.open) dialog.showModal();
        results.scrollTop = 0;
        for (const group of [actors, directors]) {
            if (directory.hidden || currentGroup !== group) group.load();
        }
        render();
        input.focus();
        input.select();
    }

    input.addEventListener("input", render);
    root.querySelector("form").addEventListener("submit", (event) => {
        event.preventDefault();
        results.querySelector("section:not([hidden]) > div > button")?.click();
    });
    root.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            dialog.close();
            return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const choices = [
            input,
            ...results.querySelectorAll("section:not([hidden]) button:not([hidden])")
        ];
        const step = event.key === "ArrowDown" ? 1 : -1;
        choices[
            (choices.indexOf(document.activeElement) + step + choices.length) % choices.length
        ].focus();
    });
    dialog.addEventListener("close", () => (results.hidden = true));
    return { open, refresh, showDirectory };
}

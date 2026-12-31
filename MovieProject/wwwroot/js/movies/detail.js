import { loadCategories, resetFilters, showMovies, toggleCategory } from "../catalog/filters.js";
import { catalog, moviePreview } from "../catalog/movies.js";
import { movieScore, setPoster } from "../catalog/poster.js";
import { loadError } from "../catalog/state.js";
import { session } from "../core/session.js";
import { find, notify, retry } from "../core/ui.js";
import * as moviesService from "../services/movies.js";
import { createFilmCast } from "./cast.js";
import { createComments } from "./comments.js";
import { createPlayer } from "./player.js";
import { createReactions } from "./reactions.js";
import { createSeriesView } from "./series.js";

export function createFilmPage() {
    const page = find("#movie-detail");
    const content = find("#film-content");
    const status = find("#film-status");
    const heading = page.querySelector("h1");
    const cover = page.querySelector(".film-intro .poster");
    const coverDialog = find("#cover-view");
    const coverButton = find("#expand-cover");
    const backdrop = page.querySelector(".film-backdrop");
    const description = find("#film-description");
    const more = find("#expand-description");
    const addressField = find("#film-url");
    const player = createPlayer();
    const series = createSeriesView(player);
    const filmCast = createFilmCast();
    const comments = createComments();
    const reactions = createReactions();
    let movieID = 0;
    let revision = 0;
    const back = page.querySelector(".film-nav a");

    function refreshCatalog() {
        if (!movieID) return;
        const aside = page.querySelector(".film-suggestions");
        const suggestions = catalog.suggestions(movieID);
        aside.hidden = !suggestions.length;
        aside.querySelector("div").replaceChildren(
            ...suggestions.map((movie) => {
                const link = document.createElement("a");
                link.href = "#film/" + movie.movieID;
                link.append(moviePreview(movie));
                return link;
            })
        );
        const genres = find("#film-genres");
        genres.replaceChildren();
        if (loadError || catalog.error) {
            retry(genres, "Kategoriler yüklenemedi.", () => {
                if (loadError) loadCategories();
                if (catalog.error) catalog.load();
            });
            return;
        }
        for (const category of catalog.genres(movieID)) {
            const chip = document.createElement("button");
            chip.textContent = category.categoryName;
            chip.addEventListener("click", () => {
                resetFilters();
                toggleCategory(category.categoryID);
                showMovies();
            });
            genres.append(chip);
        }
    }

    function renderFilm(movie, episodeID) {
        find("#film-kind").textContent = movie.isSeries ? "Dizi" : "Film";
        series.show(movie, episodeID);
        heading.textContent = movie.movieName;
        document.title = movie.movieName + " · MovieProject";
        coverButton.hidden = true;
        backdrop.removeAttribute("src");
        backdrop.hidden = true;
        setPoster(cover, movie);
        const photo = cover.querySelector("img");
        photo?.addEventListener(
            "load",
            () => {
                if (movieID !== movie.movieID || !photo.isConnected) return;
                coverButton.hidden = false;
                backdrop.src = photo.src;
                backdrop.hidden = false;
            },
            { once: true }
        );
        find(".film-rating b").textContent = movieScore(movie);
        reactions.renderCounts(movie);
        description.textContent = movie.description?.trim() || "";
        expandDescription(false);
        refreshCatalog();
        status.hidden = true;
        content.hidden = false;
    }

    function updateSession() {
        find("#manage-movies").hidden = !session?.admin;
        comments.updateSession();
        if (movieID && !content.hidden) reactions.loadReaction();
    }

    async function show(id, episodeID = 0, returnToList) {
        back.href = returnToList || catalog.address;
        back.querySelector("span").textContent = returnToList ? "Listeye dön" : "Kataloğa dön";
        series.close();
        if (coverDialog.open) coverDialog.close();
        filmCast.show(id);
        addressField.hidden = true;
        const request = ++revision;
        movieID = id;
        reactions.reset(id);
        comments.reset(id);
        content.hidden = true;
        if (!movieID) return;
        status.hidden = false;
        status.textContent = "Yapım yükleniyor…";
        try {
            const movie = await moviesService.detail(id);
            if (request !== revision) return;
            renderFilm(movie, episodeID);
            comments.loadComments();
            reactions.loadReaction();
        } catch (error) {
            if (request === revision)
                retry(status, "İçerik açılamadı. " + error.message, () =>
                    show(id, episodeID, returnToList)
                );
        }
    }

    function expandDescription(expanded) {
        description.classList.toggle("expanded", expanded);
        more.setAttribute("aria-expanded", String(expanded));
        more.textContent = expanded ? "Daha az göster" : "Devamını oku";
    }

    new ResizeObserver(() => {
        if (!description.classList.contains("expanded")) {
            more.hidden = description.scrollHeight <= description.clientHeight + 1;
        }
    }).observe(description);
    more.addEventListener("click", () => expandDescription(!description.classList.contains("expanded")));

    coverButton.addEventListener("click", () => {
        const image = coverDialog.querySelector("img");
        image.src = cover.querySelector("img").src;
        image.alt = heading.textContent + " kapak fotoğrafı";
        coverDialog.showModal();
    });
    coverDialog.addEventListener("click", (event) => {
        if (event.target === coverDialog) coverDialog.close();
    });
    find("#copy-film").addEventListener("click", async () => {
        const url = location.href;
        try {
            await navigator.clipboard.writeText(url);
            notify("Bağlantı kopyalandı.");
        } catch {
            if (url !== location.href) return;
            addressField.value = url;
            addressField.hidden = false;
            addressField.select();
        }
    });

    find("#jump-comments").addEventListener("click", () => {
        const title = page.querySelector(".discussion h2");
        title.scrollIntoView({ block: "start" });
        title.focus({ preventScroll: true });
    });

    updateSession();
    return { show, updateSession, refreshCatalog };
}

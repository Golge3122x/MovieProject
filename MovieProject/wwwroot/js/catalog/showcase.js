import { find } from "../core/ui.js";
import { catalog } from "./movies.js";
import { movieScore, posterAddress, setPoster } from "./poster.js";

// Bir yönetici seçimi yoksa kapağı ve kısa özeti olan filmlere öncelik ver.
export function automaticShowcase(films) {
    const priority = (film) =>
        (posterAddress(film.photoPath) ? 2 : 0) + (/\S\s+\S/.test(film.description) ? 1 : 0);
    return films
        .map((movie) => ({ movie, rank: priority(movie) }))
        .sort((a, b) => b.rank - a.rank || b.movie.movieIMDBPoint - a.movie.movieIMDBPoint)
        .slice(0, 4)
        .map((item) => item.movie);
}

export function createShowcase() {
    const root = find(".showcase");
    const art = root.querySelector(".showcase-art");
    const poster = root.querySelector(".showcase-poster");
    const meta = root.querySelector(".feature-meta");
    const title = find("#headline");
    const summary = root.querySelector(".feature-note");
    const details = root.querySelector(".feature-actions a");
    const random = find("#pick-movie");
    const controls = root.querySelector(".feature-controls");
    const steps = root.querySelector(".feature-steps");
    const pause = find("#feature-pause");
    let selection = [];
    let index = 0;
    let current;
    let source;
    let savedOrder;
    let paused = false;
    let touch;

    // Afişin boyutunu CSS belirler. Aynı görselin ikinci kopyası arka planı renklendirir.
    function setArtwork(movie) {
        poster.hidden = !movie;
        art.replaceChildren();
        if (!movie) return;

        poster.href = "#film/" + movie.movieID;
        poster.setAttribute("aria-label", movie.movieName + " detaylarını aç");
        setPoster(poster, movie, false, () => art.replaceChildren());
        const image = poster.querySelector("img");
        if (image) {
            image.fetchPriority = "high";
            art.append(image.cloneNode());
        }
    }

    function alignThumbnails(animate = false) {
        if (steps.childElementCount < 2 || steps.scrollWidth <= steps.clientWidth) return;
        const stride = steps.children[1].offsetLeft - steps.children[0].offsetLeft;
        const visible = Math.round(steps.clientWidth / stride);
        const first = Math.max(0, index - Math.floor((visible - 1) / 2));
        steps.scrollTo({
            left: steps.children[first].offsetLeft,
            behavior: animate && !cinemaMotion.matches ? "smooth" : "instant"
        });
    }

    function show(next) {
        index = selection.length ? (next + selection.length) % selection.length : 0;
        const movie = selection[index];
        if (current !== movie) {
            current = movie;
            setArtwork(movie);
        }
        title.textContent = movie?.movieName || "Film arşivi";
        root.querySelector(".feature-kind").textContent = movie?.isSeries
            ? "Öne çıkan dizi"
            : "Öne çıkan film";
        title.classList.toggle("long", title.textContent.length > 24);
        summary.textContent = movie?.description?.trim() || "";
        meta.hidden = !movie;
        meta.querySelector("strong").textContent = movie ? movieScore(movie) : "";
        meta.querySelector(".feature-genres").textContent = movie
            ? catalog
                  .genres(movie.movieID)
                  .slice(0, 3)
                  .map((item) => item.categoryName)
                  .join("  ·  ")
            : "";
        details.hidden = !movie;
        if (movie) {
            details.href = "#film/" + movie.movieID;
            details.firstChild.textContent = movie.isSeries ? "Diziyi incele" : "Filmi incele";
        }
        for (const [i, button] of [...steps.children].entries()) {
            button.setAttribute("aria-pressed", String(i === index));
        }
        root.querySelector(".feature-index").textContent =
            String(index + 1).padStart(2, "0") + " / " + String(selection.length).padStart(2, "0");
        alignThumbnails(true);
    }

    function refresh() {
        if (find("#home").hidden) return;
        if (catalog.busy) {
            if (!source?.length) root.setAttribute("aria-busy", "true");
            return;
        }
        const films = catalog.movies;
        root.hidden = !films.length;
        root.setAttribute("aria-busy", "false");
        if (source === films && savedOrder === catalog.showcaseIds) {
            show(index);
            return;
        }
        source = films;
        savedOrder = catalog.showcaseIds;
        const byId = new Map(films.map((movie) => [movie.movieID, movie]));
        selection = savedOrder.map((id) => byId.get(id)).filter(Boolean);
        if (!selection.length) selection = automaticShowcase(films);
        steps.replaceChildren(
            ...selection.map((movie, i) => {
                const item = document.createElement("button");
                item.type = "button";
                const cover = document.createElement("span");
                cover.className = "poster";
                setPoster(cover, movie, true);
                item.append(cover);
                const label = document.createElement("span");
                label.className = "visually-hidden";
                label.textContent = movie.movieName;
                item.append(label);
                item.addEventListener("click", () => show(i));
                return item;
            })
        );
        random.hidden = films.length < 2;
        controls.hidden = selection.length < 2;
        show(0);
    }

    function updatePlayback() {
        root.classList.toggle("paused", paused || cinemaMotion.matches);
        pause.hidden = cinemaMotion.matches;
        pause.querySelector("use").setAttribute("href", paused ? "#play" : "#pause");
        pause.querySelector("span").textContent = paused
            ? "Film geçişlerini başlat"
            : "Film geçişlerini duraklat";
    }

    pause.addEventListener("click", () => {
        paused = !paused;
        updatePlayback();
    });
    random.addEventListener("click", () => {
        const films = catalog.movies.filter((film) => film.movieID !== current?.movieID);
        if (films.length)
            location.hash = "#film/" + films[Math.floor(Math.random() * films.length)].movieID;
    });
    for (const button of controls.querySelectorAll("[data-direction]")) {
        button.addEventListener("click", () => show(index + Number(button.dataset.direction)));
    }
    steps.addEventListener("animationend", (event) => {
        if (event.animationName === "feature-progress" && event.target === steps.children[index])
            show(index + 1);
    });
    controls.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        show(index + (event.key === "ArrowRight" ? 1 : -1));
        steps.children[index].focus({ preventScroll: true });
    });
    root.addEventListener(
        "touchstart",
        (event) => {
            touch =
                event.touches.length === 1 &&
                !event.target.closest(".feature-actions, .feature-controls")
                    ? event.touches[0]
                    : null;
        },
        { passive: true }
    );
    root.addEventListener(
        "touchend",
        (event) => {
            if (!touch || selection.length < 2) return;
            const dx = event.changedTouches[0].clientX - touch.clientX;
            const dy = event.changedTouches[0].clientY - touch.clientY;
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
            touch = null;
        },
        { passive: true }
    );
    new IntersectionObserver(([entry]) => {
        root.toggleAttribute("data-offscreen", !entry.isIntersecting);
    }).observe(root);
    new ResizeObserver(() => alignThumbnails()).observe(steps);
    document.addEventListener("visibilitychange", () =>
        root.classList.toggle("inactive", document.hidden)
    );
    cinemaMotion.addEventListener("change", updatePlayback);
    updatePlayback();
    return { refresh };
}

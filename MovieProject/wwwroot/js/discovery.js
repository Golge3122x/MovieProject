"use strict";

function initCarousel() {
    const hero = find(".hero");
    const picker = hero.querySelector(".scene-picker");
    const slides = [...picker.querySelectorAll("[data-cover]")];
    const playback = picker.querySelector("[data-playback]");
    const expand = picker.querySelector("[data-expand]");
    const hint = hero.querySelector(".scene-hint");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let index = 0;
    let start;
    let resumeOnCollapse = false;

    function showSlide(next, remember = false) {
        index = (next + slides.length) % slides.length;
        const cover = slides[index].dataset.cover;
        const photo = hero.querySelector('[data-scene="' + cover + '"]');
        if (photo.dataset.srcset && !photo.srcset) photo.srcset = photo.dataset.srcset;
        hero.dataset.backdrop = cover;
        hint.textContent = slides[index].dataset.hint;
        slides.forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
        if (remember) {
            try {
                localStorage.setItem("movie.cover", cover);
            } catch {
                // Tercih yalnızca bu sayfada geçerli kalır.
            }
        }
    }

    function setPaused(paused) {
        picker.classList.toggle("paused", paused);
        playback.title = paused ? "Otomatik geçişi başlat" : "Otomatik geçişi duraklat";
        playback.setAttribute("aria-label", playback.title);
        playback.querySelector("use").setAttribute("href", paused ? "#play" : "#pause");
    }

    try {
        const saved = localStorage.getItem("movie.cover");
        const savedIndex = slides.findIndex(item => item.dataset.cover === saved);
        if (savedIndex >= 0) showSlide(savedIndex);
    } catch {
        // Tarayıcı depolamayı engellediğinde ilk kapak görünür.
    }

    function setExpanded(expanded) {
        if (expanded) {
            resumeOnCollapse = !picker.classList.contains("paused");
            setPaused(true);
        } else if (resumeOnCollapse) {
            setPaused(false);
        }
        hero.classList.toggle("expanded", expanded);
        expand.title = expanded ? "Sahneyi küçült" : "Sahneyi büyüt";
        expand.setAttribute("aria-label", expand.title);
        expand.focus({ preventScroll: true });
    }

    expand.addEventListener("click", () => setExpanded(!hero.classList.contains("expanded")));
    window.addEventListener("keydown", event => {
        if (hero.classList.contains("expanded") && (event.key === "Escape" || event.key === "/")) {
            setExpanded(false);
        }
    });
    window.addEventListener("hashchange", () => {
        if (hero.classList.contains("expanded")) setExpanded(false);
    });

    hint.textContent = slides[index].dataset.hint;
    setPaused(motion.matches);
    motion.addEventListener("change", event => {
        resumeOnCollapse = false;
        setPaused(event.matches);
    });
    playback.addEventListener("click", () => {
        resumeOnCollapse = false;
        setPaused(!picker.classList.contains("paused"));
    });
    slides.forEach((button, i) => button.addEventListener("click", () => showSlide(i, true)));
    for (const button of picker.querySelectorAll("[data-step]")) {
        button.addEventListener("click", () => showSlide(index + Number(button.dataset.step), true));
    }

    // İlerleme çizgisiyle zamanlamayı birlikte durdurup devam ettir.
    picker.addEventListener("animationend", event => {
        if (event.animationName === "slide-progress") showSlide(index + 1);
    });
    picker.addEventListener("keydown", event => {
        if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
        event.preventDefault();
        showSlide(index + (event.key === "ArrowRight" ? 1 : -1), true);
        slides[index].focus({ preventScroll: true });
    });
    const refreshAtmosphere = initAtmosphere(hero, picker, motion);
    new IntersectionObserver(([entry]) => {
        picker.classList.toggle("out-of-view", !entry.isIntersecting);
        refreshAtmosphere();
    }).observe(hero);
    document.addEventListener("visibilitychange", () => {
        picker.classList.toggle("inactive", document.hidden);
        refreshAtmosphere();
    });

    hero.addEventListener("touchstart", event => {
        start = event.touches.length === 1 && !event.target.closest(".lookup, button")
            ? event.touches[0] : null;
    }, { passive: true });
    hero.addEventListener("touchend", event => {
        if (!start) return;
        const dx = event.changedTouches[0].clientX - start.clientX;
        const dy = event.changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            showSlide(index + (dx < 0 ? 1 : -1), true);
        }
        start = null;
    }, { passive: true });
}

function searchKey(value) {
    return value.trim().toLocaleLowerCase("tr").replaceAll("ı", "i");
}

function movieCards() {
    return [...document.querySelectorAll("#movie-list .movie-card")];
}

function initCatalogSearch(root) {
    const dialog = root.closest("dialog");
    const input = root.querySelector("input");
    const results = root.querySelector(".search-results");
    const films = root.querySelector(".film-matches");
    const genres = root.querySelector(".genre-matches");

    function close() {
        results.hidden = true;
        if (dialog?.open) dialog.close();
    }

    function fillGroup(list, items, getTitle, onSelect, emptyText) {
        list.replaceChildren();
        list.previousElementSibling.querySelector("span").textContent = items.length;
        for (const item of items) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = getTitle(item);
            button.append(icon("right"));
            button.addEventListener("click", () => {
                close();
                input.value = "";
                onSelect(item);
            });
            list.append(button);
        }
        if (!items.length) {
            const empty = document.createElement("p");
            empty.textContent = emptyText;
            list.append(empty);
        }
    }

    function render() {
        const query = searchKey(input.value);
        const title = card => card.querySelector("h3").textContent;
        const cards = movieCards();
        const matches = cards.filter(card => searchKey(title(card)).includes(query));
        const tags = categories.filter(item => searchKey(item.categoryName).includes(query));
        fillGroup(films, matches, title, card => {
            clearCategories();
            showMovies();
            card.tabIndex = -1;
            card.focus({ preventScroll: true });
            card.scrollIntoView({ block: "center" });
        }, cards.length ? "Eşleşen film bulunamadı." : "Henüz film eklenmedi.");
        fillGroup(genres, tags, item => item.categoryName, item => {
            if (!activeCategories.has(item.categoryID)) toggleCategory(item.categoryID);
            showMovies();
        }, loading ? "Kategoriler yükleniyor…" : loadError ||
            (categories.length ? "Eşleşen kategori bulunamadı." : "Henüz kategori eklenmedi."));
        if (loadError) {
            const retry = document.createElement("button");
            retry.dataset.action = "retry";
            retry.textContent = "Tekrar dene";
            genres.append(retry);
        }
        results.hidden = false;
        root.querySelector(".match-count").textContent = matches.length + " film, " + tags.length + " kategori";
    }

    function open() {
        if (dialog && !dialog.open) dialog.showModal();
        render();
        input.focus();
        input.select();
    }

    input.addEventListener("focus", () => {
        if (dialog || input.value) render();
    });
    input.addEventListener("input", render);
    root.querySelector("form").addEventListener("submit", event => {
        event.preventDefault();
        if (results.hidden || !input.value.trim()) return open();
        results.querySelector("button")?.click();
    });
    root.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            close();
            return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        if (results.hidden) render();
        const choices = [input, ...results.querySelectorAll("button")];
        const step = event.key === "ArrowDown" ? 1 : -1;
        choices[(choices.indexOf(document.activeElement) + step + choices.length) % choices.length].focus();
    });
    if (dialog) {
        dialog.addEventListener("close", () => results.hidden = true);
    } else {
        document.addEventListener("pointerdown", event => {
            if (!root.contains(event.target)) close();
        });
        document.addEventListener("focusin", event => {
            if (!root.contains(event.target)) close();
        });
    }
    return { open, refresh() { if (!results.hidden) render(); } };
}

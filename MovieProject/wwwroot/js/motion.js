"use strict";

/* exported cinemaMotion */
const cinemaMotion = (() => {
    const system = matchMedia("(prefers-reduced-motion: reduce)");
    const changes = new EventTarget();
    const storageKey = "movie.reduceMotion";
    let reduced = false;

    try {
        reduced = localStorage.getItem(storageKey) === "true";
    } catch {
        // The setting still works for this page when storage is unavailable.
    }

    const matches = () => reduced || system.matches;
    function update() {
        document.documentElement.dataset.motion = matches() ? "off" : "auto";
        for (const button of document.querySelectorAll("[data-motion-toggle]")) {
            button.setAttribute("aria-pressed", String(reduced));
        }
        changes.dispatchEvent(new Event("change"));
    }

    system.addEventListener("change", update);
    document.addEventListener(
        "DOMContentLoaded",
        () => {
            update();
            for (const button of document.querySelectorAll("[data-motion-toggle]")) {
                button.addEventListener("click", () => {
                    reduced = !reduced;
                    try {
                        localStorage.setItem(storageKey, String(reduced));
                    } catch {
                        // Keep the current preference in memory.
                    }
                    update();
                });
            }

            const observer = new IntersectionObserver((entries) => {
                for (const entry of entries)
                    entry.target.toggleAttribute("data-offscreen", !entry.isIntersecting);
            });
            for (const scene of document.querySelectorAll(".studio, .cinema-footer"))
                observer.observe(scene);
        },
        { once: true }
    );

    document.documentElement.dataset.motion = matches() ? "off" : "auto";
    return {
        get matches() {
            return matches();
        },
        addEventListener(type, listener) {
            changes.addEventListener(type, listener);
        }
    };
})();

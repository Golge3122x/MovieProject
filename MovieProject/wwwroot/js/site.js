import { confirmLogout, openAuth, openProfile, toggleMenu, updateHeader } from "./account.js";
import {
    clearMovieFilter,
    filterDialog,
    loadCategories,
    pickCategories,
    renderCategories,
    resetFilters,
    showMovies,
    toggleCategory
} from "./catalog/filters.js";
import { catalog } from "./catalog/movies.js";
import { activeMovieFilter } from "./catalog/state.js";
import { find } from "./core/ui.js";
import { globalSearch, route } from "./navigation.js";

import "./catalog/cinema-details.js";

for (const dialog of [filterDialog, find("#catalog-search")]) {
    dialog.addEventListener("click", (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
        )
            dialog.close();
    });
}

const header = find("header");
const menu = find(".menu-toggle");
function closeNavigation() {
    menu.setAttribute("aria-expanded", "false");
}
menu.addEventListener("click", () => {
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
});
document.addEventListener("click", (event) => {
    if (!event.target.closest(".menu-toggle, #site-nav .motion-control")) closeNavigation();
});
header.addEventListener("focusout", (event) => {
    if (!event.relatedTarget?.closest("#site-nav, .menu-toggle")) closeNavigation();
});

document.addEventListener(
    "cancel",
    (event) => {
        if (event.target.ariaBusy === "true") event.preventDefault();
    },
    true
);

document.addEventListener("click", (event) => {
    if (!event.target.closest("#account-toggle")) toggleMenu(false);
    const button = event.target.closest("button");
    if (!button) return;
    const { action, auth: mode, id } = button.dataset;
    if (button.hasAttribute("data-close")) button.closest("dialog").close();
    if (mode) openAuth(mode);
    switch (action) {
        case "filter":
            toggleCategory(Number(id));
            break;
        case "clear-movie-filter":
            clearMovieFilter();
            break;
        case "all-categories":
            resetFilters(activeMovieFilter);
            break;
        case "all":
            resetFilters();
            break;
        case "random":
            pickCategories();
            break;
        case "profile":
            openProfile();
            break;
        case "search":
            globalSearch.open();
            break;
        case "filters":
            filterDialog.showModal();
            break;
        case "show-movies":
            showMovies();
            break;
        case "logout":
            confirmLogout();
            break;
        case "retry":
            loadCategories();
            break;
        case "reload-movies":
            catalog.load();
            break;
        case "reset":
            find("#filter").value = "";
            renderCategories();
            break;
    }
});

window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") toggleMenu(false);
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
        closeNavigation();
        menu.focus();
    }
    if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !find("dialog[open]") &&
        !event.target.closest("input, textarea, select, [contenteditable]")
    ) {
        event.preventDefault();
        if (find("#admin:not([hidden])")) find("#admin section:not([hidden]) .search input")?.focus();
        else globalSearch.open();
    }
});

updateHeader();
route();
loadCategories();
catalog.load();

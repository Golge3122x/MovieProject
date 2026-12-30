import { actionButton, find, icon, notify } from "../core/ui.js";
import * as categoriesService from "../services/categories.js";
import { catalog } from "./movies.js";
import { setPortrait } from "./portrait.js";
import { searchKey } from "./search-rank.js";
import {
    activeCategories,
    activeMovieFilter,
    categories,
    fetchCategories,
    loadError,
    loading,
    pendingCategories,
    setMovieFilter
} from "./state.js";

export const filterDialog = find("#filters");

function movieFilterChip({ actor, query }) {
    const chip = document.createElement("button");
    chip.dataset.action = "clear-movie-filter";
    if (actor) {
        const photo = document.createElement("span");
        photo.className = "portrait";
        setPortrait(photo, actor);
        chip.append(photo, actor.fullName);
    } else {
        chip.append(icon("search"), "“" + query + "”");
    }
    chip.append(icon("close"));
    return chip;
}

function updateSelection() {
    const count = activeCategories.size + (activeMovieFilter ? 1 : 0);
    for (const button of find("#categories").querySelectorAll(".category")) {
        const id = Number(button.dataset.id);
        const active =
            button.dataset.action === "all-categories"
                ? !activeCategories.size
                : activeCategories.has(id);
        button.setAttribute("aria-pressed", String(active));
        const indicator = button.querySelector(".indicator use");
        if (indicator) indicator.setAttribute("href", active ? "#check" : "#add");
        button.toggleAttribute("data-pending", pendingCategories.has(id));
    }

    const countLabel = find("#selection-count");
    countLabel.hidden = !count;
    countLabel.textContent = count ? count + " seçili" : "";
    find("#filter-count").hidden = !count;
    find("#filter-count").textContent = count;
    find(".filter-actions [data-action=all]").disabled = !count;
    find("[data-action=random]").disabled = loading || !categories.length;
    const selectedList = find("#active-filters");
    selectedList.hidden = !count;
    selectedList.replaceChildren();
    const panelFilter = find("#catalog-filter");
    panelFilter.hidden = !activeMovieFilter;
    panelFilter.replaceChildren();
    if (activeMovieFilter) {
        selectedList.append(movieFilterChip(activeMovieFilter));
        panelFilter.append(movieFilterChip(activeMovieFilter));
    }
    for (const [id, item] of activeCategories) {
        const chip = actionButton("filter", "close", id);
        chip.prepend(item.categoryName);
        selectedList.append(chip);
    }
    if (count > 1) {
        const clear = document.createElement("button");
        clear.className = "text-link";
        clear.dataset.action = "all";
        clear.textContent = "Tümünü temizle";
        selectedList.append(clear);
    }

    catalog.filter();
}

export function resetFilters(filterBy = null) {
    find("#catalog-kind").value = "all";
    setMovieFilter(filterBy);
    pendingCategories.clear();
    activeCategories.clear();
    const filter = find("#filter");
    if (filter.value) {
        filter.value = "";
        renderCategories();
    } else {
        updateSelection();
    }
}

export async function toggleCategory(id) {
    if (activeCategories.has(id)) {
        pendingCategories.delete(id);
        activeCategories.delete(id);
        updateSelection();
        return;
    }
    const category = categories.find((item) => item.categoryID === id);
    if (!category) return;

    // Her seçimi bağımsız izle. Geciken bir yanıt kaldırılmış bir seçimi geri getirmesin.
    const request = categoriesService.detail(id);
    pendingCategories.set(id, request);
    activeCategories.set(id, category);
    updateSelection();
    try {
        const details = await request;
        if (pendingCategories.get(id) === request) activeCategories.set(id, details);
    } catch (error) {
        if (pendingCategories.get(id) === request) {
            activeCategories.delete(id);
            notify(error.message);
        }
    } finally {
        if (pendingCategories.get(id) === request) {
            pendingCategories.delete(id);
            updateSelection();
        }
    }
}

export function pickCategories() {
    if (loading || !categories.length) return;

    const shuffled = [...categories];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    let count = 1 + Math.floor(Math.random() * shuffled.length);
    const repeatsSelection =
        count === activeCategories.size &&
        shuffled.slice(0, count).every((category) => activeCategories.has(category.categoryID));

    // Aynı grup yeniden çıkarsa seçimi en az bir kategori değiştir.
    if (repeatsSelection && shuffled.length > 1) {
        count += count === shuffled.length ? -1 : 1;
    }

    pendingCategories.clear();
    activeCategories.clear();
    for (const category of shuffled.slice(0, count)) {
        activeCategories.set(category.categoryID, category);
    }
    find("#filter").value = "";
    renderCategories();
}

function categoryCard(category) {
    const { categoryID: id, categoryName: name } = category;
    const button = document.createElement("button");
    button.dataset.action = "filter";
    button.dataset.id = id;
    button.className = "category";
    const title = document.createElement("span");
    title.textContent = name;
    title.className = "card-title";
    const indicator = icon("add");
    indicator.classList.add("indicator");
    button.append(title, indicator);
    return button;
}

export function renderCategories() {
    const list = find("#categories");
    const query = searchKey(find("#filter").value);
    const matches = categories.filter((c) => searchKey(c.categoryName).includes(query));
    list.replaceChildren();
    if (loading || loadError || !matches.length) {
        const state = document.createElement("div");
        state.className = "empty";
        state.textContent = loading
            ? "Kategoriler yükleniyor…"
            : loadError ||
              (query ? "Aramanızla eşleşen kategori bulunamadı." : "Henüz kategori eklenmedi.");
        if (loadError || (!loading && query)) {
            const retry = document.createElement("button");
            retry.className = "text-link";
            retry.dataset.action = loadError ? "retry" : "reset";
            retry.textContent = loadError ? "Tekrar dene" : "Aramayı temizle";
            state.append(retry);
        }
        list.append(state);
        updateSelection();
        return;
    }
    const all = document.createElement("button");
    all.className = "category";
    all.dataset.action = "all-categories";
    all.append(icon("grid"), "Tümü");
    list.append(all, ...matches.map(categoryCard));
    updateSelection();
}

export async function loadCategories() {
    const pending = fetchCategories();
    renderCategories();
    catalog.render();
    await pending;
    renderCategories();
    catalog.render();
}

export function clearMovieFilter() {
    setMovieFilter(null);
    updateSelection();
}

export function showFilteredMovies(filterBy) {
    catalog.setPage(1);
    if (filterBy?.query) find("#catalog-sort").value = "catalog";
    resetFilters(filterBy);
    showMovies();
}

export function showMovies() {
    if (filterDialog.open) filterDialog.close();
    if (location.hash === "#filmler") find("#filmler").scrollIntoView();
    else location.hash = "#filmler";
}

filterDialog.addEventListener("close", () => {
    find("#filter").value = "";
    renderCategories();
});

find("#filter").addEventListener("input", renderCategories);

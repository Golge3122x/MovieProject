import { emptyList, find, icon } from "../core/ui.js";
import * as actorsService from "../services/actors.js";
import * as directorsService from "../services/directors.js";
import { catalog } from "./movies.js";
import { setPortrait } from "./portrait.js";
import { rankedMatches } from "./search-rank.js";
import {
    categories,
    fetchCategories,
    filterCount,
    indexWorks,
    loadError,
    loading,
    selection
} from "./state.js";

export const filterDialog = find("#filters");
const search = find("#filter");
const list = find("#categories");
const tabs = filterDialog.querySelectorAll("[data-group]");
const random = filterDialog.querySelector("[data-action=random]");
const groups = {
    categories: {
        label: "Kategori",
        title: "Kategoriler",
        id: "categoryID",
        get items() {
            return categories;
        },
        get loading() {
            return loading;
        },
        get error() {
            return loadError;
        }
    },
    actors: {
        label: "Oyuncu",
        title: "Oyuncular",
        id: "actorID",
        list: actorsService.list,
        links: actorsService.cast
    },
    directors: {
        label: "Yönetmen",
        title: "Yönetmenler",
        id: "directorID",
        list: directorsService.list,
        links: directorsService.forMovie
    }
};
let current = "categories";

function portrait(person) {
    const photo = document.createElement("span");
    photo.className = "portrait";
    setPortrait(photo, person);
    return photo;
}

function chip(label, remove, prefix) {
    const button = document.createElement("button");
    button.className = "filter-chip";
    button.setAttribute("aria-label", label + " filtresini kaldır");
    if (prefix) button.append(prefix);
    button.append(label, icon("close"));
    button.addEventListener("click", remove);
    return button;
}

function renderChips() {
    const selected = find("#active-filters");
    const panel = find("#catalog-filter");
    selected.replaceChildren();
    panel.replaceChildren();
    panel.hidden = !selection.query;
    if (selection.query) {
        const remove = () => {
            selection.query = "";
            updateSelection();
        };
        for (const container of [panel, selected]) {
            container.append(chip("“" + selection.query + "”", remove, icon("search")));
        }
    }
    for (const [key, group] of Object.entries(groups)) {
        for (const [id, item] of selection[key]) {
            const label = item.categoryName ?? group.label + " · " + item.fullName;
            const photo = key === "categories" ? null : portrait(item);
            selected.append(chip(label, () => toggleOption(key, id), photo));
        }
    }
    selected.hidden = !selected.childElementCount;
    if (!selected.hidden && filterCount() > 1) {
        const clear = document.createElement("button");
        clear.className = "text-link";
        clear.dataset.action = "all";
        clear.textContent = "Tümünü temizle";
        selected.append(clear);
    }
}

function markOptions() {
    const selected = selection[current];
    const items = groups[current].items;
    const counts =
        items && !catalog.busy && !catalog.error ? catalog.optionCounts(current, items) : null;
    for (const button of list.querySelectorAll(".category")) {
        const id = Number(button.dataset.id);
        const active = button.dataset.id ? selected.has(id) : !selected.size;
        const total = button.querySelector("small");
        if (total) {
            const value = counts?.get(id) || 0;
            total.textContent = counts ? value + " yapım" : "";
            button.classList.toggle("no-matches", !!counts && !value);
        }
        button.setAttribute("aria-pressed", String(active));
        button.querySelector(".indicator use")?.setAttribute("href", active ? "#check" : "#add");
    }
}

function updateSelection(resetPage = true) {
    const count = filterCount();
    const countLabel = find("#selection-count");
    countLabel.hidden = !count;
    countLabel.textContent = count ? count + " seçili" : "";
    find("#filter-count").hidden = !count;
    find("#filter-count").textContent = count;
    find(".filter-actions [data-action=all]").disabled = !count;
    random.disabled = loading || !categories.length;
    for (const input of document.querySelectorAll(".kind-options input")) {
        input.checked = input.value === selection.kind;
    }
    for (const tab of tabs) {
        const size = selection[tab.dataset.group].size;
        const badge = tab.querySelector("span");
        badge.hidden = !size;
        badge.textContent = size;
    }
    markOptions();
    renderChips();
    if (resetPage) catalog.resetPage();
}

export function resetFilters(filterBy = null) {
    selection.kind = "all";
    selection.query = filterBy?.query || "";
    for (const key of Object.keys(groups)) selection[key].clear();
    const person = filterBy?.person;
    if (person?.directorID != null) selection.directors.set(person.directorID, person);
    else if (person) selection.actors.set(person.actorID, person);
    search.value = "";
    renderOptions();
    updateSelection();
}

function toggleOption(key, id) {
    const group = groups[key];
    const selected = selection[key];
    if (id == null) selected.clear();
    else if (!selected.delete(id)) {
        const item = group.items?.find((item) => item[group.id] === id);
        if (!item) return;
        selected.set(id, item);
    }
    updateSelection();
}

export function toggleCategory(id) {
    toggleOption("categories", id);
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
        count === selection.categories.size &&
        shuffled.slice(0, count).every((category) => selection.categories.has(category.categoryID));

    // Aynı grup yeniden çıkarsa seçimi en az bir kategori değiştir.
    if (repeatsSelection && shuffled.length > 1) {
        count += count === shuffled.length ? -1 : 1;
    }

    selection.categories.clear();
    for (const category of shuffled.slice(0, count)) {
        selection.categories.set(category.categoryID, category);
    }
    search.value = "";
    renderOptions();
    updateSelection();
}

function optionButton(item) {
    const group = groups[current];
    const button = document.createElement("button");
    button.className = "category";
    if (!item) {
        button.classList.add("all-options");
        button.append(icon("grid"), "Tüm " + group.title.toLocaleLowerCase("tr"));
        return button;
    }
    button.dataset.id = item[group.id];
    const title = document.createElement("span");
    title.textContent = item.categoryName ?? item.fullName;
    if (current !== "categories") button.append(portrait(item));
    title.append(document.createElement("small"));
    const indicator = icon("add");
    indicator.classList.add("indicator");
    button.append(title, indicator);
    return button;
}

function renderOptions() {
    const group = groups[current];
    const matches = rankedMatches(
        group.items || [],
        (item) => item.categoryName ?? item.fullName,
        search.value
    ).items;
    if (group.loading || group.error || !matches.length) {
        const name = group.label.toLocaleLowerCase("tr");
        list.replaceChildren(
            emptyList({
                symbol: current === "categories" ? "tag" : "people",
                loading: group.loading && group.title + " yükleniyor…",
                error: group.error,
                message: search.value
                    ? "Aramanızla eşleşen " + name + " bulunamadı."
                    : "Henüz " + name + " eklenmedi.",
                search: search.value ? search : null,
                reload: () => (current === "categories" ? loadCategories() : loadPeople(current))
            })
        );
        return;
    }
    list.replaceChildren(optionButton(), ...matches.map(optionButton));
    markOptions();
}

// Bir kişi grubunu yalnızca açıldığında yükle. Her kişi için ayrı istek gönderme.
async function loadPeople(key) {
    const group = groups[key];
    if (group.loading) return;
    group.loading = true;
    group.error = "";
    if (current === key) renderOptions();
    try {
        const [people, links] = await Promise.all([group.list(), group.links()]);
        const works = indexWorks(links, group.id);
        group.items = people
            .map((person) => ({
                ...person,
                roles: works.get(person[group.id]) || new Set()
            }))
            .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
        const selected = selection[key];
        if (selected.size) {
            for (const id of selected.keys()) {
                const person = group.items.find((person) => person[group.id] === id);
                if (person) selected.set(id, person);
                else selected.delete(id);
            }
            updateSelection(false);
            catalog.render();
        }
    } catch {
        group.error = group.title + " yüklenemedi.";
    } finally {
        group.loading = false;
        if (current === key) renderOptions();
    }
}

// Yönetimden dönüldüğünde seçili kişilerin film bağlantıları değişmiş olabilir.
export function refreshPeopleFilters() {
    for (const key of ["actors", "directors"]) {
        if (selection[key].size) loadPeople(key);
    }
}

function showGroup(key) {
    current = key;
    const group = groups[key];
    search.value = "";
    search.placeholder = group.label + " ara";
    search.setAttribute("aria-label", search.placeholder);
    list.dataset.group = key;
    list.setAttribute("aria-label", group.title);
    random.hidden = key !== "categories";
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.group === key));
    filterDialog.querySelector(".filter-content").scrollTop = 0;
    if (key !== "categories" && !group.items && !group.loading) loadPeople(key);
    else renderOptions();
}

export async function loadCategories() {
    const pending = fetchCategories();
    random.disabled = true;
    if (current === "categories") renderOptions();
    await pending;
    updateSelection(false);
    if (current === "categories") renderOptions();
    catalog.render();
}

export function showFilteredMovies(filterBy) {
    if (filterBy?.query) find("#catalog-sort").value = "catalog";
    resetFilters(filterBy);
    showMovies();
}

export function showMovies() {
    if (filterDialog.open) filterDialog.close();
    if (location.hash === "#filmler") find("#filmler").scrollIntoView();
    else location.hash = "#filmler";
}

for (const control of document.querySelectorAll(".kind-options")) {
    control.addEventListener("change", (event) => {
        selection.kind = event.target.value;
        updateSelection();
    });
}
for (const tab of tabs) tab.addEventListener("click", () => showGroup(tab.dataset.group));
list.addEventListener("click", (event) => {
    const button = event.target.closest(".category");
    if (button) toggleOption(current, button.dataset.id ? Number(button.dataset.id) : null);
});
search.addEventListener("input", renderOptions);
catalog.onChange(markOptions);
filterDialog.addEventListener("close", () => {
    groups.actors.items = null;
    groups.directors.items = null;
    showGroup("categories");
});

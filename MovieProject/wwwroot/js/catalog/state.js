import * as categoriesService from "../services/categories.js";

export let categories = [];
export let loadError = "";
export let loading = true;
export const selection = {
    kind: "all",
    query: "",
    categories: new Map(),
    actors: new Map(),
    directors: new Map()
};

export function filterCount() {
    const { kind, query, categories, actors, directors } = selection;
    return categories.size + actors.size + directors.size + Number(!!query) + Number(kind !== "all");
}

export function indexWorks(links, idField) {
    const works = new Map();
    for (const link of links) {
        const id = link[idField];
        if (!works.has(id)) works.set(id, new Set());
        works.get(id).add(link.movieID);
    }
    return works;
}

export async function fetchCategories() {
    loading = true;
    loadError = "";
    try {
        categories = await categoriesService.list();
        for (const id of selection.categories.keys()) {
            const current = categories.find((c) => c.categoryID === id);
            if (current) selection.categories.set(id, current);
            else selection.categories.delete(id);
        }
    } catch (error) {
        categories = [];
        loadError = error.message;
    } finally {
        loading = false;
    }
}

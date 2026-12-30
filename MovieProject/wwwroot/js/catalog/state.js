import * as categoriesService from "../services/categories.js";

export let categories = [];
export let loadError = "";
export let loading = true;
export const activeCategories = new Map();
export let activeMovieFilter = null;
export const pendingCategories = new Map();

export function setMovieFilter(filter) {
    activeMovieFilter = filter;
}

export async function fetchCategories() {
    loading = true;
    loadError = "";
    try {
        categories = await categoriesService.list();
        for (const id of activeCategories.keys()) {
            const current = categories.find((c) => c.categoryID === id);
            if (current) activeCategories.set(id, current);
            else {
                pendingCategories.delete(id);
                activeCategories.delete(id);
            }
        }
    } catch (error) {
        categories = [];
        loadError = error.message;
    } finally {
        loading = false;
    }
}

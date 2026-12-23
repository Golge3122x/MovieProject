"use strict";

function createCategoryPanel() {
    const list = find("#admin-categories");
    const search = find("#category-filter");
    const sort = find("#category-sort");
    const count = find("#category-count");
    const pages = find("#category-pages");
    const pager = createPager(pages, number => {
        pager.setPage(number);
        renderCategories();
        find("#category-panel").scrollIntoView();
    });
    const views = document.querySelectorAll(".view-switch button");

    function row({ categoryID: id, categoryName: name }) {
        const item = document.createElement("div");
        item.className = "admin-row";
        const button = actionButton("select", null, id);
        button.className = "category";
        button.textContent = name;
        const edit = actionButton("edit", "edit", id);
        const remove = actionButton("delete", "trash", id);
        edit.append("Düzenle");
        remove.append("Sil");
        item.append(button, edit, remove);
        return item;
    }

    function render(categories, loading, error) {
        const query = searchKey(search.value);
        const matches = categories.filter(c => searchKey(c.categoryName).includes(query));
        count.textContent = loading || error ? "" : query ? matches.length + " / " + categories.length : categories.length;
        list.setAttribute("aria-busy", String(loading));
        if (loading || error || !matches.length) {
            pages.hidden = true;
            const state = document.createElement("div");
            state.className = "empty";
            state.setAttribute("role", "status");
            state.append(icon(query ? "search" : "tag"));
            state.append(loading ? "Kategoriler yükleniyor…" : error ||
                (query ? "Aramanızla eşleşen kategori yok." : "Henüz kategori eklenmedi."));
            if (!loading && (error || query)) {
                const button = document.createElement("button");
                button.className = "secondary";
                button.textContent = error ? "Tekrar dene" : "Aramayı temizle";
                button.addEventListener("click", error ? loadCategories : () => {
                    search.value = "";
                    renderCategories();
                    search.focus();
                });
                state.append(button);
            }
            list.replaceChildren(state);
            return;
        }
        const direction = sort.value === "desc" ? -1 : 1;
        matches.sort((a, b) => direction * a.categoryName.localeCompare(b.categoryName, "tr"));
        list.replaceChildren(...pager.slice(matches).map(row));
    }

    function clear() {
        pager.setPage(1);
        pages.hidden = true;
        search.value = "";
        count.textContent = "";
        list.replaceChildren();
    }

    function resetPage() {
        pager.setPage(1);
        renderCategories();
    }
    search.addEventListener("input", resetPage);
    sort.addEventListener("change", resetPage);
    for (const button of views) {
        button.addEventListener("click", () => {
            list.classList.toggle("list-view", button.dataset.view === "list");
            for (const view of views) view.setAttribute("aria-pressed", String(view === button));
        });
    }
    return { render, clear };
}

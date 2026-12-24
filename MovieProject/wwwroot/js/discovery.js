"use strict";

function searchKey(value) {
    return value.trim().toLocaleLowerCase("tr").replaceAll("ı", "i");
}

function initCatalogSearch(root) {
    const dialog = root.closest("dialog");
    const input = root.querySelector("input");
    const results = root.querySelector(".search-results");
    const films = root.querySelector(".film-matches");
    const genres = root.querySelector(".genre-matches");

    function close() {
        results.hidden = true;
        dialog.close();
    }

    function fillGroup(list, items, onSelect, emptyText) {
        list.replaceChildren();
        list.previousElementSibling.querySelector("span").textContent = items.length;
        for (const item of items) {
            const button = document.createElement("button");
            button.type = "button";
            if (list === films) button.append(moviePreview(item));
            else button.textContent = item.categoryName;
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
        const matches = catalog.movies.filter(movie => searchKey(movie.movieName).includes(query));
        const tags = categories.filter(item => searchKey(item.categoryName).includes(query));
        fillGroup(films, matches, movie => {
            location.hash = "#film/" + movie.movieID;
        }, catalog.busy ? "Filmler yükleniyor…" : catalog.error ||
            (catalog.movies.length ? "Eşleşen film bulunamadı." : "Henüz film eklenmedi."));
        if (catalog.error) {
            const retry = document.createElement("button");
            retry.dataset.action = "reload-movies";
            retry.textContent = "Tekrar dene";
            films.append(retry);
        }
        fillGroup(genres, tags, item => {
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
        films.parentElement.hidden = !matches.length && !!tags.length && !catalog.error && !catalog.busy;
        genres.parentElement.hidden = !tags.length && !!matches.length && !loadError && !loading;
        results.hidden = false;
        results.scrollTop = 0;
        root.querySelector(".match-count").textContent = matches.length + " film, " + tags.length + " kategori";
    }

    function open() {
        if (!dialog.open) dialog.showModal();
        render();
        input.focus();
        input.select();
    }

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
    dialog.addEventListener("close", () => results.hidden = true);
    return { open, refresh() { if (!results.hidden) render(); } };
}

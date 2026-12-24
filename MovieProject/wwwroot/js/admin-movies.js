"use strict";

function createMoviePanel() {
    const panel = find("#movies-panel");
    const list = find("#admin-movies");
    const sort = find("#movie-sort");
    const search = find("#movie-filter");
    const count = find("#movie-count");
    const pages = find("#admin-movie-pages");
    const pager = createPager(pages, number => {
        pager.setPage(number);
        render();
        panel.scrollIntoView();
    });
    const add = find("#new-movie");
    const dialog = find("#movie-editor");
    const form = find("#movie-form");
    const choices = find("#movie-choices");
    const choiceSearch = find("#choice-search");
    const chosenOnly = find("#chosen-only");
    const file = find("#poster-file");
    const cover = find("#poster-preview");
    const address = find("#poster-address");
    const link = find("#poster-link");
    const clear = find("#clear-poster");
    const note = find("#poster-note");
    const defaultNote = note.textContent;
    const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });
    let movieID;
    let previewTimer;
    let previewUrl;

    function row(movie) {
        const item = find("#admin-movie-row").content.firstElementChild.cloneNode(true);
        const title = item.querySelector(".row-title");
        item.querySelector("a").href = "#film/" + movie.movieID;
        setPoster(item.querySelector(".poster"), movie, true);
        title.querySelector("strong").textContent = movie.movieName;
        title.querySelector("span").textContent = catalog.genres(movie.movieID).map(c => c.categoryName).join(" · ") || "Kategori seçilmedi";
        item.querySelector(".row-score").textContent = movieScore(movie);
        const time = item.querySelector("time");
        time.dateTime = movie.createDate;
        time.textContent = date.format(new Date(movie.createDate));
        item.querySelector(".movie-edit").addEventListener("click", () => openEditor(movie));
        item.querySelector(".movie-delete").addEventListener("click", () => {
            catalog.askRemove("Filmi sil", "“" + movie.movieName + "” filmi, yorumları ve kategori bağlantıları kalıcı olarak silinecek.", async () => {
                await movieApi.deleteMovie(session.accessToken, movie.movieID);
                notify("Film silindi.");
                await catalog.load();
            });
        });
        return item;
    }

    function render() {
        if (panel.hidden || !session?.admin) {
            if (dialog.open) dialog.close();
            return;
        }
        const busy = catalog.busy || loading;
        const error = catalog.error || loadError;
        add.disabled = busy || !!error;
        const query = searchKey(search.value);
        const matches = catalog.movies.filter(movie => searchKey(movie.movieName).includes(query) ||
            catalog.genres(movie.movieID).some(c => searchKey(c.categoryName).includes(query)));
        count.textContent = busy || error ? "" : query ? matches.length + " / " + catalog.movies.length : matches.length;
        if (busy || error || !matches.length) {
            pages.hidden = true;
            const state = document.createElement("div");
            state.className = "empty";
            state.setAttribute("role", "status");
            state.append(icon("film"), busy ? "Filmler yükleniyor…" : error ||
                (query ? "Bu aramayla eşleşen film bulunamadı." : "İlk filmini ekleyerek kataloğu oluştur."));
            if (!busy && (error || query)) {
                const retry = document.createElement("button");
                retry.className = "secondary";
                retry.textContent = error ? "Tekrar dene" : "Aramayı temizle";
                retry.addEventListener("click", () => {
                    if (error) {
                        if (catalog.error) catalog.load();
                        if (loadError) loadCategories();
                    } else {
                        search.value = "";
                        render();
                    }
                });
                state.append(retry);
            }
            list.replaceChildren(state);
            return;
        }
        matches.sort((a, b) => {
            if (sort.value === "name") return a.movieName.localeCompare(b.movieName, "tr");
            if (sort.value === "score") return b.movieIMDBPoint - a.movieIMDBPoint;
            return b.createDate.localeCompare(a.createDate) || b.movieID - a.movieID;
        });
        list.replaceChildren(...pager.slice(matches).map(row));
    }

    function preview() {
        clearTimeout(previewTimer);
        const movieName = form.elements.movieName.value;
        const photoPath = form.elements.photoPath.value.trim();
        const warning = "Kapak fotoğrafı gösterilemedi. Başka bir görsel seçebilirsin.";
        const hasPoster = !!(previewUrl || photoPath);
        note.textContent = previewUrl ? file.files[0].name :
            !photoPath ? defaultNote : posterAddress(photoPath) ? "Mevcut kapak fotoğrafı" : warning;
        find("#choose-poster span").textContent = hasPoster ? "Kapak fotoğrafını değiştir" : "Kapak fotoğrafı seç";
        clear.hidden = !hasPoster;
        setPoster(form.querySelector(".poster"), { movieName, photoPath }, false, () => note.textContent = warning, previewUrl);
    }

    function releaseFile() {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = null;
        file.value = "";
    }

    function showAddress(visible) {
        address.hidden = !visible;
        link.setAttribute("aria-expanded", String(visible));
        link.textContent = visible ? "Adresi gizle" : "Bağlantı kullan";
        if (visible) form.elements.photoPath.focus();
    }

    function filterChoices() {
        const onlySelected = chosenOnly.getAttribute("aria-pressed") === "true";
        const query = searchKey(choiceSearch.value);
        let total = 0;
        let visible = 0;
        for (const label of choices.children) {
            const checked = label.firstElementChild.checked;
            if (checked) total++;
            label.hidden = (onlySelected && !checked) || !searchKey(label.textContent).includes(query);
            if (!label.hidden) visible++;
        }
        chosenOnly.querySelector("span").textContent = total;
        find("#choice-count").textContent = visible === categories.length ? visible : visible + " / " + categories.length;
        const empty = find("#no-choices");
        empty.hidden = visible > 0;
        empty.textContent = !categories.length ? "Henüz kategori eklenmedi." :
            onlySelected && !total ? "Henüz kategori seçmedin." : "Eşleşen kategori bulunamadı.";
    }

    function openEditor(movie) {
        if (!session?.admin || add.disabled) return;
        movieID = movie?.movieID ?? -1;
        find("#movie-editor-title").textContent = movie ? "Filmi düzenle" : "Film ekle";
        form.reset();
        releaseFile();
        showAddress(false);
        chosenOnly.setAttribute("aria-pressed", "false");
        showError(dialog);
        form.elements.movieName.value = movie?.movieName ?? "";
        form.elements.description.value = movie?.description ?? "";
        form.elements.movieIMDBPoint.value = movie?.movieIMDBPoint ?? "";
        form.elements.photoPath.value = movie?.photoPath ?? "";
        const selected = new Set(catalog.genres(movieID).map(c => c.categoryID));
        choices.replaceChildren();
        for (const category of categories) {
            const label = document.createElement("label");
            const input = document.createElement("input");
            input.type = "checkbox";
            input.name = "categoryIDs";
            input.value = category.categoryID;
            input.checked = selected.has(category.categoryID);
            label.append(input, category.categoryName);
            choices.append(label);
        }
        filterChoices();
        choices.scrollTop = 0;
        preview();
        dialog.showModal();
        dialog.scrollTop = 0;
        form.elements.movieName.focus();
    }

    onSubmit(form, async data => {
        if (!session?.admin) return;
        const movie = {
            movieID,
            movieName: data.get("movieName").trim(),
            movieIMDBPoint: Number(data.get("movieIMDBPoint")),
            photoPath: data.get("photoPath").trim(),
            description: data.get("description").trim(),
            categoryIDs: data.getAll("categoryIDs").map(Number)
        };
        const save = form.querySelector("[type=submit]");
        save.textContent = "Kaydediliyor…";
        try {
            await movieApi.saveMovie(session.accessToken, movie, file.files[0]);
        } finally {
            save.textContent = "Kaydet";
        }
        dialog.close();
        notify(movie.movieID === -1 ? "Film eklendi." : "Film güncellendi.");
        search.value = "";
        if (movie.movieID === -1) {
            sort.value = "latest";
            pager.setPage(1);
        }
        await catalog.load();
    });

    add.addEventListener("click", () => openEditor());
    function resetPage() {
        pager.setPage(1);
        render();
    }
    search.addEventListener("input", resetPage);
    sort.addEventListener("change", resetPage);
    choices.addEventListener("change", filterChoices);
    choiceSearch.addEventListener("input", () => {
        choices.scrollTop = 0;
        filterChoices();
    });
    choiceSearch.addEventListener("keydown", event => {
        if (event.key === "Enter") event.preventDefault();
    });
    chosenOnly.addEventListener("click", () => {
        chosenOnly.setAttribute("aria-pressed", String(chosenOnly.getAttribute("aria-pressed") !== "true"));
        choiceSearch.value = "";
        choices.scrollTop = 0;
        filterChoices();
    });
    find("#choose-poster").addEventListener("click", () => file.click());
    cover.addEventListener("click", () => file.click());
    cover.addEventListener("dragover", event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        cover.classList.add("dragging");
    });
    cover.addEventListener("dragleave", () => cover.classList.remove("dragging"));
    cover.addEventListener("drop", event => {
        event.preventDefault();
        cover.classList.remove("dragging");
        if (cover.disabled || !event.dataTransfer.files.length) return;
        if (event.dataTransfer.files.length !== 1) {
            showError(dialog, "Kapak fotoğrafı için tek bir görsel bırak.");
            return;
        }
        file.files = event.dataTransfer.files;
        file.dispatchEvent(new Event("change"));
    });
    link.addEventListener("click", () => showAddress(address.hidden));
    clear.addEventListener("click", () => {
        releaseFile();
        form.elements.photoPath.value = "";
        showError(dialog);
        preview();
    });
    file.addEventListener("change", () => {
        const poster = file.files[0];
        if (!poster) return;
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = null;
        showError(dialog);
        if (!["image/jpeg", "image/png", "image/webp"].includes(poster.type) || !poster.size || poster.size > 5 * 1024 * 1024) {
            releaseFile();
            showError(dialog, "En fazla 5 MB boyutunda bir JPG, PNG veya WebP dosyası seç.");
        } else {
            previewUrl = URL.createObjectURL(poster);
            showAddress(false);
        }
        preview();
    });
    dialog.addEventListener("close", () => {
        clearTimeout(previewTimer);
        releaseFile();
    });
    form.elements.photoPath.addEventListener("input", releaseFile);
    for (const input of [form.elements.movieName, form.elements.photoPath]) {
        input.addEventListener("input", () => {
            clearTimeout(previewTimer);
            previewTimer = setTimeout(preview, 300);
        });
    }
    return { render };
}

import { loadCategories } from "../catalog/filters.js";
import { catalog } from "../catalog/movies.js";
import { movieScore, posterAddress, setPoster } from "../catalog/poster.js";
import { searchKey } from "../catalog/search-rank.js";
import { categories, loadError, loading } from "../catalog/state.js";
import { askRemove } from "../core/confirmation.js";
import { episodeKey } from "../core/media.js";
import { createPager } from "../core/pager.js";
import { session } from "../core/session.js";
import { find, emptyList, notify, onSubmit, showError } from "../core/ui.js";
import * as moviesService from "../services/movies.js";
import * as seriesService from "../services/series.js";
import * as videosService from "../services/videos.js";
import { createAdminSeries } from "./series.js";
import { validImage } from "./uploads.js";
import { createAdminVideo } from "./video.js";

export function createMoviePanel(actorsPanel, directorsPanel) {
    const panel = find("#movies-panel");
    const list = find("#admin-movies");
    const sort = find("#movie-sort");
    const search = find("#movie-filter");
    const count = find("#movie-count");
    const pages = find("#admin-movie-pages");
    const pager = createPager(pages, (number) => {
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
    const videos = createAdminVideo();
    const series = createAdminSeries(videos);
    const type = find("#content-type");
    const warning = find("#type-warning");
    const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });
    let movieID;
    let original;
    let previewTimer;
    let previewUrl;
    const selectTab = setupEditorTabs(dialog, changeType);

    function row(movie) {
        const item = find("#admin-movie-row").content.firstElementChild.cloneNode(true);
        const title = item.querySelector(".row-title");
        item.querySelector("a").href = "#film/" + movie.movieID;
        setPoster(item.querySelector(".poster"), movie, true);
        title.querySelector("strong").textContent = movie.movieName;
        title.querySelector("span").textContent =
            catalog
                .genres(movie.movieID)
                .map((c) => c.categoryName)
                .join(" · ") || "Kategori seçilmedi";
        item.querySelector(".row-kind").textContent = movie.isSeries ? "Dizi" : "Film";
        item.querySelector(".movie-delete").setAttribute(
            "aria-label",
            movie.movieName + " içeriğini sil"
        );
        item.classList.toggle("is-series", !!movie.isSeries);
        item.querySelector(".row-score").textContent = movieScore(movie);
        const time = item.querySelector("time");
        time.dateTime = movie.createDate;
        time.textContent = date.format(new Date(movie.createDate));
        item.querySelector(".movie-edit").addEventListener("click", () => openEditor(movie));
        item.querySelector(".movie-delete").addEventListener("click", () => {
            const details = movie.isSeries
                ? " dizisi, tüm sezonları, bölümleri, videoları ve yorumları silinecek."
                : " filmi, yorumları, kategori, oyuncu ve yönetmen bağlantıları silinecek. Profiller korunacak.";
            askRemove(
                movie.isSeries ? "Diziyi sil" : "Filmi sil",
                "“" + movie.movieName + "”" + details,
                async () => {
                    await moviesService.deleteMovie(movie.movieID);
                    videos.forgetMovie(movie.movieID);
                    notify(movie.isSeries ? "Dizi silindi." : "Film silindi.");
                    await catalog.load();
                }
            );
        });
        return item;
    }

    function render() {
        if (panel.hidden || !session?.admin) {
            videos.leave();
            series.close();
            if (dialog.open) dialog.close();
            return;
        }
        const busy = catalog.busy || loading;
        const error = catalog.error || loadError;
        add.disabled = busy || !!error;
        if (!catalog.busy) videos.restore();
        const query = searchKey(search.value);
        const matches = catalog.searchByNameOrGenre(query);
        const resultCount = query ? matches.length + " / " + catalog.movies.length : matches.length;
        count.textContent = busy || error ? "" : resultCount;
        if (busy || error || !matches.length) {
            pages.hidden = true;
            const state = emptyList({
                symbol: "film",
                loading: busy && "Filmler yükleniyor…",
                error,
                message: query
                    ? "Bu aramayla eşleşen film bulunamadı."
                    : "İlk filmini ekleyerek kataloğu oluştur.",
                search: query ? search : null,
                reload() {
                    if (catalog.error) catalog.load();
                    if (loadError) loadCategories();
                }
            });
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
        if (previewUrl) note.textContent = file.files[0].name;
        else if (!photoPath) note.textContent = defaultNote;
        else note.textContent = posterAddress(photoPath) ? "Mevcut kapak fotoğrafı" : warning;
        find("#choose-poster span").textContent = hasPoster
            ? "Kapak fotoğrafını değiştir"
            : "Kapak fotoğrafı seç";
        clear.hidden = !hasPoster;
        setPoster(
            form.querySelector(".poster"),
            { movieName, photoPath },
            false,
            () => (note.textContent = warning),
            previewUrl
        );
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
        find("#choice-count").textContent =
            visible === categories.length ? visible : visible + " / " + categories.length;
        const empty = find("#no-choices");
        empty.hidden = visible > 0;
        if (!categories.length) empty.textContent = "Henüz kategori eklenmedi.";
        else if (onlySelected && !total) empty.textContent = "Henüz kategori seçmedin.";
        else empty.textContent = "Eşleşen kategori bulunamadı.";
    }

    function changeType() {
        const isSeries = form.elements.type.value === "series";
        const changing = !!original && original.isSeries !== isSeries;
        const title = find("#movie-editor-title");
        if (movieID === -1) title.textContent = "İçerik ekle";
        else if (changing)
            title.textContent = isSeries ? "Filmi diziye dönüştür" : "Diziyi filme dönüştür";
        else title.textContent = isSeries ? "Diziyi düzenle" : "Filmi düzenle";

        if (warning) {
            warning.hidden = !changing;
            if (!changing) warning.textContent = "";
            else if (isSeries)
                warning.textContent =
                    "Diziye dönüştürürsen mevcut film videosu silinir. Sezonları ve bölümleri kayıttan sonra ekleyebilirsin.";
            else
                warning.textContent =
                    "Filme dönüştürürsen tüm sezonlar, bölümler ve bunlara ait videolar ile kapaklar silinir.";
        }
        find("#content-name").textContent = isSeries ? "Dizi adı" : "Film adı";
        find("#video-field").hidden = isSeries;
        const canManage = isSeries && !!original?.isSeries;
        find("#series-note").hidden = !isSeries || canManage;
        const mediaVisible = !find("#content-media").hidden;
        if (!canManage) series.close();
        else if (mediaVisible) series.open(original);
        // Bölüm formunun kaydı, dizinin genel bilgilerini değiştirmez.
        const save = find("#save-movie");
        if (canManage && mediaVisible) save.textContent = "Diziyi kaydet";
        else if (isSeries && !canManage) save.textContent = "Kaydet ve devam et";
        else save.textContent = "Kaydet";
        find("#movie-actions [data-close]").textContent = canManage && mediaVisible ? "Kapat" : "Vazgeç";
    }

    type.addEventListener("change", changeType);

    function openEditor(movie, tab = 0) {
        if (!session?.admin || add.disabled) return;
        movieID = movie?.movieID ?? -1;
        original = movie;
        find("#editing-name").textContent = movie?.movieName || "";
        series.close();
        actorsPanel.loadSelection(movieID);
        directorsPanel.loadSelection(movieID);
        form.reset();
        type.hidden = !!movie && !warning;
        form.elements.type.value = movie?.isSeries ? "series" : "movie";
        find("#video-file").value = "";
        videos.open(movie?.isSeries ? null : movie);
        releaseFile();
        showAddress(false);
        chosenOnly.setAttribute("aria-pressed", "false");
        showError(dialog);
        form.elements.movieName.value = movie?.movieName ?? "";
        form.elements.description.value = movie?.description ?? "";
        form.elements.movieIMDBPoint.value = movie?.movieIMDBPoint ?? "";
        form.elements.photoPath.value = movie?.photoPath ?? "";
        const selected = new Set(catalog.genres(movieID).map((c) => c.categoryID));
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
        if (!dialog.open) dialog.showModal();
        selectTab(tab);
        if (tab === 0) form.elements.movieName.focus({ preventScroll: true });
        else find("#content-media").focus({ preventScroll: true });
    }

    async function confirmChange(movie, save) {
        const name = original.movieName;
        const toSeries = movie.isSeries;
        const label = toSeries ? "Diziye dönüştür" : "Filme dönüştür";
        let details;
        if (toSeries) {
            const current = await videosService.status(movie.movieID);
            const pendingVideoPath = current.isPublished ? null : current.videoPath || null;
            movie.typeChange = { videoPath: current.publishedVideoPath ?? "", pendingVideoPath };
            if (pendingVideoPath && current.publishedVideoPath) {
                details =
                    "Yayındaki video ve onay bekleyen sürüm tüm kaliteleriyle kalıcı olarak silinecek.";
            } else if (current.videoPath) {
                details = "Film videosu tüm kaliteleriyle kalıcı olarak silinecek.";
            } else {
                details = "Diziye sezon ve bölüm ekleyebileceksin.";
            }
        } else {
            const seasons = await seriesService.manage(movie.movieID);
            const episodes = seasons.flatMap((s) => s.episodes);
            movie.typeChange = {
                seasonIDs: seasons.map((s) => s.seasonID),
                episodeVideos: Object.fromEntries(
                    episodes.map((e) => [e.episodeID, e.videoPath ?? null])
                )
            };
            const count = episodes.filter((e) => e.videoPath).length;
            details = seasons.length
                ? seasons.length +
                  " sezon, " +
                  episodes.length +
                  " bölüm ve " +
                  count +
                  " video kalıcı olarak silinecek. Taslaklar ve bölüm kapakları buna dahil."
                : "Film için tek bir video kullanabileceksin.";
        }
        if (!dialog.open || movieID !== movie.movieID || !session?.admin) return;
        const target = toSeries ? "diziye" : "filme";
        askRemove(
            label,
            "“" +
                name +
                "” " +
                target +
                " dönüştürülecek. " +
                details +
                " Devam eden video hazırlıkları iptal edilecek. Yorumlar ve içerik bilgileri korunacak.",
            save,
            label
        );
    }

    onSubmit(form, async (data) => {
        if (!session?.admin) return;
        const movie = {
            movieID,
            isSeries: form.elements.type.value === "series",
            movieName: data.get("movieName").trim(),
            movieIMDBPoint: Number(data.get("movieIMDBPoint")),
            photoPath: data.get("photoPath").trim(),
            description: data.get("description").trim(),
            cast: actorsPanel.getSelection(),
            directorIDs: directorsPanel.getSelection(),
            categoryIDs: data.getAll("categoryIDs").map(Number)
        };
        const video = movie.isSeries ? null : videos.selected();
        const poster = file.files[0];
        const save = () => saveMovie(movie, poster, video);
        if (original && original.isSeries !== movie.isSeries) return confirmChange(movie, save);
        await save();
    });

    async function saveMovie(movie, poster, video) {
        const save = find("#save-movie");
        const label = save.textContent;
        let savedID;
        save.textContent = "Kaydediliyor…";
        try {
            const saved = await moviesService.save(movie, poster);
            savedID = saved.result;
            if (movie.typeChange) {
                if (movie.isSeries) {
                    videos.forget(savedID);
                } else {
                    for (const id of Object.keys(movie.typeChange.episodeVideos)) {
                        videos.forget(episodeKey(id));
                    }
                }
            }
            if (video) videos.start(savedID, movie.movieName, video);
        } finally {
            save.textContent = label;
        }
        const isNew = movie.movieID === -1;
        const continueSeries = movie.isSeries && (isNew || movie.typeChange);
        if (!continueSeries) dialog.close();
        if (movie.typeChange) {
            notify(movie.isSeries ? "Diziye dönüştürüldü." : "Filme dönüştürüldü.");
        } else {
            const typeName = movie.isSeries ? "Dizi" : "Film";
            notify(typeName + (isNew ? " eklendi." : " güncellendi."));
        }

        search.value = "";
        if (isNew) {
            sort.value = "latest";
            pager.setPage(1);
        }
        await catalog.load();
        if (!continueSeries || !dialog.open || panel.hidden || !session?.admin) return;
        const savedMovie = catalog.movies.find((item) => item.movieID === savedID);
        if (savedMovie && !add.disabled) {
            openEditor(savedMovie, 2);
            find("#series-feedback").textContent = "Dizi kaydedildi.";
        } else {
            dialog.close();
            notify("Dizi kaydedildi. Sezon eklemek için listeyi yenileyip diziyi aç.");
        }
    }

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
    choiceSearch.addEventListener("keydown", (event) => {
        if (event.key === "Enter") event.preventDefault();
    });
    chosenOnly.addEventListener("click", () => {
        chosenOnly.setAttribute(
            "aria-pressed",
            String(chosenOnly.getAttribute("aria-pressed") !== "true")
        );
        choiceSearch.value = "";
        choices.scrollTop = 0;
        filterChoices();
    });
    find("#choose-poster").addEventListener("click", () => file.click());
    cover.addEventListener("click", () => file.click());
    cover.addEventListener("dragover", (event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        cover.classList.add("dragging");
    });
    cover.addEventListener("dragleave", () => cover.classList.remove("dragging"));
    cover.addEventListener("drop", (event) => {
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
        if (!validImage(poster)) {
            releaseFile();
            showError(dialog, "En fazla 5 MB boyutunda bir JPG, PNG veya WebP dosyası seç.");
        } else {
            previewUrl = URL.createObjectURL(poster);
            showAddress(false);
        }
        preview();
    });
    dialog.addEventListener("close", () => {
        videos.close();
        series.close();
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

function setupEditorTabs(dialog, onChange) {
    const tabs = [...dialog.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));

    function select(index) {
        tabs.forEach((tab, i) => {
            const active = i === index;
            tab.setAttribute("aria-selected", String(active));
            tab.tabIndex = active ? 0 : -1;
            panels[i].hidden = !active;
        });
        onChange();
    }

    tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => select(index));
        tab.addEventListener("keydown", (event) => {
            const targets = {
                ArrowRight: (index + 1) % tabs.length,
                ArrowLeft: (index + tabs.length - 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1
            };
            const next = targets[event.key];
            if (next === undefined) return;
            event.preventDefault();
            select(next);
            tabs[next].focus();
        });
    });

    // Başka sekmeden kaydederken tarayıcı ilk hatalı alana odaklanabilsin.
    dialog.addEventListener(
        "invalid",
        (event) => {
            const index = panels.findIndex((panel) => panel.contains(event.target));
            if (index >= 0 && panels[index].hidden) select(index);
        },
        true
    );

    return (index) => {
        select(index);
        for (const panel of panels) panel.scrollTop = 0;
    };
}

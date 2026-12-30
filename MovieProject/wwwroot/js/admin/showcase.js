import { catalog, moviePreview } from "../catalog/movies.js";
import { movieScore, posterAddress } from "../catalog/poster.js";
import { searchKey } from "../catalog/search-rank.js";
import { automaticShowcase } from "../catalog/showcase.js";
import { session } from "../core/session.js";
import { find, icon, notify } from "../core/ui.js";
import * as showcaseService from "../services/showcase.js";

export function createShowcasePanel() {
    const panel = find("#showcase-panel");
    const workspace = find("#showcase-workspace");
    const message = find("#showcase-message");
    const reload = find("#reload-showcase");
    const save = find("#save-showcase");
    const discard = find("#discard-showcase");
    const automatic = find("#automatic-showcase");
    const list = find("#showcase-order");
    const library = find("#showcase-library");
    const search = find("#showcase-search");
    const preview = panel.querySelector(".showcase-preview");
    const template = find("#lineup-item").content.firstElementChild;
    const labels = { up: "Yukarı taşı", down: "Aşağı taşı", remove: "Vitrinden çıkar" };
    let original;
    let order = [];
    let byId = new Map();
    let defaults = [];
    let selected;
    let dragging;
    let saving = false;
    let conflict = false;

    const dirty = () =>
        original && (original.length !== order.length || order.some((id, i) => original[i] !== id));
    const visibleIds = () => (order.length ? order : defaults);

    function updatePreview() {
        const ids = visibleIds();
        if (!ids.includes(selected)) selected = ids[0];
        const movie = byId.get(selected);
        preview.hidden = !movie;
        if (!movie) return;
        preview.querySelector(".preview-state").textContent = dirty() ? "Önizleme" : "Yayında";
        preview.querySelector("h3").textContent = movie.movieName;
        preview.querySelector("p").textContent = [
            "IMDb " + movieScore(movie),
            ...catalog
                .genres(selected)
                .slice(0, 3)
                .map((c) => c.categoryName)
        ].join("  ·  ");
        const art = preview.querySelector(".preview-art");
        if (art.dataset.movie !== String(selected)) {
            art.dataset.movie = selected;
            art.replaceChildren();
            const path = posterAddress(movie.photoPath);
            if (path) {
                const image = new Image();
                image.alt = "";
                image.referrerPolicy = "no-referrer";
                image.onerror = () => image.remove();
                image.src = path;
                art.append(image);
            }
        }
        preview.querySelector(".preview-controls").hidden = ids.length < 2;
        preview.querySelector(".preview-controls > span").textContent =
            ids.indexOf(selected) + 1 + " / " + ids.length;
        for (const [index, item] of [...list.children].entries()) {
            item.querySelector(".lineup-film").setAttribute(
                "aria-pressed",
                String(ids[index] === selected)
            );
        }
    }

    function movieLabel(movie) {
        const label = moviePreview(movie, false);
        const img = label.querySelector("img");
        if (img) img.draggable = false;
        return label;
    }

    function renderLibrary() {
        const matches = catalog.searchByNameOrGenre(searchKey(search.value));
        find("#library-count").textContent = matches.length;
        const added = new Set(order);
        const items = document.createDocumentFragment();
        for (const movie of matches) {
            const button = document.createElement("button");
            button.type = "button";
            button.disabled = added.has(movie.movieID);
            const action = document.createElement("span");
            action.className = "library-action";
            action.append(icon(button.disabled ? "check" : "add"), button.disabled ? "Eklendi" : "Ekle");
            button.append(movieLabel(movie), action);
            button.addEventListener("click", (event) => {
                if (order.includes(movie.movieID)) return;
                selected = movie.movieID;
                order.push(selected);
                const top = library.getBoundingClientRect().top;
                renderEditor();
                if (library.getBoundingClientRect().left === list.getBoundingClientRect().left) {
                    window.scrollBy({
                        top: library.getBoundingClientRect().top - top,
                        behavior: "instant"
                    });
                }
                list.scrollTop = list.scrollHeight;
                if (event.detail === 0) search.focus({ preventScroll: true });
            });
            items.append(button);
        }
        if (!matches.length) {
            const empty = document.createElement("p");
            empty.textContent = catalog.movies.length
                ? "Eşleşen film bulunamadı."
                : "Henüz film eklenmedi.";
            items.append(empty);
        }
        library.replaceChildren(items);
    }

    function move(from, to) {
        if (from === to || to < 0 || to >= order.length || from < 0) return;
        selected = order.splice(from, 1)[0];
        order.splice(to, 0, selected);
        renderEditor(false);
        const row = list.children[to];
        row.querySelector(".lineup-film").focus({ preventScroll: true });
        row.scrollIntoView({ block: "nearest" });
    }

    function renderEditor(refreshLibrary = true) {
        const manual = order.length > 0;
        save.disabled = discard.disabled = saving || !dirty();
        save.disabled ||= conflict;
        automatic.disabled = !catalog.movies.length;
        automatic.textContent = manual ? "Otomatiğe dön" : "Bu sırayı kullan";
        find("#lineup-count").textContent = manual ? order.length : "Otomatik";
        find("#lineup-help").textContent = manual
            ? "Filmleri sürükleyerek veya oklarla sırala. İlk film açılışta görünür."
            : "Bu sıra otomatik oluşturuldu. Mevcut sırayı kullan veya film seçerek kendi listeni oluştur.";
        if (!conflict) message.textContent = dirty() ? "Kaydedilmemiş değişiklikler var." : "";
        list.replaceChildren(
            ...visibleIds().map((id, index) => {
                const movie = byId.get(id);
                const row = template.cloneNode(true);
                row.querySelector(".order-number").textContent = String(index + 1).padStart(2, "0");
                row.querySelector(".lineup-film").append(movieLabel(movie));
                if (!manual) {
                    row.draggable = false;
                    row.querySelectorAll(".grip, button:not(.lineup-film)").forEach((element) =>
                        element.remove()
                    );
                    return row;
                }
                for (const [key, text] of Object.entries(labels)) {
                    const label = document.createElement("span");
                    label.className = "visually-hidden";
                    label.textContent = movie.movieName + " · " + text;
                    row.querySelector('[data-move="' + key + '"]').append(label);
                }
                row.querySelector("[data-move=up]").disabled = index === 0;
                row.querySelector("[data-move=down]").disabled = index === order.length - 1;
                return row;
            })
        );
        if (refreshLibrary) renderLibrary();
        updatePreview();
    }

    function render() {
        find("#showcase-count").textContent = catalog.showcaseIds.length || "";
        if (panel.hidden || saving) return;
        const error = catalog.error || catalog.showcaseError;
        workspace.hidden = catalog.busy || !!error;
        reload.hidden = catalog.busy || !error;
        if (workspace.hidden) {
            message.textContent = catalog.busy ? "Vitrin yükleniyor…" : error;
            save.disabled = discard.disabled = true;
            return;
        }
        if (original !== catalog.showcaseIds) {
            byId = new Map(catalog.movies.map((movie) => [movie.movieID, movie]));
            original = catalog.showcaseIds;
            order = original.filter((id) => byId.has(id));
            defaults = automaticShowcase(catalog.movies).map((movie) => movie.movieID);
            selected = undefined;
            conflict = false;
        }
        reload.hidden = !conflict;
        renderEditor();
    }

    function setVisible(visible) {
        panel.hidden = find("#showcase-actions").hidden = !visible;
        if (!session?.admin) {
            original = undefined;
            search.value = "";
        }
        if (visible) render();
    }

    function rowIndex(target) {
        return [...list.children].indexOf(target.closest("li"));
    }
    list.addEventListener("click", (event) => {
        const action = event.target.closest("button")?.dataset.move;
        const index = rowIndex(event.target);
        if (!action || index < 0) return;
        if (action === "preview") {
            selected = visibleIds()[index];
            updatePreview();
        } else if (action === "remove") {
            order.splice(index, 1);
            renderEditor();
            (
                list.children[Math.min(index, order.length - 1)]?.querySelector(".lineup-film") ||
                automatic
            ).focus({ preventScroll: true });
        } else move(index, index + (action === "up" ? -1 : 1));
    });
    list.addEventListener("dragstart", (event) => {
        if (!order.length) return event.preventDefault();
        dragging = rowIndex(event.target);
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", byId.get(order[dragging]).movieName);
    });
    function clearMarker() {
        list.querySelector(".drop-before, .drop-after")?.classList.remove("drop-before", "drop-after");
    }
    list.addEventListener("dragover", (event) => {
        if (dragging == null) return;
        event.preventDefault();
        const to = rowIndex(event.target);
        clearMarker();
        if (to >= 0 && dragging !== to)
            list.children[to].classList.add(to < dragging ? "drop-before" : "drop-after");
    });
    list.addEventListener("drop", (event) => {
        event.preventDefault();
        if (dragging != null) move(dragging, rowIndex(event.target));
        dragging = null;
        clearMarker();
    });
    list.addEventListener("dragend", () => {
        dragging = null;
        clearMarker();
    });
    for (const button of preview.querySelectorAll("[data-preview]")) {
        button.addEventListener("click", () => {
            const ids = visibleIds();
            selected =
                ids[(ids.indexOf(selected) + Number(button.dataset.preview) + ids.length) % ids.length];
            updatePreview();
        });
    }
    search.addEventListener("input", () => {
        renderLibrary();
        library.scrollTop = 0;
    });
    automatic.addEventListener("click", () => {
        order = order.length ? [] : [...defaults];
        selected = undefined;
        renderEditor();
    });
    discard.addEventListener("click", () => {
        if (conflict) return catalog.load();
        order = [...original].filter((id) => byId.has(id));
        selected = undefined;
        renderEditor();
    });
    reload.addEventListener("click", () => catalog.load());
    save.addEventListener("click", async () => {
        if (saving || !session?.admin || !dirty()) return;
        saving = workspace.inert = save.disabled = discard.disabled = true;
        save.querySelector("span").textContent = "Kaydediliyor…";
        try {
            const ids = await showcaseService.save(order, original);
            catalog.setShowcase(ids);
            notify(ids.length ? "Ana sayfa vitrini güncellendi." : "Otomatik vitrin etkinleştirildi.");
        } catch (e) {
            conflict = e.status === 409;
            reload.hidden = !conflict;
            message.textContent = e.message;
        } finally {
            saving = workspace.inert = false;
            save.querySelector("span").textContent = "Kaydet";
            if (original !== catalog.showcaseIds) render();
            else {
                save.disabled = conflict;
                discard.disabled = false;
            }
        }
    });
    return { render, setVisible };
}

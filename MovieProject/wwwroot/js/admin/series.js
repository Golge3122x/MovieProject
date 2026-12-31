import { posterAddress } from "../catalog/poster.js";
import { askRemove } from "../core/confirmation.js";
import { episodeKey } from "../core/media.js";
import { session } from "../core/session.js";
import { find, onSubmit, retry, showError } from "../core/ui.js";
import { episodeDetails, seasonTitle } from "../core/episode-format.js";
import * as seriesService from "../services/series.js";
import { validImage, validVideo } from "./uploads.js";

export function createAdminSeries(videos) {
    const dialog = find("#movie-editor");
    const library = find("#series-library");
    const seasonBrowser = find("#season-browser");
    const media = find("#content-media");
    const newSeason = find("#new-season");
    const feedback = find("#series-feedback");
    const clearPhoto = find("#part-clear-cover");
    const form = find("#part-form");
    const fields = form.elements;
    const select = find("#manage-season");
    const message = find("#series-message");
    const rows = find("#managed-episodes");
    const photo = find("#part-photo");
    const file = find("#part-video");
    const removeVideo = find("#part-delete-video");
    const clearVideo = find("#part-clear-video");
    const cover = find("#part-cover");
    let movie;
    let seasons = [];
    let part;
    let kind;
    let request = 0;
    let preview;
    let parentID;
    let returnFocus;
    let scrollTop = 0;
    const active = () => !!movie && dialog.open && session?.admin;
    const current = () => seasons.find((s) => s.seasonID === Number(select.value));

    function action(label, run, style = "secondary") {
        const button = document.createElement("button");
        button.className = style;
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", async () => {
            showError(dialog);
            const target = movie;
            try {
                const task = run();
                if (!task) return;
                button.disabled = true;
                await task;
            } catch (error) {
                if (target === movie) showError(dialog, error.message);
            } finally {
                button.disabled = false;
            }
        });
        return button;
    }

    function remove(isEpisode, item) {
        const season = current();
        const target = movie;
        const text = isEpisode
            ? "“" + item.episodeName + "” ve bölüm videosu silinecek."
            : seasonTitle(season) + " ve bu sezondaki tüm bölüm ve videolar silinecek.";
        askRemove(isEpisode ? "Bölümü sil" : "Sezonu sil", text, async () => {
            await seriesService.deletePart(
                isEpisode ? "Episode" : "Season",
                isEpisode ? item.episodeID : season.seasonID
            );
            for (const episode of isEpisode ? [item] : season.episodes)
                videos.forget(episodeKey(episode.episodeID));
            if (movie !== target) return;
            feedback.textContent = isEpisode ? "Bölüm silindi." : "Sezon silindi.";
            await refresh(season.seasonID);
        });
    }

    function row(episode) {
        const item = document.createElement("div");
        item.className = "managed-row";
        item.dataset.episode = episode.episodeID;
        const job = videos.job(episodeKey(episode.episodeID));
        const busy = videos.busy(job?.value);
        const info = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = episode.episodeNumber + ". " + episode.episodeName;
        const state = document.createElement("span");
        state.className = episode.isPublished ? "published" : "draft";
        const draft = episode.videoPath ? "Taslak · Video hazır" : "Taslak · Video yok";
        const stage = episode.isPublished ? "Yayında" : draft;
        state.textContent = busy
            ? job.info.textContent
            : [stage, episodeDetails(episode)].filter(Boolean).join(" · ");
        if (!busy && ["error", "cancelled"].includes(job?.value.stage))
            state.textContent += " · " + job.info.textContent;
        info.append(name, state);
        const tools = document.createElement("div");
        tools.className = "part-tools";
        if (busy) {
            if (videos.canCancel(job))
                tools.append(action("İptal et", () => videos.cancel(job), "remove-part"));
        } else if (episode.videoPath) {
            tools.append(
                action(
                    episode.isPublished ? "Yayından kaldır" : "Yayımla",
                    async () => {
                        const target = movie;
                        await seriesService.publish(episode.episodeID, !episode.isPublished);
                        videos.forget(episodeKey(episode.episodeID));
                        videos.refreshTransfers();
                        if (target !== movie) return;
                        feedback.textContent = episode.isPublished
                            ? "Bölüm yayından kaldırıldı."
                            : "Bölüm yayımlandı.";
                        await refresh();
                    },
                    episode.isPublished ? "secondary" : "primary"
                )
            );
        }
        tools.append(
            action("Düzenle", () => edit("Episode", episode)),
            action("Sil", () => remove(true, episode), "remove-part")
        );
        item.append(info, tools);
        return item;
    }

    function render() {
        const season = current();
        find("#season-content").hidden = !season;
        if (!season) rows.replaceChildren();
        select.disabled = !season;
        newSeason.hidden = false;
        message.hidden = !!season;
        message.textContent = season ? "" : "İlk sezonu ekleyerek bölümleri oluşturmaya başlayın.";
        if (!season) return;
        const count = season.episodes.length;
        const published = season.episodes.filter((e) => e.isPublished).length;
        find("#managed-count").textContent = count + " toplam · " + published + " yayında";
        rows.replaceChildren(...season.episodes.map(row));
        if (!count) rows.textContent = "Henüz bölüm eklenmedi.";
    }

    async function refresh(selectedID) {
        if (!active()) return;
        const id = ++request;
        const target = movie.movieID;
        try {
            const result = await seriesService.manage(target);
            if (id !== request || !active()) return;
            seasons = result;
            selectedID ??= Number(select.value);
            select.replaceChildren(...seasons.map((s) => new Option(seasonTitle(s), s.seasonID)));
            if (seasons.some((s) => s.seasonID === selectedID)) select.value = String(selectedID);
            if (!form.hidden && kind === "Episode" && part) {
                part = current()?.episodes.find((e) => e.episodeID === part.episodeID) ?? part;
                updateVideo();
            }
            render();
        } catch (error) {
            if (id !== request || !active()) return;
            newSeason.hidden = true;
            find("#season-content").hidden = true;
            message.hidden = false;
            retry(message, "Sezonlar yüklenemedi. " + error.message, () => refresh(selectedID), "link");
        }
    }

    function open(item) {
        if (movie?.movieID === item.movieID) return;
        close();
        movie = item;
        library.hidden = false;
        newSeason.hidden = true;
        find("#season-content").hidden = true;
        message.hidden = false;
        message.textContent = "Sezonlar yükleniyor…";
        refresh();
    }

    function listView() {
        if (preview) URL.revokeObjectURL(preview);
        preview = null;
        part = kind = parentID = null;
        form.reset();
        form.hidden = true;
        seasonBrowser.hidden = false;
        find("#part-actions").hidden = true;
        find("#movie-actions").hidden = false;
        media.scrollTop = scrollTop;
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
        returnFocus = null;
    }

    function close() {
        if (!movie) return;
        ++request;
        library.hidden = true;
        feedback.textContent = "";
        movie = null;
        seasons = [];
        rows.replaceChildren();
        select.replaceChildren();
        if (!form.hidden) listView();
    }

    function cancelEdit() {
        if (dialog.ariaBusy === "true") return;
        showError(dialog);
        listView();
    }

    function updatePhoto() {
        if (preview) URL.revokeObjectURL(preview);
        const selected = photo.files[0];
        clearPhoto.hidden = !selected;
        preview = selected && URL.createObjectURL(selected);
        const path = preview || posterAddress(part?.photoPath);
        cover.hidden = !path;
        if (path) cover.src = path;
        else cover.removeAttribute("src");
        find("#part-cover-note").textContent =
            selected?.name || (path ? "Mevcut kapak" : "İsteğe bağlı · JPG, PNG veya WebP");
    }

    function updateVideo() {
        const job = videos.job(episodeKey(part?.episodeID));
        const processing = videos.busy(job?.value);
        find("#part-pick-video").hidden = processing;
        find("#part-pick-video").textContent =
            part?.videoPath || file.files[0] ? "Videoyu değiştir" : "Video seç";
        removeVideo.hidden = processing || !!file.files[0] || !part?.videoPath;
        clearVideo.hidden = processing || !file.files[0];
        find("#part-video-note").textContent = processing
            ? job.info.textContent
            : file.files[0]?.name ||
              (part?.videoPath
                  ? "Yeni video seçmezsen mevcut kayıt korunur."
                  : "Hazır olunca bölüm listesinden yayımlayabilirsin.");
    }

    function edit(type, value) {
        kind = type;
        part = value;
        feedback.textContent = "";
        returnFocus = document.activeElement;
        scrollTop = media.scrollTop;
        parentID = current()?.seasonID;
        form.reset();
        showError(dialog);
        const episode = type === "Episode";
        const season = current();
        const items = episode ? season.episodes : seasons;
        const number = episode ? "episodeNumber" : "seasonNumber";
        const label = episode ? "Bölüm" : "Sezon";
        find("#part-parent").textContent =
            movie.movieName + (episode ? " · " + seasonTitle(season) : "");
        const editTitle = episode ? "Bölümü düzenle" : "Sezonu düzenle";
        find("#part-title").textContent = value ? editTitle : label + " ekle";
        find("#part-label").textContent = label + " adı" + (episode ? "" : " (isteğe bağlı)");
        fields.number.value = value?.[number] ?? (items.at(-1)?.[number] || 0) + 1;
        fields.title.required = episode;
        fields.title.value = (episode ? value?.episodeName : value?.seasonName) || "";
        fields.description.value = value?.description || "";
        fields.date.value = value?.releaseDate?.slice(0, 10) || "";
        fields.score.value = value?.episodeIMDBPoint ?? "";
        find("#part-score").hidden = find("#part-media").hidden = !episode;
        updatePhoto();
        updateVideo();
        seasonBrowser.hidden = true;
        form.hidden = false;
        find("#movie-actions").hidden = true;
        find("#part-actions").hidden = false;
        find("#save-part").textContent = episode ? "Bölümü kaydet" : "Sezonu kaydet";
        media.scrollTop = 0;
        fields.title.focus({ preventScroll: true });
    }

    onSubmit(form, async () => {
        if (!active() || form.hidden) return;
        const target = movie;
        const episode = kind === "Episode";
        const season = seasons.find((item) => item.seasonID === parentID);
        if (episode && !season) throw new Error("Sezon bulunamadı. Listeyi yenileyip tekrar dene.");
        const number = Number(fields.number.value);
        const title = fields.title.value.trim();
        const data = {
            description: fields.description.value.trim(),
            releaseDate: fields.date.value || null
        };
        if (episode)
            Object.assign(data, {
                seasonID: season.seasonID,
                episodeID: part?.episodeID ?? -1,
                episodeName: title,
                episodeNumber: number,
                episodeIMDBPoint: fields.score.value ? Number(fields.score.value) : null
            });
        else
            Object.assign(data, {
                movieID: movie.movieID,
                seasonID: part?.seasonID ?? -1,
                seasonName: title,
                seasonNumber: number
            });
        const video = file.files[0];
        if (video && !validVideo(video))
            throw new Error("En fazla 20 GB boyutunda bir MP4, MOV, MKV veya WebM seçin.");
        if (photo.files[0] && !validImage(photo.files[0]))
            throw new Error("En fazla 5 MB boyutunda JPG, PNG veya WebP seç.");
        const siblings = episode ? season.episodes : seasons;
        const numberKey = episode ? "episodeNumber" : "seasonNumber";
        if (part?.[numberKey] !== number && siblings.some((item) => item[numberKey] === number))
            throw new Error(
                episode
                    ? "Bu bölüm numarası zaten kullanılıyor."
                    : "Bu sezon numarası zaten kullanılıyor."
            );
        const saved = await seriesService.savePart(kind, data, photo.files[0]);
        if (target !== movie || !active()) return;
        if (episode && video)
            videos.start(
                episodeKey(saved.result),
                movie.movieName + " · S" + season.seasonNumber + " B" + number + " · " + title,
                video,
                movie.movieID
            );
        else if (part) videos.refreshTransfers();
        listView();
        feedback.textContent = episode ? "Bölüm kaydedildi." : "Sezon kaydedildi.";
        await refresh(episode ? season.seasonID : saved.result);
        if (target !== movie) return;
        const updated = rows.querySelector('[data-episode="' + saved.result + '"]');
        if (episode && updated) updated.scrollIntoView({ block: "nearest" });
        else media.scrollTop = 0;
    });

    videos.changes.addEventListener("update", ({ detail }) => {
        if (!active()) return;
        if (detail.value.stage === "ready") {
            if (seasons.some((s) => s.episodes.some((e) => episodeKey(e.episodeID) === detail.id)))
                refresh();
            return;
        }
        const episode = current()?.episodes.find((e) => episodeKey(e.episodeID) === detail.id);
        if (!episode) return;
        if (!form.hidden && part === episode) updateVideo();
        const element = rows.querySelector('[data-episode="' + episode.episodeID + '"]');
        if (element && videos.busy(detail.value) && element.dataset.stage === detail.value.stage)
            element.querySelector("span").textContent = videos.job(detail.id).info.textContent;
        else {
            const updated = row(episode);
            updated.dataset.stage = detail.value.stage;
            element?.replaceWith(updated);
        }
    });
    find("#new-season").addEventListener("click", () => edit("Season"));
    find("#edit-season").addEventListener("click", () => edit("Season", current()));
    find("#delete-season").addEventListener("click", () => remove(false, current()));
    find("#new-episode").addEventListener("click", () => edit("Episode"));
    find("#part-pick-cover").addEventListener("click", () => photo.click());
    find("#part-pick-video").addEventListener("click", () => file.click());
    clearVideo.addEventListener("click", () => {
        file.value = "";
        updateVideo();
    });
    removeVideo.addEventListener("click", () => {
        if (kind !== "Episode" || !part?.videoPath) return;
        const episode = part;
        videos.askDelete(
            episodeKey(episode.episodeID),
            episode.episodeName,
            episode.videoPath,
            async () => {
                if (!active() || part?.episodeID !== episode.episodeID) return;
                Object.assign(part, { videoPath: null, isPublished: false, durationSeconds: null });
                updateVideo();
                render();
                await refresh();
            }
        );
    });
    clearPhoto.addEventListener("click", () => {
        photo.value = "";
        updatePhoto();
    });
    cover.addEventListener("error", () => {
        cover.hidden = true;
        find("#part-cover-note").textContent = "Kapak önizlemesi yüklenemedi.";
    });
    photo.addEventListener("change", () => {
        showError(dialog);
        if (photo.files[0] && !validImage(photo.files[0])) {
            photo.value = "";
            showError(dialog, "En fazla 5 MB boyutunda JPG, PNG veya WebP seç.");
        }
        updatePhoto();
    });
    file.addEventListener("change", () => {
        showError(dialog);
        if (file.files[0] && !validVideo(file.files[0])) {
            file.value = "";
            showError(dialog, "En fazla 20 GB boyutunda bir MP4, MOV, MKV veya WebM seç.");
        }
        updateVideo();
    });
    select.addEventListener("change", () => {
        feedback.textContent = "";
        showError(dialog);
        render();
    });
    find("#cancel-part").addEventListener("click", cancelEdit);
    find("#back-to-seasons").addEventListener("click", cancelEdit);
    dialog.addEventListener("cancel", (event) => {
        if (form.hidden) return;
        event.preventDefault();
        cancelEdit();
    });
    return { open, close };
}

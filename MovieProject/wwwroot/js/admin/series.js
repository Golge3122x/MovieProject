import { posterAddress } from "../catalog/poster.js";
import { askRemove } from "../core/confirmation.js";
import { episodeKey } from "../core/media.js";
import { session } from "../core/session.js";
import { find, onSubmit, showError } from "../core/ui.js";
import { episodeDetails, seasonTitle } from "../core/episode-format.js";
import * as seriesService from "../services/series.js";
import { maxImageBytes, validVideo } from "./uploads.js";

export function createAdminSeries(videos) {
    const manager = find("#series-manager");
    const editor = find("#part-editor");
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
    const current = () => seasons.find((s) => s.seasonID === Number(select.value));

    function action(label, run, style = "secondary") {
        const button = document.createElement("button");
        button.className = style;
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", async () => {
            showError(manager);
            button.disabled = true;
            try {
                await run();
            } catch (error) {
                showError(manager, error.message);
            } finally {
                button.disabled = false;
            }
        });
        return button;
    }

    function remove(isEpisode, item) {
        const season = current();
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
                        await seriesService.publish(episode.episodeID, !episode.isPublished);
                        videos.forget(episodeKey(episode.episodeID));
                        videos.refreshTransfers();
                        await refresh(episode.seasonID);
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
        select.disabled = !season;
        message.hidden = !!season;
        message.textContent = season ? "" : "İlk sezonu ekleyerek bölümleri oluşturmaya başlayın.";
        if (!season) return;
        const count = season.episodes.length;
        find("#managed-count").textContent = count + " bölüm";
        rows.replaceChildren(...season.episodes.map(row));
        if (!count) rows.textContent = "Henüz bölüm eklenmedi.";
    }

    async function refresh(selectedID) {
        if (!manager.open || !session?.admin) return;
        const id = ++request;
        const target = movie.movieID;
        showError(manager);
        try {
            const result = await seriesService.manage(target);
            if (id !== request || !manager.open) return;
            seasons = result;
            selectedID ??= Number(select.value);
            select.replaceChildren(...seasons.map((s) => new Option(seasonTitle(s), s.seasonID)));
            if (seasons.some((s) => s.seasonID === selectedID)) select.value = String(selectedID);
            if (editor.open && kind === "Episode" && part) {
                part = current()?.episodes.find((e) => e.episodeID === part.episodeID) ?? part;
                updateVideo();
            }
            render();
        } catch (error) {
            if (id === request) {
                message.hidden = true;
                showError(manager, error.message);
            }
        }
    }

    function open(item) {
        movie = item;
        seasons = [];
        select.replaceChildren();
        find("#series-name").textContent = item.movieName;
        find("#season-content").hidden = true;
        select.disabled = true;
        message.hidden = false;
        message.textContent = "Sezonlar yükleniyor…";
        manager.showModal();
        refresh();
    }

    function updatePhoto() {
        if (preview) URL.revokeObjectURL(preview);
        const selected = photo.files[0];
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
        const active = videos.busy(job?.value);
        find("#part-pick-video").hidden = active;
        find("#part-pick-video").textContent =
            part?.videoPath || file.files[0] ? "Videoyu değiştir" : "Video seç";
        if (removeVideo) removeVideo.hidden = active || !!file.files[0] || !part?.videoPath;
        if (clearVideo) clearVideo.hidden = active || !file.files[0];
        find("#part-video-note").textContent = active
            ? job.info.textContent
            : file.files[0]?.name ||
              (part?.videoPath
                  ? "Yeni video seçmezsen mevcut kayıt korunur."
                  : "Hazır olunca bölüm listesinden yayımlayabilirsin.");
    }

    function edit(type, value) {
        kind = type;
        part = value;
        form.reset();
        showError(editor);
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
        editor.showModal();
        fields.title.focus();
    }

    onSubmit(form, async () => {
        const episode = kind === "Episode";
        const season = current();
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
        if (photo.files[0]?.size > maxImageBytes) throw new Error("Fotoğraf en fazla 5 MB olabilir.");
        const saved = await seriesService.savePart(kind, data, photo.files[0]);
        if (episode && video)
            videos.start(
                episodeKey(saved.result),
                movie.movieName + " · S" + season.seasonNumber + " B" + number + " · " + title,
                video,
                movie.movieID
            );
        else if (part) videos.refreshTransfers();
        editor.close();
        await refresh(episode ? season.seasonID : saved.result);
    });

    videos.changes.addEventListener("update", ({ detail }) => {
        if (!manager.open) return;
        if (detail.value.stage === "ready") {
            if (seasons.some((s) => s.episodes.some((e) => episodeKey(e.episodeID) === detail.id)))
                refresh();
            return;
        }
        const episode = current()?.episodes.find((e) => episodeKey(e.episodeID) === detail.id);
        if (!episode) return;
        if (editor.open && part === episode) updateVideo();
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
    clearVideo?.addEventListener("click", () => {
        file.value = "";
        updateVideo();
    });
    removeVideo?.addEventListener("click", () => {
        if (kind !== "Episode" || !part?.videoPath) return;
        const episode = part;
        videos.askDelete(
            episodeKey(episode.episodeID),
            episode.episodeName,
            episode.videoPath,
            async () => {
                Object.assign(episode, { videoPath: null, isPublished: false, durationSeconds: null });
                updateVideo();
                render();
                await refresh();
            }
        );
    });
    photo.addEventListener("change", updatePhoto);
    file.addEventListener("change", updateVideo);
    select.addEventListener("change", render);
    editor.addEventListener("close", () => {
        if (preview) URL.revokeObjectURL(preview);
        preview = null;
        form.reset();
    });
    return {
        open,
        close() {
            if (editor.open) editor.close();
            if (manager.open) manager.close();
        }
    };
}

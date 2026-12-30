import { catalog } from "../catalog/movies.js";
import { askRemove } from "../core/confirmation.js";
import { episodeKey, episodeIdFromKey } from "../core/media.js";
import { session } from "../core/session.js";
import { find, icon, notify, showError } from "../core/ui.js";
import * as seriesService from "../services/series.js";
import * as videosService from "../services/videos.js";
import { validVideo } from "./uploads.js";

export function createAdminVideo() {
    const transfers = find("#video-transfers");
    const input = find("#video-file");
    const field = find("#video-field");
    const note = find("#video-note");
    const hint = find("#video-hint");
    const pick = find("#pick-video");
    const publishVideo = find("#publish-video");
    const clear = find("#clear-video");
    const remove = find("#delete-video");
    const stop = find("#cancel-video");
    const formats = note.textContent;
    const jobs = new Map();
    const changes = new EventTarget();
    let editing;
    let filmName;
    let state;
    let visible = false;
    let refreshTimer;
    let revision = 0;

    function busy(value) {
        return ["uploading", "queued", "processing", "cancelling", "publishing"].includes(value?.stage);
    }

    function canCancel(job) {
        return (
            (!!job?.controller && job.value.percent < 100) ||
            (!!job?.value?.jobID && ["uploading", "queued", "processing"].includes(job.value.stage))
        );
    }

    function cancelText(job) {
        return job.value.stage === "uploading" ? "Yüklemeyi iptal et" : "Hazırlığı iptal et";
    }

    function describe(value) {
        switch (value?.stage) {
            case "uploading":
                return value.percent === 100
                    ? "Sunucuya kaydediliyor"
                    : "Yükleniyor · Sekmeyi açık tutun";
            case "queued":
                return "Yüklendi · Sırada";
            case "processing":
                return value.heights?.length
                    ? value.heights.map((h) => h + "p").join(" · ") + " hazırlanıyor"
                    : "Video inceleniyor";
            case "cancelling":
                return "Hazırlık durduruluyor…";
            case "cancelled":
                return value.message || "Hazırlık iptal edildi.";
            case "publishing":
                return "Video kaydediliyor…";
            case "ready":
                return value.isPublished ? "Film yayında" : "Film videosu hazır";
            case "error":
                return value.message;
            default:
                return formats;
        }
    }

    function videoHint(file, job, pending) {
        if (file) return "Kaydettiğinizde yükleme başlar. Aktarım bitene kadar sekmeyi açık tutun.";
        if (canCancel(job)) return "İptal ederseniz film kaydı ve varsa yayındaki video korunur.";
        if (busy(state)) return "Hazırlık durumunu İçerikler bölümünden takip edebilirsiniz.";
        if (pending && !state.publishedVideoPath)
            return "İzleyicilerin videoyu görebilmesi için Yayımla’ya basın.";
        if (state?.videoPath) return "Yeni sürümü yayımlayana kadar mevcut video yayında kalır.";
        return "Kaliteler otomatik hazırlanır. Video hazır olduğunda yayımlayabilirsiniz.";
    }

    function render() {
        const file = input.files[0];
        clear.hidden = !file;
        pick.hidden = busy(state);
        const job = jobs.get(editing);
        const pending = state?.isPublished === false && !!state.videoPath && !busy(state);
        pick.disabled = remove.disabled = !!job?.publishing;
        if (publishVideo) {
            publishVideo.hidden = !!file || !pending;
            publishVideo.disabled = !!job?.publishing;
            publishVideo.textContent = job?.publishing ? "Yayımlanıyor…" : "Yayımla";
        }
        stop.hidden = !canCancel(job);
        if (!stop.hidden) stop.textContent = cancelText(job);
        remove.hidden = !!file || busy(state) || !state?.videoPath;
        const removeLabel = remove.querySelector("span");
        if (removeLabel) removeLabel.textContent = pending ? "Taslağı sil" : "Videoyu sil";
        pick.textContent = file || state?.videoPath ? "Videoyu değiştir" : "Video seç";
        if (file) {
            const size = (file.size / 1024 ** 2).toLocaleString("tr-TR", { maximumFractionDigits: 1 });
            note.textContent = file.name + " · " + size + " MB";
        } else {
            const progress = state?.stage === "processing" ? " · %" + state.percent : "";
            note.textContent = describe(state) + progress;
        }
        hint.textContent = videoHint(file, job, pending);
        field.dataset.state = file ? "selected" : state?.stage || "";
    }

    function forget(id) {
        const job = jobs.get(id);
        if (!job) return;
        jobs.delete(id);
        job.controller?.abort();
        clearTimeout(job.timer);
        job.row.remove();
    }

    function askDelete(id, name, path, afterDelete, pending = false) {
        const episode = episodeIdFromKey(id) !== null;
        let title = "Film videosunu sil";
        let details = "Film kaydı, kapağı ve yorumları korunacak.";
        let successMessage = "Film videosu silindi.";

        if (episode) {
            title = "Bölüm videosunu sil";
            details = "Bölüm taslağa dönecek. Bilgileri ve kapağı korunacak.";
            successMessage = "Video silindi. Bölüm taslağa alındı.";
        } else if (pending) {
            title = "Taslağı sil";
            details = "Film kaydı ve varsa yayındaki sürüm korunacak.";
            successMessage = "Taslak silindi.";
        }

        const question =
            "“" +
            name +
            "” videosu ve tüm kaliteleri hemen silinecek. " +
            details +
            " Bu işlem geri alınamaz.";
        askRemove(
            title,
            question,
            async () => {
                await videosService.deleteVideo(id, path, pending);
                forget(id);
                await afterDelete();
                notify(successMessage);
            },
            pending ? "Taslağı sil" : "Videoyu sil"
        );
    }

    function canPublish(job) {
        return job.value.stage === "ready" && job.value.isPublished === false && !!job.value.videoPath;
    }

    // Kapatılan kart sadece aynı yönetici ve aynı video sürümü için gizlenir.
    function dismissalKey(id) {
        return "movie.dismissed." + session.id + "." + id;
    }

    function restoreRows(items, episodes, previous) {
        for (const [number, value] of Object.entries(items)) {
            const id = episodes ? episodeKey(number) : Number(number);
            const job = jobs.get(id);
            if (job?.value !== previous.get(id) || job?.publishing || busy(job?.value)) continue;
            if (value.stage === "ready") {
                if (sessionStorage.getItem(dismissalKey(id)) === value.videoPath) continue;
                if (job && canPublish(job) && job.value.videoPath === value.videoPath) {
                    job.title.textContent = value.name;
                    continue;
                }
            }
            const name = value.name || catalog.movies.find((movie) => movie.movieID === id)?.movieName;
            update(
                track(id, name || (episodes ? "Bölüm videosu" : "Film videosu"), value.movieID),
                value
            );
        }
        for (const job of jobs.values()) {
            if (
                !!job.episodeID === episodes &&
                canPublish(job) &&
                !job.publishing &&
                previous.get(job.id) === job.value &&
                !items[job.episodeID ?? job.id]
            )
                forget(job.id);
        }
    }

    async function refreshTransfers() {
        clearTimeout(refreshTimer);
        if (!visible || !session?.admin || document.hidden) return;
        const request = ++revision;
        const previous = new Map(Array.from(jobs, ([id, job]) => [id, job.value]));
        // Bir listenin bağlantı hatası diğerini engellemesin.
        const results = await Promise.allSettled(
            [false, true].map(async (episodes) => {
                const items = await videosService.active(episodes);
                if (request === revision && session?.admin) restoreRows(items, episodes, previous);
            })
        );
        if (request !== revision) return;
        const failed = results.some((result) => result.status === "rejected");
        refreshTimer = setTimeout(refreshTransfers, failed ? 4000 : 30000);
    }

    function restore() {
        if (visible) return;
        visible = true;
        refreshTransfers();
    }

    function leave() {
        visible = false;
        revision++;
        clearTimeout(refreshTimer);
        if (!session?.admin) for (const id of jobs.keys()) forget(id);
    }

    document.addEventListener("visibilitychange", refreshTransfers);
    window.addEventListener("online", refreshTransfers);

    async function cancel(job) {
        if (!canCancel(job) || !session?.admin) return;
        if (job.controller) {
            job.controller.abort();
            return;
        }
        const previous = job.value;
        clearTimeout(job.timer);
        update(job, { stage: "cancelling", jobID: previous.jobID }, false);
        try {
            const result = await videosService.cancel(job.id, previous.jobID);
            update(job, result);
        } catch (error) {
            notify(error.message);
            await poll(job);
        }
    }

    async function publish(job) {
        if (job.publishing || !canPublish(job) || !session?.admin) return;
        job.publishing = true;
        job.publish.disabled = job.action.disabled = true;
        job.publish.textContent = "Yayımlanıyor…";
        if (editing === job.id) render();
        try {
            const current = await videosService.status(job.id);
            if (jobs.get(job.id) !== job) return;
            // İptal edilen bir değiştirme işleminin ardından önceki video hâlâ hazır olabilir.
            if (busy(current) || current.videoPath !== job.value.videoPath) {
                update(job, current);
                notify("Video değişti. Güncel durumu kontrol edin.");
                return;
            }
            if (!current.isPublished) {
                if (job.episodeID) await seriesService.publish(job.episodeID, true);
                else await videosService.publish(job.id, current.videoPath);
            }
            update(job, { ...job.value, isPublished: true, publishedVideoPath: current.videoPath });
        } catch (error) {
            if (jobs.get(job.id) !== job) return;
            job.info.textContent = error.message;
            if (editing === job.id) showError(input.closest("dialog"), error.message);
            job.row.dataset.state = "error";
            if (error.status === 404) refreshTransfers();
        } finally {
            job.publishing = false;
            job.publish.disabled = job.action.disabled = false;
            job.publish.textContent = "Yayımla";
            if (editing === job.id) render();
        }
    }

    function track(id, name, movieID) {
        forget(id);
        const row = document.createElement("div");
        row.className = "video-job";
        const text = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = name;
        const info = document.createElement("span");
        const bar = document.createElement("progress");
        bar.max = 100;
        bar.textContent = "Video hazırlığı";
        const action = document.createElement("button");
        action.type = "button";
        action.className = "secondary";
        const publishButton = document.createElement("button");
        publishButton.type = "button";
        publishButton.className = "primary";
        publishButton.textContent = "Yayımla";
        publishButton.hidden = true;
        info.setAttribute("role", "status");
        text.append(title, info, bar);
        row.append(icon("film"), text, publishButton, action);
        transfers.prepend(row);
        const episodeID = episodeIdFromKey(id);
        const job = { id, movieID, episodeID, row, title, action, publish: publishButton, info, bar };
        publishButton.addEventListener("click", () => publish(job));
        action.addEventListener("click", () => {
            if (canCancel(job)) cancel(job);
            else {
                if (canPublish(job)) sessionStorage.setItem(dismissalKey(id), job.value.videoPath);
                forget(id);
            }
        });
        jobs.set(id, job);
        return job;
    }

    function update(job, value, schedule = true) {
        if (jobs.get(job.id) !== job) return;
        if (value.stage === "empty") return forget(job.id);
        clearTimeout(job.timer);
        job.value = value;
        const active = busy(value);
        const percent =
            value.stage === "processing" || value.stage === "uploading" ? value.percent : null;
        job.row.dataset.state = value.stage;
        job.bar.hidden = !active;
        if (percent == null) job.bar.removeAttribute("value");
        else job.bar.value = percent;
        job.action.hidden = active && !canCancel(job);
        job.action.textContent = canCancel(job) ? cancelText(job) : "Kapat";
        job.publish.hidden = !canPublish(job);
        const episode = !!job.episodeID;
        let message = describe(value);
        if (episode && value.stage === "ready")
            message = value.isPublished ? "Bölüm yayında" : "Bölüm videosu hazır";
        if (episode && value.stage === "publishing") message = "Bölüm videosu kaydediliyor…";
        job.info.textContent = message + (percent == null ? "" : " · %" + percent);
        if (episode) changes.dispatchEvent(new CustomEvent("update", { detail: { id: job.id, value } }));
        if (editing === job.id) {
            state = value;
            render();
            if (
                !active &&
                value.videoPath === undefined &&
                (value.stage === "cancelled" || value.stage === "error")
            )
                open({ movieID: editing, movieName: filmName });
        }
        if (schedule && active && !job.controller)
            job.timer = setTimeout(() => poll(job), value.stage === "cancelling" ? 350 : 2000);
        if (value.stage === "ready" && !canPublish(job))
            job.timer = setTimeout(() => forget(job.id), 15000);
    }

    async function poll(job) {
        if (!session?.admin) return forget(job.id);
        const previous = job.value;
        try {
            const value = await videosService.status(job.id);
            if (job.value === previous) update(job, value);
        } catch (error) {
            if (jobs.get(job.id) !== job || job.value !== previous) return;
            if (error.status === 404 || !session?.admin) return forget(job.id);
            job.info.textContent = "Durum alınamadı. Yeniden bağlanılıyor…";
            job.timer = setTimeout(() => poll(job), 4000);
        }
    }

    async function start(id, name, file, movieID) {
        const job = track(id, name, movieID);
        job.controller = new AbortController();
        const progress = (percent) => update(job, { stage: "uploading", percent });
        progress(0);
        let result;
        try {
            result = await videosService.uploadVideo(id, file, progress, job.controller.signal);
        } catch (error) {
            result = {
                stage: job.controller.signal.aborted ? "cancelled" : "error",
                message: "Kayıt tamamlandı. " + error.message
            };
            if (error.name === "NetworkError" && session?.admin) {
                // Başka bir sekmeden iptal edilince sunucu açık dosya bağlantısını kapatır.
                const status = await videosService.status(id).catch(() => null);
                if (status?.stage === "cancelled" || busy(status)) result = status;
            }
        }
        job.controller = null;
        update(job, result);
    }

    async function open(movie) {
        const id = (editing = movie?.movieID);
        filmName = movie?.movieName;
        state = jobs.get(id)?.value;
        render();
        if (!id || busy(state)) return;
        try {
            const value = await videosService.status(id);
            if (editing !== id || busy(jobs.get(id)?.value)) return;
            if (busy(value)) {
                input.value = "";
                update(track(id, movie.movieName), value);
            }
            state = value;
        } catch {
            if (editing !== id) return;
            state = { stage: "error", message: "Video durumu alınamadı." };
        }
        render();
    }

    function close() {
        editing = null;
        input.value = "";
    }

    pick.addEventListener("click", () => input.click());
    publishVideo?.addEventListener("click", () => {
        if (!editing || publishVideo.hidden || publishVideo.disabled) return;
        showError(input.closest("dialog"));
        const job = jobs.get(editing) ?? track(editing, filmName);
        if (busy(job.value)) return;
        update(job, { ...state, stage: "ready" });
        publish(job);
    });
    remove?.addEventListener("click", () => {
        const id = editing;
        if (!id || !state?.videoPath || busy(state)) return;
        askDelete(
            id,
            filmName,
            state.videoPath,
            () => {
                if (editing === id) return open({ movieID: id, movieName: filmName });
            },
            state.isPublished === false
        );
    });
    stop.addEventListener("click", () => cancel(jobs.get(editing)));
    clear.addEventListener("click", () => {
        input.value = "";
        render();
    });
    input.addEventListener("change", () => {
        const file = input.files[0];
        const dialog = input.closest("dialog");
        showError(dialog);
        if (file && !validVideo(file)) {
            input.value = "";
            showError(dialog, "Geçerli bir video seçin. " + formats);
        }
        render();
    });
    window.addEventListener("beforeunload", (event) => {
        if ([...jobs.values()].some((job) => job.controller)) {
            event.preventDefault();
            event.returnValue = true;
        }
    });
    function forgetMovie(movieID) {
        forget(movieID);
        for (const job of jobs.values()) if (job.movieID === movieID) forget(job.id);
    }

    return {
        open,
        close,
        start,
        forget,
        forgetMovie,
        restore,
        askDelete,
        leave,
        refreshTransfers,
        changes,
        job: (id) => jobs.get(id),
        busy,
        canCancel,
        cancel,
        selected: () => (busy(state) ? null : input.files[0])
    };
}

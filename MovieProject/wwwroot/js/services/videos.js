import { authenticatedRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";
import { episodeIdFromKey, mediaUrl } from "../core/media.js";

function videoUrl(key) {
    const episodeID = episodeIdFromKey(key);
    if (episodeID !== null) return baseUrl + "videos/episode/" + episodeID;
    return baseUrl + "videos/movie/" + key;
}

export function status(id) {
    return $.ajax({
        ...authenticatedRequest,
        url: videoUrl(id),
        method: "GET"
    }).then(readData, requestFailed);
}

export function active(episodes = false) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "videos/active",
        method: "GET",
        data: { episodes }
    }).then(readData, requestFailed);
}

export function publish(id, path) {
    return $.ajax({
        ...authenticatedRequest,
        url: videoUrl(id) + "/publish",
        method: "PUT",
        contentType: "application/json",
        data: JSON.stringify(path)
    }).then(readData, requestFailed);
}

export function cancel(id, jobID) {
    return $.ajax({
        ...authenticatedRequest,
        url: videoUrl(id) + "/cancel/" + jobID,
        method: "POST"
    }).then(readData, requestFailed);
}

export function deleteVideo(id, path, pending = false) {
    return $.ajax({
        ...authenticatedRequest,
        url: videoUrl(id) + "?pending=" + pending,
        method: "DELETE",
        contentType: "application/json",
        data: JSON.stringify(path)
    }).then(readData, requestFailed);
}

export function uploadVideo(id, file, progress, signal) {
    if (signal.aborted) return Promise.reject(new Error("Yükleme iptal edildi."));
    const episodeID = episodeIdFromKey(id);
    const query = new URLSearchParams(episodeID === null ? { movieID: id } : { episodeID });
    // Büyük videolar doğrudan MovieAPI'ye gider. Yükleme süresi sınırsızdır.
    const request = $.ajax({
        ...authenticatedRequest,
        url: mediaUrl("Video/Upload?" + query),
        method: "PUT",
        contentType: "application/octet-stream",
        processData: false,
        timeout: 0,
        data: file,
        xhr() {
            const xhr = new XMLHttpRequest();
            xhr.upload.onprogress = (event) => {
                if (event.loaded < file.size) progress(Math.floor((100 * event.loaded) / file.size));
            };
            xhr.upload.onload = () => progress(100);
            return xhr;
        }
    });

    function cancelUpload() {
        request.abort();
    }
    signal.addEventListener("abort", cancelUpload, { once: true });
    request.always(() => signal.removeEventListener("abort", cancelUpload));
    return request.then(readData, requestFailed);
}

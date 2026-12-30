import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function seasons(movieID) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "series/" + movieID,
        method: "GET"
    }).then(readData, requestFailed);
}

export function manage(movieID) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "series/" + movieID + "/manage",
        method: "GET"
    }).then(readData, requestFailed);
}

export function savePart(kind, data, photo) {
    const form = new FormData();
    form.append("data", JSON.stringify(data));
    if (photo) form.append("photo", photo);

    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "series/" + kind.toLowerCase(),
        method: "POST",
        contentType: false,
        processData: false,
        timeout: 60000,
        data: form
    }).then(readData, requestFailed);
}

export function publish(episodeID, published) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "series/episode/" + episodeID + "/publish",
        method: "PUT",
        contentType: "application/json",
        data: JSON.stringify(published)
    }).then(readData, requestFailed);
}

export function deletePart(kind, id) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "series/" + kind.toLowerCase() + "/" + id,
        method: "DELETE"
    }).then(readData, requestFailed);
}

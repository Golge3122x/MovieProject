import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function list() {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "actors",
        method: "GET"
    }).then(readData, requestFailed);
}

export function detail(id) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "actors/" + id,
        method: "GET"
    }).then(readData, requestFailed);
}

export function cast(movieID) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + (movieID == null ? "actors/cast" : "actors/cast/" + movieID),
        method: "GET"
    }).then(readData, requestFailed);
}

export function save(actor, photo) {
    let data;
    if (photo) {
        data = new FormData();
        for (const [key, value] of Object.entries(actor)) {
            if (value != null) data.append(key, value);
        }
        data.append("photo", photo);
    } else {
        data = JSON.stringify(actor);
    }
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "actors",
        method: "POST",
        contentType: photo ? false : "application/json",
        processData: false,
        timeout: 60000,
        data
    }).then(readData, requestFailed);
}

export function deleteActor(id) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "actors/" + id,
        method: "DELETE"
    }).then(readData, requestFailed);
}

import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function list() {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "movies",
        method: "GET"
    }).then(readData, requestFailed);
}

export function activity() {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "movies/activity",
        method: "GET"
    }).then(readData, requestFailed);
}

export function detail(id) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "movies/" + id,
        method: "GET"
    }).then(readData, requestFailed);
}

export function save(movie, poster) {
    const json = JSON.stringify(movie);
    let data = json;
    if (poster) {
        data = new FormData();
        data.append("movie", json);
        data.append("poster", poster);
    }
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "movies",
        method: "POST",
        contentType: poster ? false : "application/json",
        processData: false,
        timeout: 60000,
        data
    }).then(readData, requestFailed);
}

export function deleteMovie(id) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "movies/" + id,
        method: "DELETE"
    }).then(readData, requestFailed);
}

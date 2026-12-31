import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function list() {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "directors",
        method: "GET"
    }).then(readData, requestFailed);
}

export function detail(directorID) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "directors/" + directorID,
        method: "GET"
    }).then(readData, requestFailed);
}

export function forMovie(movieID) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + (movieID == null ? "directors/movies" : "directors/movies/" + movieID),
        method: "GET"
    }).then(readData, requestFailed);
}

export function save(director, photo) {
    let data;

    if (photo) {
        data = new FormData();

        for (const [key, value] of Object.entries(director)) {
            if (value != null) data.append(key, value);
        }

        data.append("photo", photo);
    } else {
        data = JSON.stringify(director);
    }

    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "directors",
        method: "POST",
        data,
        contentType: photo ? false : "application/json",
        processData: false,
        timeout: 60000
    }).then(readData, requestFailed);
}

export function deleteDirector(directorID) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "directors/" + directorID,
        method: "DELETE"
    }).then(readData, requestFailed);
}

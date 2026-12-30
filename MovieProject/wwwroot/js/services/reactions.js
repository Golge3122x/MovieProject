import { authenticatedRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function current(movieID) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "reactions/" + movieID,
        method: "GET"
    }).then(readData, requestFailed);
}

export function save(movieID, isLike) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "reactions",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ movieID, isLike })
    }).then(readData, requestFailed);
}

export function clear(movieID) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "reactions/" + movieID,
        method: "DELETE"
    }).then(readData, requestFailed);
}

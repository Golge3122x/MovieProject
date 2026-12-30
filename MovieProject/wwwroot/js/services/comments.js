import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function list(movieID) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "comments/movie/" + movieID,
        method: "GET"
    }).then(readData, requestFailed);
}

export function save(comment) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "comments",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify(comment)
    }).then(readData, requestFailed);
}

export function deleteComment(id) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "comments/" + id,
        method: "DELETE"
    }).then(readData, requestFailed);
}

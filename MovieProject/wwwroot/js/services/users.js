import { authenticatedRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function list() {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "users",
        method: "GET"
    }).then(readData, requestFailed);
}

export function detail(id) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "users/" + id,
        method: "GET"
    }).then(readData, requestFailed);
}

export function likedMovies() {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "users/liked-movies",
        method: "GET",
        cache: false
    }).then(readData, requestFailed);
}

export function update(userID, { firstName, lastName, userName, email, roleID }) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "users",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ userID, firstName, lastName, userName, email, roleID })
    }).then(readData, requestFailed);
}

export function deleteUser(id) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "users/" + id,
        method: "DELETE"
    }).then(readData, requestFailed);
}

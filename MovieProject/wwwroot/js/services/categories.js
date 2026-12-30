import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function list() {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "categories",
        method: "GET"
    }).then(readData, requestFailed);
}

export function detail(id) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "categories/" + id,
        method: "GET"
    }).then(readData, requestFailed);
}

export function movieLinks() {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "categories/movies",
        method: "GET"
    }).then(readData, requestFailed);
}

export function save(categoryID, categoryName) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "categories",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ categoryID, categoryName })
    }).then(readData, requestFailed);
}

export function deleteCategory(id) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "categories/" + id,
        method: "DELETE"
    }).then(readData, requestFailed);
}

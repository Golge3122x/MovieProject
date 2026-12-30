import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";

export function list() {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "showcase",
        method: "GET"
    }).then(readData, requestFailed);
}

export function save(movieIds, previousIds) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "showcase",
        method: "PUT",
        contentType: "application/json",
        data: JSON.stringify({ movieIds, previousIds })
    }).then(readData, requestFailed);
}

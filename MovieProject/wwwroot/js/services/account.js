import { authenticatedRequest, publicRequest, baseUrl, readData, requestFailed } from "../core/ajax.js";
import { session } from "../core/session.js";

export function login(userName, password) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "account/login",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ userName, password })
    }).then(readData, requestFailed);
}

export function register(fields) {
    return $.ajax({
        ...publicRequest,
        url: baseUrl + "account/register",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ ...fields, userID: -1 })
    }).then(readData, requestFailed);
}

export function logout(logoutAllDevices) {
    return $.ajax({
        ...authenticatedRequest,
        url: baseUrl + "account/logout",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ refreshToken: session?.refreshToken, logoutAllDevices })
    }).then(readData, requestFailed);
}

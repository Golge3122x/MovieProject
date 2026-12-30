const sessionKey = "movie.session";

export let session = restoreSession();

function readSession(tokens) {
    const payload = tokens.accessToken.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    const claims = JSON.parse(
        new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)))
    );
    if (!tokens.refreshToken || !claims.UserID || !(claims.exp * 1000 > Date.now()))
        throw new Error("Oturum geçersiz. Lütfen yeniden giriş yapın.");
    return {
        ...tokens,
        id: Number(claims.UserID),
        username: tokens.displayName || claims.UserName,
        admin: String(claims.RoleID).toLowerCase() === "true",
        expires: claims.exp * 1000
    };
}

function restoreSession() {
    const tokens = sessionStorage.getItem(sessionKey);
    if (!tokens) return null;
    try {
        return readSession(JSON.parse(tokens));
    } catch {
        sessionStorage.removeItem(sessionKey);
        return null;
    }
}

export function startSession(tokens) {
    session = readSession(tokens);
    sessionStorage.setItem(sessionKey, JSON.stringify(tokens));
}

export function endSession() {
    sessionStorage.removeItem(sessionKey);
    session = null;
}

export function renameSession(userName) {
    session.username = userName;
    sessionStorage.setItem(
        sessionKey,
        JSON.stringify({
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
            displayName: userName
        })
    );
}

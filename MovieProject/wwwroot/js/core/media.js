const base = document.body.dataset.media.replace(/\/+$/, "") + "/";
const episodePrefix = "episode:";

// Film 12 ile bölüm 12 aynı yükleme listesinde iki farklı kayıttır.
export function episodeKey(episodeID) {
    return episodePrefix + episodeID;
}

export function episodeIdFromKey(key) {
    if (typeof key !== "string" || !key.startsWith(episodePrefix)) return null;
    return Number(key.slice(episodePrefix.length));
}

export function mediaUrl(path) {
    if (!path?.trim() || path.includes("\\") || path.trim().startsWith("//")) return "";
    try {
        const url = new URL(path.trim().replace(/^\/+/, ""), base);
        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
            ? url.href
            : "";
    } catch {
        return "";
    }
}

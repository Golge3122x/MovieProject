import { mediaUrl } from "../core/media.js";
import { icon } from "../core/ui.js";

export function movieScore(movie) {
    return Number(movie.movieIMDBPoint).toFixed(1);
}

export function posterAddress(path) {
    const value = path?.trim().replace(/^~\//, "/");
    if (!value || value.includes("\\") || value.startsWith("//")) return "";
    if (/^\/Movie\/Poster\/[a-f0-9]{32}$/i.test(value)) return mediaUrl(value);
    if (
        !/^https?:\/\//i.test(value) &&
        !value.startsWith("/") &&
        !/\.(avif|jpe?g|png|webp|gif|svg)([?#]|$)/i.test(value)
    )
        return "";
    try {
        const url = new URL(value, document.baseURI);
        if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password)
            return url.href;
    } catch {
        /* Geçersiz adreslerde film adıyla oluşturulan kapağı kullan. */
    }
    return "";
}

export function setPoster(container, movie, lazy = false, onError, previewUrl) {
    container.querySelector("img")?.remove();
    let cover = container.querySelector(".cover-art");
    if (!cover) {
        cover = document.createElement("span");
        cover.className = "cover-art";
        cover.setAttribute("aria-hidden", "true");
        cover.append(icon("reel"), document.createElement("strong"));
        container.prepend(cover);
    }
    const title = movie.movieName?.trim() || "Film adı";
    const palette = Array.from(title).reduce((value, letter) => value + letter.codePointAt(0), 0);
    cover.dataset.palette = palette % 4;
    cover.lastElementChild.textContent = title;
    const address = previewUrl || posterAddress(movie.photoPath);
    if (!address) return;
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    if (lazy) image.loading = "lazy";
    image.onerror = () => {
        if (!image.isConnected) return;
        image.remove();
        onError?.();
    };
    cover.after(image);
    image.src = address;
}

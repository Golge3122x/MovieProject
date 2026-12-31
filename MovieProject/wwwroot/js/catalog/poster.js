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
    cover.lastElementChild.textContent = movie.movieName?.trim() || "Afiş yok";
    const address = previewUrl || posterAddress(movie.photoPath);
    cover.hidden = !!address;
    container.classList.toggle("poster-loading", !!address);
    if (!address) return;
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    if (lazy) image.loading = "lazy";
    image.onload = () => {
        if (container.contains(image)) container.classList.remove("poster-loading");
    };
    image.onerror = () => {
        if (!container.contains(image)) return;
        container.classList.remove("poster-loading");
        cover.hidden = false;
        image.remove();
        onError?.();
    };
    cover.after(image);
    image.src = address;
}

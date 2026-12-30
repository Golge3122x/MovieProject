import { icon } from "../core/ui.js";
import { posterAddress } from "./poster.js";

// Kart, seçim penceresi ve oyuncu profilinde aynı fotoğraf davranışını kullan.
export function setPortrait(element, actor, localUrl) {
    const parts = actor.fullName.trim().split(/\s+/);
    const initials = (parts[0][0] || "") + (parts.length > 1 ? parts.at(-1)[0] : "");
    element.dataset.tone = ((initials.charCodeAt(0) || 0) + (initials.charCodeAt(1) || 0)) % 4;
    element.setAttribute("aria-hidden", "true");
    element.replaceChildren(initials ? initials.toLocaleUpperCase("tr") : icon("person"));
    const address = localUrl || posterAddress(actor.photoPath);
    if (!address) return;
    const image = new Image();
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.onerror = () => image.remove();
    image.src = address;
    element.append(image);
}

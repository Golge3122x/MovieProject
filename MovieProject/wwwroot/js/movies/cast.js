import { actorProfile } from "../catalog/actors.js";
import { setPortrait } from "../catalog/portrait.js";
import { find, retry } from "../core/ui.js";
import * as actorsService from "../services/actors.js";

export function createFilmCast() {
    const section = find(".film-cast");
    const track = find("#cast-list");
    const controls = find(".cast-controls");
    let castRequest = 0;

    function syncControls() {
        const end = track.scrollWidth - track.clientWidth;
        controls.hidden = end <= 1;
        controls.firstElementChild.disabled = track.scrollLeft <= 1;
        controls.lastElementChild.disabled = track.scrollLeft >= end - 1;
    }

    function castButton(actor) {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-haspopup", "dialog");
        const photo = document.createElement("span");
        photo.className = "portrait";
        setPortrait(photo, actor);
        const name = document.createElement("strong");
        name.textContent = actor.fullName;
        button.append(photo, name);
        if (actor.characterName) {
            const role = document.createElement("span");
            role.textContent = actor.characterName;
            button.append(role);
        }
        button.addEventListener("click", () => actorProfile.openProfile(actor));
        return button;
    }

    async function show(movieID) {
        const request = ++castRequest;
        find("#actor-profile").close();
        section.hidden = true;
        if (!movieID) return;
        find("#cast-count").textContent = "";
        controls.hidden = true;
        try {
            const cast = await actorsService.cast(movieID);
            // Film değiştiyse önceki isteğin sonucu yeni kadronun üzerine yazılmamalı.
            if (request !== castRequest || !cast.length) return;
            track.replaceChildren(...cast.map(castButton));
            find("#cast-count").textContent = cast.length;
            section.hidden = false;
            track.scrollLeft = 0;
            syncControls();
        } catch {
            if (request !== castRequest) return;
            section.hidden = false;
            retry(track, "Oyuncular yüklenemedi.", () => show(movieID), "link");
        }
    }

    for (const button of controls.children) {
        button.addEventListener("click", () =>
            track.scrollBy({
                left: Number(button.dataset.step) * track.clientWidth * 0.85,
                behavior: cinemaMotion.matches ? "instant" : "smooth"
            })
        );
    }
    track.addEventListener("scroll", syncControls, { passive: true });
    new ResizeObserver(syncControls).observe(track);
    return { show };
}

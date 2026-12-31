import { personProfile } from "../catalog/people.js";
import { setPortrait } from "../catalog/portrait.js";
import { find, icon, retry } from "../core/ui.js";
import * as actorsService from "../services/actors.js";
import * as directorsService from "../services/directors.js";

function castButton(person) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    const photo = document.createElement("span");
    photo.className = "portrait";
    setPortrait(photo, person);
    const name = document.createElement("strong");
    name.textContent = person.fullName;
    button.append(photo, name);
    if (person.characterName) {
        const role = document.createElement("span");
        role.textContent = person.characterName;
        button.append(role);
    }
    button.addEventListener("click", () => personProfile.openProfile(person));
    return button;
}

function createPeopleRow(track, load, errorMessage) {
    const section = track.closest(".cast-group");
    const cast = section.closest(".film-cast");
    const count = section.querySelector("h3 span");
    function setVisible(visible) {
        section.hidden = !visible;
        cast.hidden = !cast.querySelector(".cast-group:not([hidden])");
    }
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "cast-toggle";
    toggle.setAttribute("aria-controls", track.id);
    let cards = [];
    let expanded = false;
    let revision = 0;

    function layout() {
        if (!cards.length || !track.clientWidth) return;
        // Son kutu yalnızca tek sıraya sığmayan kadrolarda düğmeye ayrılır.
        const columns = Number(getComputedStyle(track).getPropertyValue("--columns"));
        const overflow = cards.length > columns;
        if (!overflow) expanded = false;
        const limit = overflow && !expanded ? columns - 1 : cards.length;
        cards.forEach((card, i) => {
            card.hidden = i >= limit;
        });
        if (!overflow) {
            toggle.remove();
            return;
        }
        if (!toggle.isConnected) track.append(toggle);
        toggle.setAttribute("aria-expanded", String(expanded));
        const marker = document.createElement("b");
        if (expanded) marker.append(icon("up"));
        else marker.textContent = "+" + (cards.length - limit);
        toggle.replaceChildren(marker, expanded ? "Daha az göster" : "Tamamını göster");
    }

    toggle.addEventListener("click", () => {
        const firstHidden = cards.find((card) => card.hidden);
        expanded = !expanded;
        layout();
        if (expanded) firstHidden?.focus({ preventScroll: true });
        else toggle.scrollIntoView({ block: "nearest" });
    });
    new ResizeObserver(layout).observe(track);

    return async function show(movieID) {
        const request = ++revision;
        setVisible(false);
        count.textContent = "";
        expanded = false;
        cards = [];
        track.replaceChildren();
        if (!movieID) return;
        try {
            const people = await load(movieID);
            if (request !== revision || !people.length) return;
            cards = people.map(castButton);
            count.textContent = cards.length;
            track.replaceChildren(...cards);
            setVisible(true);
            layout();
        } catch {
            if (request !== revision) return;
            const message = document.createElement("div");
            message.className = "empty";
            retry(message, errorMessage, () => show(movieID), "link");
            track.replaceChildren(message);
            setVisible(true);
        }
    };
}

export function createFilmCast() {
    const actors = createPeopleRow(find("#cast-list"), actorsService.cast, "Oyuncular yüklenemedi.");
    const directors = createPeopleRow(
        find("#film-directors"),
        directorsService.forMovie,
        "Yönetmenler yüklenemedi."
    );
    return {
        show(movieID) {
            find("#actor-profile").close();
            actors(movieID);
            directors(movieID);
        }
    };
}

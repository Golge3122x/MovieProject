import { find, retry } from "../core/ui.js";
import * as actorsService from "../services/actors.js";
import { showFilteredMovies } from "./filters.js";
import { catalog, moviePreview } from "./movies.js";
import { setPortrait } from "./portrait.js";

function createActorProfile() {
    const profile = find("#actor-profile");
    const films = find("#actor-films");
    const bio = find(".actor-bio");
    const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" });
    let profileRequest = 0;
    let profileActor;

    function filmLink(movie, character) {
        const link = document.createElement("a");
        link.href = "#film/" + movie.movieID;
        link.append(moviePreview(movie));
        const detail = link.querySelector(".preview-info > span");
        if (character) detail.textContent = character;
        link.addEventListener("click", () => profile.close());
        return link;
    }

    function refreshFilms() {
        if (!profile.open || !profileActor) return;
        const { roles } = profileActor;
        const matches = catalog.movies.filter((movie) => roles.has(movie.movieID));
        const preview = matches.slice(0, 3).map((movie) => filmLink(movie, roles.get(movie.movieID)));
        films.querySelector("div").replaceChildren(...preview);
        find("#show-actor-films span").textContent = "(" + matches.length + ")";
        films.hidden = !matches.length;
    }

    find("#show-actor-films").addEventListener("click", () => {
        if (!profileActor) return;
        profile.close();
        showFilteredMovies({ actor: profileActor });
    });

    async function openProfile(actor) {
        const request = ++profileRequest;
        profileActor = null;
        find("#actor-profile-name").textContent = actor.fullName;
        setPortrait(profile.querySelector(".portrait"), actor);
        find("#actor-birth").textContent = "";
        bio.textContent = "Oyuncu bilgileri yükleniyor…";
        films.hidden = true;
        if (!profile.open) profile.showModal();
        profile.scrollTop = 0;
        try {
            const details = await actorsService.detail(actor.actorID);
            if (!profile.open || request !== profileRequest) return;
            if (details.birthDate) {
                const birthday = new Date(details.birthDate.slice(0, 10) + "T00:00:00");
                find("#actor-birth").textContent = "Doğum tarihi · " + date.format(birthday);
            }
            bio.textContent = details.biography?.trim() || "Bu oyuncu için henüz biyografi eklenmedi.";
            profileActor = {
                ...actor,
                roles: new Map(details.films.map((role) => [role.movieID, role.characterName]))
            };
            refreshFilms();
        } catch {
            if (request === profileRequest)
                retry(bio, "Profil yüklenemedi.", () => openProfile(actor), "link");
        }
    }

    return { openProfile, refreshFilms };
}

export const actorProfile = createActorProfile();

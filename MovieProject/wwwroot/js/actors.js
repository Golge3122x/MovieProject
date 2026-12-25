"use strict";

// Kart, seçim penceresi ve oyuncu profilinde aynı fotoğraf davranışını kullan.
function setPortrait(element, actor, localUrl) {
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

function actorRetry(target, message, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "link";
    button.textContent = "Tekrar dene";
    button.addEventListener("click", action);
    target.replaceChildren(message, button);
}

function createFilmCast() {
    const section = find(".film-cast");
    const track = find("#cast-list");
    const controls = find(".cast-controls");
    const profile = find("#actor-profile");
    const films = find("#actor-films");
    const bio = find(".actor-bio");
    const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" });
    let castRequest = 0;
    let profileRequest = 0;
    let profileActor;

    function syncControls() {
        const end = track.scrollWidth - track.clientWidth;
        controls.hidden = end <= 1;
        controls.firstElementChild.disabled = track.scrollLeft <= 1;
        controls.lastElementChild.disabled = track.scrollLeft >= end - 1;
    }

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
        const matches = catalog.movies.filter(movie => roles.has(movie.movieID));
        const preview = matches.slice(0, 3).map(movie => filmLink(movie, roles.get(movie.movieID)));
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
            const details = await movieApi.actor(actor.actorID);
            if (!profile.open || request !== profileRequest) return;
            if (details.birthDate) {
                const birthday = new Date(details.birthDate.slice(0, 10) + "T00:00:00");
                find("#actor-birth").textContent = "Doğum tarihi · " + date.format(birthday);
            }
            bio.textContent = details.biography?.trim() || "Bu oyuncu için henüz biyografi eklenmedi.";
            profileActor = {
                ...actor,
                roles: new Map(details.films.map(role => [role.movieID, role.characterName]))
            };
            refreshFilms();
        } catch {
            if (request === profileRequest) actorRetry(bio, "Profil yüklenemedi.", () => openProfile(actor));
        }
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
        button.addEventListener("click", () => openProfile(actor));
        return button;
    }

    async function show(movieID) {
        const request = ++castRequest;
        if (profile.open) profile.close();
        section.hidden = true;
        if (!movieID) return;
        find("#cast-count").textContent = "";
        controls.hidden = true;
        try {
            const cast = await movieApi.cast(movieID);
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
            actorRetry(track, "Oyuncular yüklenemedi.", () => show(movieID));
        }
    }

    for (const button of controls.children) {
        button.addEventListener("click", () => track.scrollBy({
            left: Number(button.dataset.step) * track.clientWidth * .85,
            behavior: cinemaMotion.matches ? "instant" : "smooth"
        }));
    }
    track.addEventListener("scroll", syncControls, { passive: true });
    new ResizeObserver(syncControls).observe(track);
    return { show, openProfile, refreshFilms };
}

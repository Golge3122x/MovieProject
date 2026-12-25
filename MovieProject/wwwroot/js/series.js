"use strict";

function seasonTitle(season) {
    const number = season.seasonNumber + ". Sezon";
    return season.seasonName && season.seasonName !== number ? number + " · " + season.seasonName : number;
}

function episodeDetails(episode) {
    const seconds = episode.durationSeconds;
    return [
        seconds ? seconds < 60 ? seconds + " sn" : Math.round(seconds / 60) + " dk" : "",
        episode.releaseDate ? new Date(episode.releaseDate).toLocaleDateString("tr-TR", { dateStyle: "medium" }) : "",
        episode.episodeIMDBPoint != null ? "IMDb " + episode.episodeIMDBPoint.toFixed(1) : ""
    ].filter(Boolean).join("   ·   ");
}

function createSeriesView(player) {
    const area = find("#watch-area");
    const pane = find("#series-pane");
    const state = find("#series-state");
    const seasonSelect = find("#season-select");
    const list = find("#episode-list");
    const info = find("#episode-info");
    const previous = find("#episode-previous");
    const next = find("#episode-next");
    const watch = find("#watch-film span");
    const auto = find("#auto-next");
    let revision = 0;
    let movie;
    let seasons = [];
    let order = [];
    let index = -1;

    function address(episode) {
        return "#film/" + movie.movieID + "/bolum/" + episode.episodeID;
    }

    function renderList() {
        const season = seasons[seasonSelect.selectedIndex];
        const description = find("#season-description");
        description.textContent = season.description || "";
        description.hidden = !description.textContent;
        list.replaceChildren();
        for (const episode of season.episodes) {
            const link = document.createElement("a");
            link.href = address(episode);
            const selected = episode === order[index];
            if (selected) link.setAttribute("aria-current", "page");
            const cover = document.createElement("span");
            cover.className = "episode-cover";
            const src = posterAddress(episode.photoPath || season.photoPath || movie.photoPath);
            if (src) {
                const image = new Image();
                image.alt = "";
                image.loading = "lazy";
                image.src = src;
                image.onerror = () => image.remove();
                cover.append(image);
            }
            cover.append(icon(selected ? "play" : "film"));
            const text = document.createElement("span");
            const title = document.createElement("strong");
            title.textContent = episode.episodeNumber + ". " + episode.episodeName;
            const detail = document.createElement("small");
            detail.textContent = episodeDetails(episode) || episode.episodeNumber + ". Bölüm";
            text.append(title, detail);
            link.append(cover, text);
            link.addEventListener("click", event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                if (selected) find("#film-player").scrollIntoView({ block: "center" });
                else select(order.indexOf(episode));
            });
            list.append(link);
        }
        const active = list.querySelector("[aria-current]");
        list.scrollTop = active ? active.offsetTop - 12 : 0;
    }

    function select(position, { navigate = true, autoplay = false } = {}) {
        const episode = order[position];
        if (!episode) return;
        index = position;
        const season = seasons.find(s => s.seasonID === episode.seasonID);
        seasonSelect.value = String(season.seasonID);
        const label = season.seasonNumber + ". Sezon · " + episode.episodeNumber + ". Bölüm";
        const title = movie.movieName + " · " + label + " · " + episode.episodeName;
        document.title = title + " · MovieProject";
        find("#episode-label").textContent = label;
        info.querySelector("h2").textContent = episode.episodeName;
        find("#episode-description").textContent = episode.description || "";
        find("#episode-meta").textContent = episodeDetails(episode);
        previous.disabled = index === 0;
        next.disabled = index === order.length - 1;
        auto.disabled = order.length < 2;
        if (navigate) state.hidden = true;
        if (navigate && location.hash !== address(episode)) {
            history.pushState(null, "", address(episode));
            find("#film-url").hidden = true;
        }
        player.setMovie({ movieName: title, videoPath: episode.videoPath,
            photoPath: episode.photoPath || season.photoPath || movie.photoPath }, autoplay);
        renderList();
        if (navigate && !document.fullscreenElement) find("#film-player").scrollIntoView({ block: "center" });
    }

    function close() {
        revision++;
        movie = null;
        index = -1;
        seasons = [];
        order = [];
        area.hidden = pane.hidden = info.hidden = state.hidden = true;
        area.classList.remove("with-episodes");
        list.replaceChildren();
        player.close();
    }

    async function show(item, episodeID) {
        const request = ++revision;
        movie = item;
        watch.textContent = item.isSeries ? "Bölümü izle" : "Filmi izle";
        if (!item.isSeries) {
            player.setMovie(item);
            area.hidden = find("#film-player").hidden;
            return;
        }
        area.hidden = state.hidden = false;
        state.textContent = "Bölümler yükleniyor…";
        try {
            const result = await movieApi.seasons(item.movieID);
            if (request !== revision) return;
            seasons = result.filter(s => s.episodes.length);
            order = seasons.flatMap(s => s.episodes);
            if (!order.length) {
                state.textContent = "Bu dizinin henüz yayımlanmış bölümü yok.";
                return;
            }
            const requested = episodeID ? order.findIndex(e => e.episodeID === episodeID) : 0;
            state.hidden = requested >= 0;
            if (requested < 0) {
                state.textContent = "Bu bölüm yayında değil. İlk yayımlanmış bölüm seçildi.";
                history.replaceState(null, "", address(order[0]));
            }
            area.classList.add("with-episodes");
            pane.hidden = info.hidden = false;
            seasonSelect.replaceChildren(...seasons.map(s => new Option(seasonTitle(s), s.seasonID)));
            select(Math.max(0, requested), { navigate: false });
        } catch {
            if (request !== revision) return;
            const retry = document.createElement("button");
            retry.className = "secondary";
            retry.textContent = "Tekrar dene";
            retry.addEventListener("click", () => show(item, episodeID));
            state.replaceChildren("Bölümler yüklenemedi. ", retry);
        }
    }

    seasonSelect.addEventListener("change", renderList);
    previous.addEventListener("click", () => select(index - 1));
    next.addEventListener("click", () => select(index + 1));
    find("#film-player video").addEventListener("ended", () => {
        if (movie?.isSeries && auto.checked && !next.disabled) select(index + 1, { autoplay: true });
    });
    return { show, close };
}

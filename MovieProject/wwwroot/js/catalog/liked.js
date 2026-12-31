import { session } from "../core/session.js";
import { find, retry } from "../core/ui.js";
import { likedMovies } from "../services/users.js";
import { movieScore, setPoster } from "./poster.js";

const preview = find("#liked-preview");
const library = find("#liked-library");
const kind = find("#liked-kind");
let target,
    owner,
    movies,
    revision = 0;

function card(movie) {
    const row = document.createElement("li");
    const link = document.createElement("a");
    link.href = "#film/" + movie.movieID;
    const poster = document.createElement("span");
    poster.className = "poster";
    setPoster(poster, movie, true);
    const caption = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = movie.movieName;
    const meta = document.createElement("small");
    meta.textContent = movie.isSeries ? "Dizi" : "Film";
    if (movie.movieIMDBPoint > 0) meta.append(" · IMDb " + movieScore(movie));
    caption.append(title, meta);
    link.append(poster, caption);
    row.append(link);
    return row;
}

function render() {
    const items =
        target === preview
            ? movies.slice(0, 4)
            : movies.filter(
                  (movie) => kind.value === "all" || movie.isSeries === (kind.value === "series")
              );
    target.querySelector("ul").replaceChildren(...items.map(card));
    const status = target.querySelector("p");
    status.textContent = target === library ? items.length + " yapım" : "";
    if (!movies.length) status.textContent = "Bir filmi veya diziyi beğendiğinde burada görünür.";
    else if (!items.length) status.textContent = "Bu türde beğendiğin bir yapım yok.";
}

async function load() {
    const request = ++revision;
    target.querySelector("p").textContent = "Beğendiklerin yükleniyor…";
    try {
        const data = await likedMovies();
        if (revision !== request || owner !== session?.id) return;
        movies = data;
        render();
    } catch {
        if (revision === request && owner === session?.id)
            retry(target.querySelector("p"), "Beğendiklerin yüklenemedi. ", load);
    }
}

export function showLiked(full, home) {
    let next;
    if (session && full) next = library;
    else if (session && home) next = preview;
    if (target === next && owner === session?.id) return;
    ++revision;
    owner = session?.id;
    if (target) target.querySelector("ul").replaceChildren();
    target = next;
    movies = null;
    preview.hidden = target !== preview;
    library.hidden = target !== library;
    kind.value = "all";
    if (target) load();
}
kind.addEventListener("change", () => {
    if (target && movies) render();
});
window.addEventListener("movie-activity-changed", () => {
    if (target && session) load();
});

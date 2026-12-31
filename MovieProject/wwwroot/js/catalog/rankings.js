import { createPager } from "../core/pager.js";
import { find, icon, retry } from "../core/ui.js";
import { activity } from "../services/movies.js";
import { catalog } from "./movies.js";
import { movieScore, setPoster } from "./poster.js";

const number = new Intl.NumberFormat("tr-TR");
const date = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
});

const lists = {
    begeni: {
        title: "En çok beğenilenler",
        icon: "thumb",
        value: (counts) => counts.likeCount,
        label: (value) => number.format(value) + " beğeni",
        empty: "Henüz beğeni alan bir yapım yok."
    },
    yorum: {
        title: "En çok yorum alanlar",
        icon: "bubble",
        value: (counts) => counts.commentCount,
        label: (value) => number.format(value) + " yorum",
        empty: "Henüz yorum alan bir yapım yok."
    },
    oy: {
        title: "En çok oy alanlar",
        icon: "votes",
        value: (counts) => counts.likeCount + counts.dislikeCount,
        label: (value) => number.format(value) + " oy",
        empty: "Henüz oy alan bir yapım yok."
    },
    imdb: {
        title: "En yüksek IMDb puanı",
        icon: "star",
        value: (movie) => movie.movieIMDBPoint,
        label: (value) => "IMDb " + value.toFixed(1),
        empty: "IMDb puanı olan bir yapım yok."
    },
    yeni: {
        title: "Son eklenenler",
        icon: "calendar",
        value: (movie) => Date.parse(movie.createDate),
        label: (value) => date.format(value),
        empty: "Eklenme tarihi olan bir yapım yok."
    }
};

export function rankingRoute(hash) {
    const match = /^#listeler(?:\/([a-z]+)(?:\/(filmler|diziler))?(?:\/([1-9]\d*))?)?$/.exec(hash);
    if (!match) return null;
    const [, key = "begeni", kind = "", page = "1"] = match;
    return Object.hasOwn(lists, key) ? { key, kind, page: Number(page) } : null;
}

function address(key, kind, page = 1) {
    return "#listeler/" + key + (kind ? "/" + kind : "") + (page > 1 ? "/" + page : "");
}

export function rankMovies(movies, { key, kind }, counts) {
    const list = lists[key];
    const results = [];
    for (const movie of movies) {
        if (kind && movie.isSeries !== (kind === "diziler")) continue;
        const source = counts ? counts.get(movie.movieID) : movie;
        if (!source) continue;
        const value = list.value(source);
        if (Number.isFinite(value) && value > 0) results.push({ movie, value });
    }
    return results.sort(
        (a, b) =>
            b.value - a.value ||
            (key === "yeni"
                ? b.movie.movieID - a.movie.movieID
                : b.movie.movieIMDBPoint - a.movie.movieIMDBPoint || a.movie.movieID - b.movie.movieID)
    );
}

export function createRankings() {
    const root = find("#rankings");
    const tabs = root.querySelector(".rank-tabs");
    const select = find("#rank-select");
    const results = find("#rank-results");
    const template = find("#rank-item");
    const summary = find("#rank-count");
    const note = find("#rank-note");
    const status = find("#rank-state");
    const pages = find("#rank-pages");
    let current;
    let counts;
    let loading = false;
    let failed = false;
    let revision = 0;
    const pager = createPager(pages, (page) => {
        location.hash = address(current.key, current.kind, page);
    });

    for (const [key, list] of Object.entries(lists)) {
        const link = document.createElement("a");
        link.dataset.key = key;
        link.append(icon(list.icon), list.title);
        tabs.append(link);
        const option = document.createElement("option");
        option.value = key;
        option.textContent = list.title;
        select.append(option);
    }
    select.addEventListener("change", () => {
        location.hash = address(select.value, current.kind);
    });

    function entry({ movie, value }, position) {
        const item = template.content.firstElementChild.cloneNode(true);
        const link = item.querySelector("a");
        link.href = "#film/" + movie.movieID;
        item.querySelector(".rank-position").textContent = String(position).padStart(2, "0");
        const poster = item.querySelector(".poster");
        setPoster(poster, movie, position !== 1);
        if (position === 1) {
            link.classList.add("rank-leader");
            const image = poster.querySelector("img");
            if (image) {
                const backdrop = image.cloneNode();
                backdrop.onerror = () => backdrop.remove();
                link.prepend(backdrop);
            }
            item.querySelector("p").textContent = movie.description?.trim() || "";
        }
        item.querySelector("h2").textContent = movie.movieName;
        if (current.key !== "imdb" && movie.movieIMDBPoint > 0)
            item.querySelector(".rank-rating").textContent = "IMDb " + movieScore(movie);
        item.querySelector(".rank-type").textContent = movie.isSeries ? "Dizi" : "Film";
        item.querySelector(".rank-genres").textContent = catalog
            .genres(movie.movieID)
            .map((genre) => genre.categoryName)
            .join(" · ");
        const list = lists[current.key];
        item.querySelector(".rank-value").append(icon(list.icon), list.label(value));
        return item;
    }

    function needsActivity() {
        return current.key !== "imdb" && current.key !== "yeni";
    }

    function render() {
        if (!current) return;
        const { key, kind } = current;
        const list = lists[key];
        const useActivity = needsActivity();
        pages.hidden = true;
        summary.textContent = "";
        note.textContent = "";
        status.hidden = false;
        results.replaceChildren();
        if (catalog.error) return retry(status, "Katalog yüklenemedi.", catalog.load);
        if (useActivity && failed) return retry(status, "Oy ve yorum sayıları alınamadı.", loadActivity);
        if (catalog.busy || (useActivity && loading)) {
            status.textContent = "Liste yükleniyor…";
            return;
        }
        const ranked = rankMovies(catalog.movies, current, useActivity ? counts : null);
        const items = pager.slice(ranked);
        if (pager.page !== current.page) {
            current.page = pager.page;
            history.replaceState(null, "", address(key, kind, pager.page));
        }
        if (!items.length) {
            status.textContent = list.empty;
            const back = document.createElement("a");
            back.className = "secondary";
            back.href = kind ? address(key, "") : "#filmler";
            back.textContent = kind ? "Tüm yapımları göster" : "Kataloğu aç";
            status.append(back);
            return;
        }
        status.hidden = true;
        const first = ranked.indexOf(items[0]) + 1;
        const unit = { filmler: "film", diziler: "dizi", "": "yapım" };
        const end = items.length > 1 ? "–" + (first + items.length - 1) : "";
        const range = pages.hidden ? "" : first + end + " / ";
        summary.textContent = range + number.format(ranked.length) + " " + unit[kind];
        if (key === "oy") note.textContent = "Beğeni ve beğenmeme oylarının toplamı";
        else if (useActivity && ranked.length > 1)
            note.textContent = "Eşitlikte IMDb puanı yüksek olan önce gelir.";
        results.start = first;
        results.setAttribute("aria-label", list.title);
        results.replaceChildren(...items.map((item, i) => entry(item, first + i)));
    }

    async function loadActivity() {
        const request = ++revision;
        loading = true;
        failed = false;
        render();
        try {
            const data = await activity();
            if (request === revision) counts = new Map(data.map((item) => [item.movieID, item]));
        } catch {
            if (request === revision) failed = true;
        } finally {
            if (request === revision) {
                loading = false;
                if (current && needsActivity()) render();
            }
        }
    }

    function resetActivity() {
        ++revision;
        counts = null;
        loading = false;
        failed = false;
    }

    function show(route) {
        current = route;
        root.hidden = !route;
        if (!route) return resetActivity();
        const { key, kind, page } = route;
        pager.setPage(page);
        select.value = key;
        for (const link of root.querySelectorAll("a[data-kind], a[data-key]")) {
            const target = link.dataset;
            link.href = address(target.key ?? key, target.kind ?? kind);
            if (target.key === key || target.kind === kind) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        }
        if (needsActivity() && !counts && !loading) return loadActivity();
        render();
    }

    catalog.onChange(render);
    // Oy veya yorum kaydı tamamlanmadan listeye dönülmüş olabilir.
    window.addEventListener("movie-activity-changed", () => {
        resetActivity();
        if (current && needsActivity()) loadActivity();
    });

    return {
        show,
        get title() {
            return lists[current.key].title;
        },
        get address() {
            return current ? address(current.key, current.kind, current.page) : null;
        }
    };
}

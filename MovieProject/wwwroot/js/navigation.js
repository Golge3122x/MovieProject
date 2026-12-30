import { actorProfile } from "./catalog/actors.js";
import { filterDialog, renderCategories } from "./catalog/filters.js";
import { catalog } from "./catalog/movies.js";
import { initCatalogSearch } from "./catalog/search.js";
import { createShowcase } from "./catalog/showcase.js";
import { session } from "./core/session.js";
import { find, retry } from "./core/ui.js";

const showcase = createShowcase();
export const globalSearch = initCatalogSearch(find("#catalog-search .lookup"));
const status = find("#panel-status");
let navigation = 0;

// Her paneli ve dinleyicilerini tek sefer oluştur. Devam eden yüklemeler sayfa geçişinde korunur.
function lazyPanel(name, loadModule) {
    let pending;
    let instance;
    async function mount() {
        const template = $.ajax({
            url: document.body.dataset.root + "panels/" + name,
            method: "GET",
            dataType: "html",
            timeout: 12_000
        });
        const [html, create] = await Promise.all([template, loadModule()]);
        const slot = find("#" + name + "-slot");
        slot.innerHTML = html;
        const root = slot.content.firstElementChild;
        if (!root?.hidden) throw new Error("Geçersiz sayfa içeriği.");
        slot.before(root);
        try {
            instance = create();
            slot.remove();
            return instance;
        } catch (error) {
            root.remove();
            throw error;
        }
    }
    return {
        get current() {
            return instance;
        },
        load() {
            pending ??= mount().catch((error) => {
                pending = null;
                throw error;
            });
            return pending;
        }
    };
}

const film = lazyPanel("movie", async () => (await import("./movies/detail.js")).createFilmPage);
const management = lazyPanel("admin", async () => (await import("./admin/panel.js")).createAdminPanel);

catalog.onChange(() => {
    film.current?.refreshCatalog();
    globalSearch.refresh();
    showcase.refresh();
    actorProfile.refreshFilms();
});
window.addEventListener("session-changed", () => film.current?.updateSession());
window.addEventListener("session-ended", route);
window.addEventListener("hashchange", route);

function readRoute(hash) {
    const catalogRoute = /^#filmler(?:\/([1-9]\d*))?$/.exec(hash);
    const directory = /^#ara\/(oyuncular|kategoriler)(?:\/([1-9]\d*))?(?:\?(.*))?$/.exec(hash);
    const filmRoute = /^#film\/([1-9]\d*)(?:\/bolum\/([1-9]\d*))?$/.exec(hash);
    const adminRoute = /^#yonetim(?:\/(vitrin|filmler|oyuncular|kullanicilar))?$/.test(hash);
    const knownPage = adminRoute || filmRoute || catalogRoute || directory;
    if (hash && !knownPage && !document.getElementById(hash.slice(1))) return null;

    const admin = adminRoute && !!session?.admin;
    let activeLink = "#anasayfa";
    if (directory) activeLink = "#ara";
    else if (admin) activeLink = "#yonetim/vitrin";
    else if (catalogRoute || filmRoute) activeLink = "#filmler";

    return {
        directory,
        admin,
        activeLink,
        redirectHome: adminRoute && !admin,
        page: catalogRoute ? Number(catalogRoute[1] || 1) : null,
        filmID: Number(filmRoute?.[1]) || 0,
        episodeID: Number(filmRoute?.[2]) || 0
    };
}

export async function route() {
    const request = ++navigation;
    status.hidden = true;
    const openSearch = location.hash === "#ara";
    const openFilters = location.hash === "#kategoriler";
    if (openSearch) history.replaceState(null, "", location.pathname + location.search);
    if (openFilters) history.replaceState(null, "", "#filmler");

    const hash = location.hash;
    const destination = readRoute(hash);
    if (!destination) {
        location.replace(find("#home").dataset.missingUrl);
        return;
    }
    const { admin, filmID, episodeID, page, directory, activeLink } = destination;
    if (destination.redirectHome) history.replaceState(null, "", "#anasayfa");
    if (page) catalog.setPage(page);

    find("#home").hidden = admin || !!filmID || !!directory;
    globalSearch.showDirectory(directory);
    showcase.refresh();
    find(".cinema-footer").hidden = admin;
    if (!admin) management.current?.show(null);
    if (!filmID && film.current) {
        find("#movie-detail").hidden = true;
        film.current.show(0);
    }
    find("#actor-profile").close();

    for (const link of document.querySelectorAll("header nav a, #admin-link")) {
        if (link.hash === activeLink) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }

    if (admin || filmID) {
        const target = admin ? management : film;
        if (!target.current) {
            status.textContent = "Yükleniyor…";
            status.hidden = false;
        }
        try {
            const view = await target.load();
            if (request !== navigation) return;
            status.hidden = true;
            if (admin) view.show(hash);
            else {
                find("#movie-detail").hidden = false;
                view.show(filmID, episodeID);
            }
        } catch (error) {
            if (request !== navigation) return;
            status.hidden = false;
            retry(status, "Sayfa yüklenemedi. ", route);
            console.error(error);
            return;
        }
    }

    let title;
    if (directory) title = find("#directory-title").textContent;
    else if (admin) title = find("#admin-page-title").textContent + " · Yönetim";
    else title = find("header [aria-current]").textContent.trim();
    document.title = title + " · MovieProject";
    renderCategories();

    if (page) find("#filmler").scrollIntoView();
    else window.scrollTo(0, 0);
    if (openFilters) filterDialog.showModal();
    if (openSearch) requestAnimationFrame(() => globalSearch.open());
}

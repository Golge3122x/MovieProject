import { catalog } from "../catalog/movies.js";
import { find } from "../core/ui.js";
import { createActorsPanel } from "./actors.js";
import { createCategoryPanel } from "./categories.js";
import { setupCategoryEditor } from "./category-editor.js";
import { createMoviePanel } from "./movies.js";
import { createShowcasePanel } from "./showcase.js";
import { createUserPanel } from "./users.js";

const sections = {
    "#yonetim": ["Kategoriler", "Film kategorilerini düzenle veya yeni bir kategori ekle."],
    "#yonetim/vitrin": ["Ana sayfa vitrini", "Filmleri seç, sıralamayı düzenle ve ana sayfada yayınla."],
    "#yonetim/kullanicilar": ["Kullanıcılar", "Üye bilgilerini ve yönetici yetkilerini düzenle."],
    "#yonetim/oyuncular": [
        "Oyuncular",
        "Oyuncu profillerini yönet. Kadroyu ve karakter adlarını film formunda düzenle."
    ],
    "#yonetim/filmler": [
        "Filmler ve diziler",
        "Katalogdaki içerikleri, sezonları ve bölüm videolarını yönet."
    ]
};

export function createAdminPanel() {
    const categoryPanel = createCategoryPanel();
    const userPanel = createUserPanel();
    const showcasePanel = createShowcasePanel();
    const actorsPanel = createActorsPanel();
    const moviePanel = createMoviePanel(actorsPanel);
    setupCategoryEditor();

    function refresh() {
        if (find("#admin").hidden) return;
        categoryPanel.render();
        moviePanel.render();
        showcasePanel.render();
    }

    catalog.onChange(refresh);
    window.addEventListener("profile-changed", () => {
        if (!find("#users-panel").hidden) userPanel.reload();
    });

    function show(hash) {
        const section = sections[hash];
        find("#admin").hidden = !section;
        if (section) {
            categoryPanel.render();
            const [heading, note] = section;
            find("#admin-page-title").textContent = heading;
            find("#admin-page-note").textContent = note;
        } else categoryPanel.clear();
        showcasePanel.setVisible(hash === "#yonetim/vitrin");
        actorsPanel.setVisible(hash === "#yonetim/oyuncular");
        find("#category-panel").hidden = hash !== "#yonetim";
        find("#movies-panel").hidden = hash !== "#yonetim/filmler";
        moviePanel.render();
        userPanel.setVisible(hash === "#yonetim/kullanicilar");
        for (const tab of document.querySelectorAll(".panel-links a")) {
            if (tab.hash === hash) tab.setAttribute("aria-current", "page");
            else tab.removeAttribute("aria-current");
        }
    }

    return { show };
}

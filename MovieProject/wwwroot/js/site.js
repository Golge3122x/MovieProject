"use strict";

const find = selector => document.querySelector(selector);
const auth = find("#auth");
const userForm = find("#user-form");
const authMessage = document.createElement("p");
authMessage.id = "auth-message";
authMessage.setAttribute("role", "status");
userForm.before(authMessage);
const profileDialog = find("#profile");
const profileForm = find("#profile-form");
const categoryDialog = find("#category");
const categoryForm = find("#category-form");
const confirmDialog = find("#confirm");
const confirmForm = find("#confirm-form");
const sessionKey = "movie.session";

let session = restoreSession();
let categories = [];
let loadError = "";
let loading = true;
let authMode;
let selected;
const activeCategories = new Map();
let activeMovieFilter = null;
const pendingCategories = new Map();
let pendingDelete;
let toastTimer;
const categoryPanel = createCategoryPanel();
const userPanel = find("#users-panel") ? createUserPanel() : null;
const catalog = createMovieCatalog();
const showcase = createShowcase();
const showcasePanel = createShowcasePanel();
const filmCast = createFilmCast();
const actorsPanel = createActorsPanel();
const moviePanel = createMoviePanel();
const filmPage = createFilmPage();

function notify(message) {
    const toast = find("#toast");
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => toast.hidden = true, 4200);
}

function icon(name) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    node.classList.add("icon");
    node.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(node.namespaceURI, "use");
    use.setAttribute("href", "#" + name);
    node.append(use);
    return node;
}

function readSession(tokens) {
    const payload = tokens.accessToken.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), c => c.charCodeAt(0))));
    if (!tokens.refreshToken || !claims.UserID || !(claims.exp * 1000 > Date.now()))
        throw new Error("Oturum geçersiz. Lütfen yeniden giriş yapın.");
    return {
        ...tokens,
        id: Number(claims.UserID),
        username: tokens.displayName || claims.UserName,
        admin: String(claims.RoleID).toLowerCase() === "true",
        expires: claims.exp * 1000
    };
}

function restoreSession() {
    const tokens = sessionStorage.getItem(sessionKey);
    if (!tokens) return null;
    try {
        return readSession(JSON.parse(tokens));
    } catch {
        sessionStorage.removeItem(sessionKey);
        return null;
    }
}

function toggleMenu(open) {
    find("#account-menu").hidden = !open;
    find("#account-toggle").setAttribute("aria-expanded", String(open));
}

function updateHeader() {
    toggleMenu(false);
    find("#guest").hidden = !!session;
    find("#account").hidden = !session;
    find("#admin-link").hidden = !session?.admin;
    find(".avatar").textContent = session?.username.slice(0, 1).toLocaleUpperCase("tr") ?? "";
    find(".username").textContent = session?.username ?? "";
    filmPage.updateSession();
}

function clearSession() {
    sessionStorage.removeItem(sessionKey);
    session = null;
    document.querySelectorAll("dialog[open]").forEach(d => d.close());
    updateHeader();
    route();
}

function route() {
    let hash = location.hash;
    const openSearch = hash === "#ara";
    if (openSearch) {
        hash = "";
        history.replaceState(null, "", location.pathname + location.search);
    }
    const openFilters = hash === "#kategoriler";
    if (openFilters) {
        hash = "#filmler";
        history.replaceState(null, "", hash);
    }
    const users = hash === "#yonetim/kullanicilar" && !!userPanel;
    const films = hash === "#yonetim/filmler";
    const actors = hash === "#yonetim/oyuncular";
    const featured = hash === "#yonetim/vitrin";
    const catalogRoute = /^#filmler(?:\/([1-9]\d*))?$/.exec(hash);
    const directory = /^#ara\/(oyuncular|kategoriler)(?:\/([1-9]\d*))?(?:\?(.*))?$/.exec(hash);
    if (catalogRoute) catalog.setPage(Number(catalogRoute[1] || 1));
    const filmRoute = /^#film\/([1-9]\d*)(?:\/bolum\/([1-9]\d*))?$/.exec(hash);
    const filmID = Number(filmRoute?.[1]) || 0;
    const episodeID = Number(filmRoute?.[2]) || 0;
    const adminRoute = hash === "#yonetim" || users || films || featured || actors;
    if (hash && !adminRoute && !filmID && !catalogRoute && !directory && !document.getElementById(hash.slice(1))) {
        location.replace(find("#home").dataset.missingUrl);
        return;
    }
    const admin = adminRoute && !!session?.admin;
    if (adminRoute && !admin) {
        history.replaceState(null, "", "#anasayfa");
        hash = "#anasayfa";
    }
    find("#home").hidden = admin || !!filmID || !!directory;
    globalSearch.showDirectory(directory);
    showcase.refresh();
    find("#movie-detail").hidden = !filmID;
    find(".cinema-footer").hidden = admin;
    if (!admin) categoryPanel.clear();
    find("#admin").hidden = !admin;
    if (admin) {
        const [heading, note] = featured ? ["Ana sayfa vitrini", "Filmleri seç, sıralamayı düzenle ve ana sayfada yayınla."] :
            users ? ["Kullanıcılar", "Üye bilgilerini ve yönetici yetkilerini düzenle."] :
            actors ? ["Oyuncular", "Oyuncu profillerini yönet. Kadroyu ve karakter adlarını film formunda düzenle."] :
            films ? ["Filmler ve diziler", "Katalogdaki içerikleri, sezonları ve bölüm videolarını yönet."] :
            ["Kategoriler", "Film kategorilerini düzenle veya yeni bir kategori ekle."];
        find("#admin-page-title").textContent = heading;
        find("#admin-page-note").textContent = note;
    }
    showcasePanel.setVisible(admin && featured);
    actorsPanel.setVisible(admin && actors);
    if (userPanel) {
        find("#category-panel").hidden = !admin || users || films || featured || actors;
        find("#movies-panel").hidden = !films || !admin;
        moviePanel.render();
        userPanel.setVisible(users && admin);
        for (const tab of document.querySelectorAll(".panel-links a")) {
            if (admin && tab.hash === hash) tab.setAttribute("aria-current", "page");
            else tab.removeAttribute("aria-current");
        }
    }
    const current = directory ? "#ara" : admin ? "#yonetim/vitrin" : (catalogRoute || filmID ? "#filmler" : "#anasayfa");
    for (const link of document.querySelectorAll("header nav a, #admin-link")) {
        if (link.hash === current) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }
    const title = directory ? find("#directory-title").textContent : admin ? find("#admin-page-title").textContent + " · Yönetim" :
        find("header [aria-current]").textContent.trim();
    document.title = title + " · MovieProject";
    filmPage.show(filmID, episodeID);
    renderCategories();
    if (catalogRoute) find("#filmler").scrollIntoView();
    else window.scrollTo(0, 0);
    if (openFilters) filterDialog.showModal();
    if (openSearch) requestAnimationFrame(() => globalSearch.open());
}

function showError(dialog, message = "") {
    dialog.querySelector(".error").textContent = message;
}

function setBusy(dialog, busy) {
    dialog.setAttribute("aria-busy", String(busy));
    for (const button of dialog.querySelectorAll("button")) button.disabled = busy;
}

function onSubmit(form, action) {
    const dialog = form.closest("dialog");
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (dialog.ariaBusy === "true") return;
        showError(dialog);
        for (const field of form.querySelectorAll("input:enabled[required]")) {
            if (!field.value.trim()) {
                field.focus();
                showError(dialog, "Lütfen tüm alanları doldurun.");
                return;
            }
        }
        setBusy(dialog, true);
        try {
            await action(new FormData(form));
        } catch (error) {
            showError(dialog, error.message);
        } finally {
            setBusy(dialog, false);
        }
    });
}

function setPasswordVisible(button, visible) {
    const input = button.parentElement.querySelector("input");
    input.type = visible ? "text" : "password";
    button.querySelector("use").setAttribute("href", visible ? "#eye-off" : "#eye");
    button.querySelector(".visually-hidden").textContent = visible ? "Şifreyi gizle" : "Şifreyi göster";
}

function openAuth(mode) {
    authMode = mode;
    const login = mode === "login";
    userForm.reset();
    userForm.querySelectorAll("[data-password]").forEach(button => setPasswordVisible(button, false));
    userForm.elements.confirmPassword?.removeAttribute("aria-invalid");
    showError(auth);
    authMessage.textContent = "";
    for (const group of userForm.querySelectorAll("[data-details]")) {
        group.hidden = login;
        group.querySelectorAll("input").forEach(input => input.disabled = login);
    }
    find("#auth-title").textContent = login ? "Giriş Yap" : "Kaydol";
    find("#username-label").textContent = login ? "Kullanıcı adı veya e-posta" : "Kullanıcı adı";
    userForm.elements.password.autocomplete = login ? "current-password" : "new-password";
    find("#user-form [type=submit]").textContent = find("#auth-title").textContent;
    find(".alternate span").textContent = login ? "Hesabın yok mu?" : "Zaten hesabın var mı?";
    find(".alternate button").textContent = login ? "Kaydol" : "Giriş yap";
    find(".alternate button").dataset.auth = login ? "register" : "login";
    if (!auth.open) auth.showModal();
    userForm.querySelector("input:enabled").focus();
}

function profileFields(data) {
    const userName = data.get("userName").trim();
    if (!/^[a-zA-Z0-9_]+$/.test(userName))
        throw new Error("Kullanıcı adında yalnızca İngilizce harf, rakam ve alt çizgi kullanın.");
    return {
        firstName: data.get("firstName").trim(),
        lastName: data.get("lastName").trim(),
        userName,
        email: data.get("email").trim()
    };
}

onSubmit(userForm, async data => {
    const name = data.get("userName").trim();
    const password = data.get("password");
    if (authMode === "login") {
        const tokens = await movieApi.login(name, password);
        session = readSession(tokens);
        sessionStorage.setItem(sessionKey, JSON.stringify(tokens));
        auth.close();
        updateHeader();
        notify("Hoş geldin, " + session.username + "!");
        return;
    }
    if (password !== data.get("confirmPassword")) {
        userForm.elements.confirmPassword.setAttribute("aria-invalid", "true");
        userForm.elements.confirmPassword.focus();
        throw new Error("Şifreler eşleşmiyor. Lütfen iki alana da aynı şifreyi girin.");
    }
    await movieApi.register({ ...profileFields(data), password });
    openAuth("login");
    userForm.elements.userName.value = name;
    userForm.elements.password.focus();
    authMessage.textContent = "Hesabınız oluşturuldu. Giriş yapabilirsiniz.";
});

async function openProfile() {
    if (!session) return;
    profileForm.reset();
    showError(profileDialog);
    find("#profile .avatar").textContent = session.username.slice(0, 1).toLocaleUpperCase("tr");
    find(".profile-name").textContent = session.username;
    profileDialog.showModal();
    setBusy(profileDialog, true);
    const fields = [...profileForm.querySelectorAll("input")];
    fields.forEach(input => input.disabled = true);
    try {
        const user = await movieApi.user(session);
        for (const input of fields) input.value = user[input.name] ?? "";
        find(".profile-name").textContent = user.firstName + " " + user.lastName;
    } catch (error) {
        profileDialog.close();
        notify(error.message);
    } finally {
        fields.forEach(input => input.disabled = false);
        setBusy(profileDialog, false);
    }
}

function updateSessionName(userName) {
    session.username = userName;
    sessionStorage.setItem(sessionKey, JSON.stringify({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        displayName: userName
    }));
    updateHeader();
}

if (profileForm) onSubmit(profileForm, async data => {
    if (!session) return;
    const fields = profileFields(data);
    const current = session;
    await movieApi.updateUser(current, current.id, fields);
    if (session !== current) return;
    updateSessionName(fields.userName);
    profileDialog.close();
    if (userPanel && !find("#users-panel").hidden) userPanel.reload();
    notify("Hesap bilgilerin güncellendi.");
});

function movieFilterChip({ actor, query }) {
    const chip = document.createElement("button");
    chip.dataset.action = "clear-movie-filter";
    if (actor) {
        const photo = document.createElement("span");
        photo.className = "portrait";
        setPortrait(photo, actor);
        chip.append(photo, actor.fullName);
    } else {
        chip.append(icon("search"), "“" + query + "”");
    }
    chip.append(icon("close"));
    return chip;
}

function updateSelection() {
    const count = activeCategories.size + (activeMovieFilter ? 1 : 0);
    for (const button of find("#categories").querySelectorAll(".category")) {
        const id = Number(button.dataset.id);
        const active = button.dataset.action === "all-categories" ? !activeCategories.size : activeCategories.has(id);
        button.setAttribute("aria-pressed", String(active));
        const indicator = button.querySelector(".indicator use");
        if (indicator) indicator.setAttribute("href", active ? "#check" : "#add");
        button.toggleAttribute("data-pending", pendingCategories.has(id));
    }

    const countLabel = find("#selection-count");
    countLabel.hidden = !count;
    countLabel.textContent = count ? count + " seçili" : "";
    find("#filter-count").hidden = !count;
    find("#filter-count").textContent = count;
    find(".filter-actions [data-action=all]").disabled = !count;
    find("[data-action=random]").disabled = loading || !categories.length;
    const selectedList = find("#active-filters");
    selectedList.hidden = !count;
    selectedList.replaceChildren();
    const panelFilter = find("#catalog-filter");
    panelFilter.hidden = !activeMovieFilter;
    panelFilter.replaceChildren();
    if (activeMovieFilter) {
        selectedList.append(movieFilterChip(activeMovieFilter));
        panelFilter.append(movieFilterChip(activeMovieFilter));
    }
    for (const [id, item] of activeCategories) {
        const chip = actionButton("filter", "close", id);
        chip.prepend(item.categoryName);
        selectedList.append(chip);
    }
    if (count > 1) {
        const clear = document.createElement("button");
        clear.className = "text-link";
        clear.dataset.action = "all";
        clear.textContent = "Tümünü temizle";
        selectedList.append(clear);
    }

    catalog.filter();
}

function resetFilters(filterBy = null) {
    find("#catalog-kind").value = "all";
    activeMovieFilter = filterBy;
    pendingCategories.clear();
    activeCategories.clear();
    const filter = find("#filter");
    if (filter.value) {
        filter.value = "";
        renderCategories();
    } else {
        updateSelection();
    }
}

async function toggleCategory(id) {
    if (activeCategories.has(id)) {
        pendingCategories.delete(id);
        activeCategories.delete(id);
        updateSelection();
        return;
    }
    const category = categories.find(item => item.categoryID === id);
    if (!category) return;

    // Her seçimi bağımsız izle. Geciken bir yanıt kaldırılmış bir seçimi geri getirmesin.
    const request = movieApi.category(id);
    pendingCategories.set(id, request);
    activeCategories.set(id, category);
    updateSelection();
    try {
        const details = await request;
        if (pendingCategories.get(id) === request) activeCategories.set(id, details);
    } catch (error) {
        if (pendingCategories.get(id) === request) {
            activeCategories.delete(id);
            notify(error.message);
        }
    } finally {
        if (pendingCategories.get(id) === request) {
            pendingCategories.delete(id);
            updateSelection();
        }
    }
}

function pickCategories() {
    if (loading || !categories.length) return;

    const shuffled = [...categories];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    let count = 1 + Math.floor(Math.random() * shuffled.length);
    const repeatsSelection = count === activeCategories.size &&
        shuffled.slice(0, count).every(category => activeCategories.has(category.categoryID));

    // Aynı grup yeniden çıkarsa seçimi en az bir kategori değiştir.
    if (repeatsSelection && shuffled.length > 1) {
        count += count === shuffled.length ? -1 : 1;
    }

    pendingCategories.clear();
    activeCategories.clear();
    for (const category of shuffled.slice(0, count)) {
        activeCategories.set(category.categoryID, category);
    }
    find("#filter").value = "";
    renderCategories();
}

function actionButton(action, symbol, id) {
    const button = document.createElement("button");
    button.dataset.action = action;
    button.dataset.id = id;
    if (symbol) button.append(icon(symbol));
    return button;
}

function categoryCard(category) {
    const { categoryID: id, categoryName: name } = category;
    const button = document.createElement("button");
    button.dataset.action = "filter";
    button.dataset.id = id;
    button.className = "category";
    const title = document.createElement("span");
    title.textContent = name;
    title.className = "card-title";
    const indicator = icon("add");
    indicator.classList.add("indicator");
    button.append(title, indicator);
    return button;
}

function renderCategories() {
    if (!find("#admin").hidden && session?.admin) {
        categoryPanel.render(categories, loading, loadError);
        return;
    }
    const list = find("#categories");
    const query = searchKey(find("#filter").value);
    const matches = categories.filter(c => searchKey(c.categoryName).includes(query));
    list.replaceChildren();
    if (loading || loadError || !matches.length) {
        const state = document.createElement("div");
        state.className = "empty";
        state.textContent = loading ? "Kategoriler yükleniyor…" : loadError ||
            (query ? "Aramanızla eşleşen kategori bulunamadı." : "Henüz kategori eklenmedi.");
        if (loadError || (!loading && query)) {
            const retry = document.createElement("button");
            retry.className = "text-link";
            retry.dataset.action = loadError ? "retry" : "reset";
            retry.textContent = loadError ? "Tekrar dene" : "Aramayı temizle";
            state.append(retry);
        }
        list.append(state);
        updateSelection();
        return;
    }
    const all = document.createElement("button");
    all.className = "category";
    all.dataset.action = "all-categories";
    all.append(icon("grid"), "Tümü");
    list.append(all, ...matches.map(categoryCard));
    updateSelection();
}

async function loadCategories() {
    loading = true;
    loadError = "";
    renderCategories();
    moviePanel.render();
    globalSearch.refresh();
    try {
        categories = await movieApi.categories();
        for (const id of activeCategories.keys()) {
            const current = categories.find(c => c.categoryID === id);
            if (current) activeCategories.set(id, current);
            else {
                pendingCategories.delete(id);
                activeCategories.delete(id);
            }
        }
    } catch (error) {
        categories = [];
        loadError = error.message;
    } finally {
        loading = false;
        renderCategories();
        catalog.render();
    }
}

function displayCategory(editing) {
    find(".category-body .caption").hidden = editing;
    find("#category-title").textContent = editing
        ? (selected.categoryID === -1 ? "Kategori Ekle" : "Kategoriyi Düzenle")
        : selected.categoryName;
    categoryForm.hidden = !editing;
    find(".category-body > .actions").hidden = editing;
    find("#category [data-action=edit]").hidden = !session?.admin;
    categoryForm.elements.categoryName.value = selected.categoryName;
    if (editing && categoryDialog.open) categoryForm.elements.categoryName.focus();
}

async function openCategory(id, editing) {
    if (editing && !session?.admin) return;
    showError(categoryDialog);
    selected = { categoryID: -1, categoryName: "" };
    if (id === -1) {
        displayCategory(true);
        categoryDialog.showModal();
        categoryForm.elements.categoryName.focus();
        return;
    }
    selected.categoryName = "Yükleniyor…";
    displayCategory(false);
    categoryDialog.showModal();
    setBusy(categoryDialog, true);
    try {
        selected = await movieApi.category(id);
        displayCategory(editing);
    } catch (error) {
        categoryDialog.close();
        notify(error.message);
    } finally {
        setBusy(categoryDialog, false);
    }
}

onSubmit(categoryForm, async data => {
    if (!session?.admin) return;
    const name = data.get("categoryName").trim();
    await movieApi.saveCategory(session.accessToken, selected.categoryID, name);
    categoryDialog.close();
    find("#category-filter").value = "";
    notify(selected.categoryID === -1 ? "Kategori eklendi." : "Kategori güncellendi.");
    await loadCategories();
});

function confirmAction(category) {
    if (!session || (category && !session.admin)) return;
    pendingDelete = category;
    confirmForm.reset();
    showError(confirmDialog);
    find("#confirm-title").textContent = category ? "Kategoriyi sil" : "Çıkış yap";
    find(".question").textContent = category
        ? "“" + category.categoryName + "” kategorisi ve film bağlantıları silinecek. Bu işlem geri alınamaz."
        : "Hesabından çıkış yapmak istiyor musun?";
    find(".check").hidden = !!category;
    find("#confirm [type=submit]").textContent = category ? "Sil" : "Çıkış Yap";
    confirmDialog.showModal();
}

onSubmit(confirmForm, async data => {
    if (pendingDelete && session?.admin) {
        await movieApi.deleteCategory(session.accessToken, pendingDelete.categoryID);
        confirmDialog.close();
        notify("Kategori silindi.");
        await loadCategories();
    } else if (!pendingDelete && session) {
        let message = "Çıkış yaptınız.";
        try {
            await movieApi.logout(session, data.has("everywhere"));
        } catch {
            message = "Yalnızca bu sekmedeki oturum kapatıldı. Sunucuda çıkış doğrulanamadı.";
        }
        clearSession();
        notify(message);
    }
});

function showFilteredMovies(filterBy) {
    catalog.setPage(1);
    if (filterBy?.query) find("#catalog-sort").value = "catalog";
    resetFilters(filterBy);
    showMovies();
}

function showMovies() {
    if (filterDialog.open) filterDialog.close();
    if (location.hash === "#filmler") find("#filmler").scrollIntoView();
    else location.hash = "#filmler";
}

const filterDialog = find("#filters");
const globalSearch = initCatalogSearch(find("#catalog-search .lookup"));
for (const dialog of [filterDialog, find("#catalog-search")]) {
    dialog.addEventListener("click", event => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
}
filterDialog.addEventListener("close", () => {
    find("#filter").value = "";
    renderCategories();
});

const header = find("header");
const menu = find(".menu-toggle");
function closeNavigation() {
    menu.setAttribute("aria-expanded", "false");
}
menu.addEventListener("click", () => {
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
});
document.addEventListener("click", event => {
    if (!event.target.closest(".menu-toggle, #site-nav .motion-control")) closeNavigation();
});
header.addEventListener("focusout", event => {
    if (!event.relatedTarget?.closest("#site-nav, .menu-toggle")) closeNavigation();
});
find("#filter").addEventListener("input", renderCategories);
find("#account-toggle").addEventListener("click", () => toggleMenu(find("#account-menu").hidden));
userForm.querySelectorAll("[data-password]").forEach(button => {
    button.addEventListener("click", () => setPasswordVisible(button, button.parentElement.querySelector("input").type === "password"));
});
userForm.addEventListener("input", () => {
    const repeat = userForm.elements.confirmPassword;
    if (repeat?.hasAttribute("aria-invalid") && repeat.value === userForm.elements.password.value) {
        repeat.removeAttribute("aria-invalid");
        showError(auth);
    }
});
auth.addEventListener("close", () => userForm.reset());
for (const dialog of document.querySelectorAll("dialog")) {
    dialog.addEventListener("cancel", event => {
        if (dialog.ariaBusy === "true") event.preventDefault();
    });
}

document.addEventListener("click", event => {
    if (!event.target.closest("#account-toggle")) toggleMenu(false);
    const button = event.target.closest("button");
    if (!button) return;
    const { action, auth: mode, id } = button.dataset;
    if (button.hasAttribute("data-close")) button.closest("dialog").close();
    if (mode) openAuth(mode);
    switch (action) {
        case "filter": toggleCategory(Number(id)); break;
        case "clear-movie-filter": activeMovieFilter = null; updateSelection(); break;
        case "all-categories": resetFilters(activeMovieFilter); break;
        case "all": resetFilters(); break;
        case "random": pickCategories(); break;
        case "select": openCategory(Number(id), false); break;
        case "edit":
            if (categoryDialog.open && session?.admin) displayCategory(true);
            else openCategory(Number(id), true);
            break;
        case "new": openCategory(-1, true); break;
        case "delete": {
            const category = categories.find(c => c.categoryID === Number(id));
            if (category) confirmAction(category);
            break;
        }
        case "profile": openProfile(); break;
        case "search": globalSearch.open(); break;
        case "filters": filterDialog.showModal(); break;
        case "show-movies": showMovies(); break;
        case "logout": confirmAction(); break;
        case "retry": loadCategories(); break;
        case "reload-movies": catalog.load(); break;
        case "reset": find("#filter").value = ""; renderCategories(); break;
    }
});

window.addEventListener("session-expired", () => {
    clearSession();
    notify("Oturumunuz sona erdi. Lütfen yeniden giriş yapın.");
});
window.addEventListener("hashchange", route);
window.addEventListener("keydown", event => {
    if (event.key === "Escape") toggleMenu(false);
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
        closeNavigation();
        menu.focus();
    }
    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !find("dialog[open]") && !event.target.closest("input, textarea, select, [contenteditable]")) {
        event.preventDefault();
        if (!find("#admin").hidden) find("#admin section:not([hidden]) .search input")?.focus();
        else globalSearch.open();
    }
});
setInterval(() => {
    if (session && session.expires <= Date.now()) window.dispatchEvent(new Event("session-expired"));
}, 30000);

updateHeader();
route();
loadCategories();
catalog.load();

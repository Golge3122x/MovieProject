import { actorProfile } from "../catalog/actors.js";
import { setPortrait } from "../catalog/portrait.js";
import { searchKey } from "../catalog/search-rank.js";
import { askRemove } from "../core/confirmation.js";
import { createPager } from "../core/pager.js";
import { session } from "../core/session.js";
import { find, icon, notify, onSubmit, showError, retry } from "../core/ui.js";
import * as actorsService from "../services/actors.js";
import { validImage } from "./uploads.js";

export function createActorsPanel() {
    const panel = find("#actors-panel");
    const filter = find("#actor-filter");
    const status = find("#actor-status");
    const list = find("#actor-directory");
    const pages = find("#actor-pages");
    const pager = createPager(pages, (page) => {
        pager.setPage(page);
        render();
        panel.scrollIntoView();
    });
    const editor = find("#actor-editor");
    const form = find("#actor-form");
    const fields = form.elements;
    const file = find("#actor-photo");
    const remove = find("#remove-portrait");
    const select = createCastPicker(() => openEditor());
    const today = new Date();
    fields.birthDate.max = new Date(today - today.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
    let actors = [];
    let counts = new Map();
    let revision = 0;
    let editing;
    let photoPath;
    let preview;

    function card(actor) {
        const item = find("#actor-card").content.firstElementChild.cloneNode(true);
        const total = counts.get(actor.actorID) || 0;
        setPortrait(item.querySelector(".portrait"), actor);
        item.querySelector("strong").textContent = actor.fullName;
        item.querySelector("small").textContent = total ? total + " film" : "Henüz filmi yok";
        item.querySelector(".actor-summary").addEventListener("click", () =>
            actorProfile.openProfile(actor)
        );
        item.querySelector(".edit-actor").addEventListener("click", async (event) => {
            const button = event.currentTarget;
            button.disabled = true;
            const current = revision;
            try {
                const details = await actorsService.detail(actor.actorID);
                if (current === revision && !editor.open) openEditor(details);
            } catch (error) {
                notify(error.message);
            } finally {
                button.disabled = false;
            }
        });
        item.querySelector(".delete-actor").addEventListener("click", () => {
            askRemove(
                "Oyuncuyu sil",
                actor.fullName +
                    " adlı oyuncunun profili ve tüm filmlerle bağlantıları silinecek. Filmler korunacak.",
                async () => {
                    await actorsService.deleteActor(actor.actorID);
                    notify("Oyuncu silindi.");
                    await load();
                }
            );
        });
        return item;
    }

    function render() {
        const query = searchKey(filter.value);
        const matches = actors.filter((actor) => searchKey(actor.fullName).includes(query));
        find("#actor-count").textContent = actors.length;
        const emptyMessage = query
            ? "Bu isimde oyuncu bulunamadı."
            : "Henüz oyuncu yok. Bir profil oluşturduğunda onu birden fazla filmin kadrosuna ekleyebilirsin.";
        status.textContent = matches.length ? "" : emptyMessage;
        list.replaceChildren(...pager.slice(matches).map(card));
    }

    async function load() {
        const current = ++revision;
        list.replaceChildren();
        pages.hidden = true;
        filter.disabled = true;
        status.textContent = "Oyuncular yükleniyor…";
        try {
            const [people, roles] = await Promise.all([actorsService.list(), actorsService.cast()]);
            if (current !== revision) return;
            actors = people.sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
            counts = new Map();
            for (const { actorID } of roles) counts.set(actorID, (counts.get(actorID) || 0) + 1);
            filter.disabled = false;
            render();
        } catch {
            if (current === revision) retry(status, "Oyuncu listesi yüklenemedi.", load, "link");
        }
    }

    function refreshPortrait() {
        const fullName = (fields.firstName.value + " " + fields.lastName.value).trim();
        setPortrait(find("#choose-portrait .portrait"), { fullName, photoPath }, preview);
        remove.hidden = !(preview || photoPath);
        find("#choose-portrait strong").textContent = remove.hidden
            ? "Fotoğraf seç"
            : "Fotoğrafı değiştir";
    }

    function releasePreview() {
        if (preview) URL.revokeObjectURL(preview);
        preview = null;
    }

    function openEditor(actor) {
        if (!session?.admin) return;
        form.reset();
        releasePreview();
        editing = actor?.actorID ?? -1;
        photoPath = actor?.photoPath || "";
        fields.firstName.value = actor?.firstName || "";
        fields.lastName.value = actor?.lastName || "";
        fields.birthDate.value = actor?.birthDate?.slice(0, 10) || "";
        fields.biography.value = actor?.biography || "";
        find("#actor-editor-title").textContent = actor ? "Oyuncuyu düzenle" : "Oyuncu ekle";
        showError(editor);
        refreshPortrait();
        editor.showModal();
        fields.firstName.focus();
    }

    find("#choose-portrait").addEventListener("click", () => file.click());
    file.addEventListener("change", () => {
        const photo = file.files[0];
        releasePreview();
        showError(editor);
        if (photo && !validImage(photo)) {
            file.value = "";
            showError(editor, "En fazla 5 MB boyutunda JPG, PNG veya WebP dosyası seç.");
        } else if (photo) {
            preview = URL.createObjectURL(photo);
        }
        refreshPortrait();
    });
    remove.addEventListener("click", () => {
        releasePreview();
        photoPath = file.value = "";
        showError(editor);
        refreshPortrait();
    });
    for (const field of [fields.firstName, fields.lastName]) {
        field.addEventListener("input", () => {
            if (!preview && !photoPath) refreshPortrait();
        });
    }
    editor.addEventListener("close", releasePreview);
    onSubmit(form, async (data) => {
        if (!session?.admin) return;
        const actor = {
            actorId: editing,
            firstName: data.get("firstName").trim(),
            lastName: data.get("lastName").trim(),
            birthDate: data.get("birthDate") || null,
            biography: data.get("biography").trim(),
            photoPath
        };
        const result = await actorsService.save(actor, file.files[0]);
        editor.close();
        if (select.isOpen()) {
            await select.load(result.result);
        } else {
            filter.value = "";
            notify(editing < 0 ? "Oyuncu eklendi." : "Oyuncu güncellendi.");
            await load();
        }
    });
    find("#new-actor").addEventListener("click", () => openEditor());
    filter.addEventListener("input", () => {
        pager.setPage(1);
        render();
    });

    function setVisible(visible) {
        panel.hidden = !visible;
        editor.close();
        find("#actor-picker").close();
        if (visible) load();
        else ++revision;
    }
    return { setVisible, loadRoles: select.loadRoles, getRoles: select.getRoles };
}

function createCastPicker(createActor) {
    const dialog = find("#actor-picker");
    const search = find("#actor-query");
    const options = find("#actor-options");
    const apply = find("#apply-actors");
    const choose = find("#pick-actors");
    const list = find("#role-list");
    const note = find("#role-note");
    let people = [];
    let roles = new Map();
    let draft;
    let roleRequest = 0;
    let pickerRequest = 0;

    function renderRoles() {
        find("#role-count").textContent = roles.size || "";
        note.textContent = roles.size
            ? "Karakter adlarını bu film için düzenleyebilirsin."
            : "Kayıtlı oyuncuları seçip bu filmdeki karakterlerini yazabilirsin.";
        list.replaceChildren();
        for (const [id, actor] of roles) {
            const row = document.createElement("div");
            const photo = document.createElement("span");
            photo.className = "portrait";
            setPortrait(photo, actor);
            const name = document.createElement("strong");
            name.textContent = actor.fullName;
            const label = document.createElement("label");
            const input = document.createElement("input");
            input.placeholder = "Karakter adı";
            input.maxLength = 100;
            input.value = actor.characterName || "";
            input.addEventListener("input", () => (actor.characterName = input.value));
            label.append(actor.fullName + " için karakter adı", input);
            const remove = document.createElement("button");
            remove.type = "button";
            const text = document.createElement("span");
            text.className = "visually-hidden";
            text.textContent = actor.fullName + " adlı oyuncuyu kadrodan çıkar";
            remove.append(icon("close"), text);
            remove.addEventListener("click", () => {
                roles.delete(id);
                renderRoles();
                choose.focus({ preventScroll: true });
            });
            row.append(photo, name, label, remove);
            list.append(row);
        }
    }

    async function loadRoles(movieID) {
        const request = ++roleRequest;
        roles = null;
        list.replaceChildren();
        find("#role-count").textContent = "";
        choose.disabled = true;
        note.textContent = "Kadro yükleniyor…";
        try {
            const rows = movieID < 0 ? [] : await actorsService.cast(movieID);
            if (request !== roleRequest) return;
            roles = new Map(rows.map((row) => [row.actorID, row]));
            choose.disabled = false;
            renderRoles();
        } catch {
            if (request === roleRequest)
                retry(
                    note,
                    "Kadro yüklenemedi. Mevcut kadro korunacak.",
                    () => loadRoles(movieID),
                    "link"
                );
        }
    }

    function updateCount() {
        apply.textContent = draft.size ? "Uygula (" + draft.size + ")" : "Uygula";
    }

    function renderOptions() {
        const query = searchKey(search.value);
        const matches = people.filter((person) => searchKey(person.fullName).includes(query));
        options.replaceChildren();
        let next = 0;
        const more = document.createElement("button");
        more.type = "button";
        more.className = "link";
        more.textContent = "Daha fazla göster";
        more.addEventListener("click", appendPage);
        function appendPage() {
            const page = matches.slice(next, next + 36);
            more.remove();
            for (const actor of page) options.append(option(actor));
            if (next) options.children[next].querySelector("input").focus();
            next += page.length;
            if (next < matches.length) options.append(more);
        }
        appendPage();
        if (!matches.length)
            options.textContent = query
                ? "Eşleşen oyuncu bulunamadı."
                : "Kayıtlı oyuncu yok. Yeni oyuncu oluşturarak başlayabilirsin.";
        options.scrollTop = 0;
        updateCount();
    }

    function option(actor) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = draft.has(actor.actorID);
        input.addEventListener("change", () => {
            if (input.checked) draft.set(actor.actorID, roles.get(actor.actorID) || actor);
            else draft.delete(actor.actorID);
            updateCount();
        });
        const photo = document.createElement("span");
        photo.className = "portrait";
        setPortrait(photo, actor);
        const name = document.createElement("span");
        name.textContent = actor.fullName;
        label.append(photo, name, input);
        return label;
    }

    async function load(createdID) {
        const request = ++pickerRequest;
        search.value = "";
        search.disabled = apply.disabled = true;
        options.textContent = "Oyuncular yükleniyor…";
        try {
            const result = await actorsService.list();
            if (request !== pickerRequest || !dialog.open) return;
            people = result.sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
            const created = people.find((person) => person.actorID === createdID);
            if (created) {
                draft.set(createdID, created);
                people.splice(people.indexOf(created), 1);
                people.unshift(created);
            }
            search.disabled = apply.disabled = false;
            renderOptions();
            if (created) options.querySelector("input").focus();
            else search.focus();
        } catch {
            if (request === pickerRequest)
                retry(options, "Oyuncular yüklenemedi.", () => load(createdID), "link");
        }
    }

    choose.addEventListener("click", () => {
        if (!roles) return;
        // Vazgeçildiğinde film formundaki seçimler aynen kalır.
        draft = new Map(roles);
        dialog.showModal();
        load();
    });
    find("#create-from-picker").addEventListener("click", createActor);
    search.addEventListener("input", renderOptions);
    apply.addEventListener("click", () => {
        roles = draft;
        dialog.close();
        renderRoles();
    });

    function getRoles() {
        // Yükleme hatası ile bilinçli olarak boşaltılmış bir kadroyu ayır.
        if (!roles) return undefined;
        return Array.from(roles.values(), (actor) => ({
            actorID: actor.actorID,
            characterName: actor.characterName?.trim() || ""
        }));
    }

    return { loadRoles, getRoles, load, isOpen: () => dialog.open };
}

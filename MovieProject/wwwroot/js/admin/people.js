import { personProfile } from "../catalog/people.js";
import { setPortrait } from "../catalog/portrait.js";
import { searchKey } from "../catalog/search-rank.js";
import { askRemove } from "../core/confirmation.js";
import { createPager } from "../core/pager.js";
import { session } from "../core/session.js";
import { find, icon, notify, onSubmit, showError, retry } from "../core/ui.js";
import * as actorsService from "../services/actors.js";
import * as directorsService from "../services/directors.js";
import { validImage } from "./uploads.js";

export function createActorsPanel() {
    return createPeoplePanel({
        kind: "actor",
        title: "Oyuncu",
        object: "Oyuncuyu",
        service: actorsService,
        removePerson: actorsService.deleteActor,
        connections: actorsService.cast
    });
}

export function createDirectorsPanel() {
    return createPeoplePanel({
        kind: "director",
        title: "Yönetmen",
        object: "Yönetmeni",
        service: directorsService,
        removePerson: directorsService.deleteDirector,
        connections: directorsService.forMovie
    });
}

function createPeoplePanel({ kind, title, object, service, removePerson, connections }) {
    const idKey = kind + "ID";
    const label = title.toLocaleLowerCase("tr");
    const element = (suffix) => find("#" + kind + suffix);
    const panel = element("s-panel");
    const filter = element("-filter");
    const status = element("-status");
    const list = element("-directory");
    const pages = element("-pages");
    const pager = createPager(pages, (page) => {
        pager.setPage(page);
        render();
        panel.scrollIntoView();
    });
    const editor = element("-editor");
    const form = element("-form");
    const fields = form.elements;
    const file = element("-photo");
    const remove = editor.querySelector(".remove-portrait");
    const choosePhoto = editor.querySelector(".choose-portrait");
    const select = createPicker({ kind, title, idKey, element, service, connections }, () =>
        openEditor()
    );
    const today = new Date();
    fields.birthDate.max = new Date(today - today.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
    let profiles = [];
    let counts = new Map();
    let revision = 0;
    let editing;
    let photoPath;
    let preview;

    function card(person) {
        const item = element("-card").content.firstElementChild.cloneNode(true);
        const total = counts.get(person[idKey]) || 0;
        setPortrait(item.querySelector(".portrait"), person);
        item.querySelector("strong").textContent = person.fullName;
        item.querySelector("small").textContent = total ? total + " içerik" : "Henüz içerik yok";
        item.querySelector(".actor-summary").addEventListener("click", () =>
            personProfile.openProfile(person)
        );
        item.querySelector(".edit-actor").addEventListener("click", async (event) => {
            const button = event.currentTarget;
            button.disabled = true;
            const current = revision;
            try {
                const details = await service.detail(person[idKey]);
                if (current === revision && !editor.open) openEditor(details);
            } catch (error) {
                notify(error.message);
            } finally {
                button.disabled = false;
            }
        });
        item.querySelector(".delete-actor").addEventListener("click", () => {
            askRemove(
                object + " sil",
                person.fullName + " profili ve tüm içerik bağlantıları silinecek.",
                async () => {
                    await removePerson(person[idKey]);
                    notify(title + " silindi.");
                    await load();
                }
            );
        });
        return item;
    }

    function render() {
        const query = searchKey(filter.value);
        const matches = profiles.filter((person) => searchKey(person.fullName).includes(query));
        element("-count").textContent = profiles.length;
        const emptyMessage = query
            ? `Bu isimde ${label} bulunamadı.`
            : `Henüz ${label} yok. İlk profili ekleyerek başlayabilirsin.`;
        status.textContent = matches.length ? "" : emptyMessage;
        list.replaceChildren(...pager.slice(matches).map(card));
    }

    async function load() {
        const current = ++revision;
        list.replaceChildren();
        pages.hidden = true;
        filter.disabled = true;
        status.textContent = title + " listesi yükleniyor…";
        try {
            const [people, selection] = await Promise.all([service.list(), connections()]);
            if (current !== revision) return;
            profiles = people.sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
            counts = new Map();
            for (const row of selection) {
                const id = row[idKey];
                counts.set(id, (counts.get(id) || 0) + 1);
            }
            filter.disabled = false;
            render();
        } catch {
            if (current === revision) retry(status, title + " listesi yüklenemedi.", load, "link");
        }
    }

    function refreshPortrait() {
        const fullName = (fields.firstName.value + " " + fields.lastName.value).trim();
        setPortrait(choosePhoto.querySelector(".portrait"), { fullName, photoPath }, preview);
        remove.hidden = !(preview || photoPath);
        choosePhoto.querySelector("strong").textContent = remove.hidden
            ? "Fotoğraf seç"
            : "Fotoğrafı değiştir";
    }

    function releasePreview() {
        if (preview) URL.revokeObjectURL(preview);
        preview = null;
    }

    function openEditor(person) {
        if (!session?.admin) return;
        form.reset();
        releasePreview();
        editing = person?.[idKey] ?? -1;
        photoPath = person?.photoPath || "";
        fields.firstName.value = person?.firstName || "";
        fields.lastName.value = person?.lastName || "";
        fields.birthDate.value = person?.birthDate?.slice(0, 10) || "";
        fields.biography.value = person?.biography || "";
        element("-editor-title").textContent = person ? object + " düzenle" : title + " ekle";
        showError(editor);
        refreshPortrait();
        editor.showModal();
        fields.firstName.focus();
    }

    choosePhoto.addEventListener("click", () => file.click());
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
        const person = {
            [idKey]: editing,
            firstName: data.get("firstName").trim(),
            lastName: data.get("lastName").trim(),
            birthDate: data.get("birthDate") || null,
            biography: data.get("biography").trim(),
            photoPath
        };
        const result = await service.save(person, file.files[0]);
        editor.close();
        if (select.isOpen()) {
            await select.load(result.result);
        } else {
            filter.value = "";
            notify(title + (editing < 0 ? " eklendi." : " güncellendi."));
            await load();
        }
    });
    find("#new-" + kind).addEventListener("click", () => openEditor());
    filter.addEventListener("input", () => {
        pager.setPage(1);
        render();
    });

    function setVisible(visible) {
        panel.hidden = !visible;
        editor.close();
        element("-picker").close();
        if (visible) load();
        else ++revision;
    }
    return { setVisible, loadSelection: select.loadSelection, getSelection: select.getSelection };
}

function createPicker({ kind, title, idKey, element, service, connections }, createPerson) {
    const directors = kind === "director";
    const group = directors ? "Yönetmenler" : "Kadro";
    const emptyNote = directors
        ? "Bir veya birden fazla yönetmen seçebilirsin."
        : "Oyuncuları seçtikten sonra karakter adlarını yazabilirsin.";
    const dialog = element("-picker");
    const search = element("-query");
    const options = element("-options");
    const apply = find("#apply-" + kind + "s");
    const choose = find("#pick-" + kind + "s");
    const list = find(directors ? "#credit-list" : "#role-list");
    const note = find(directors ? "#credit-note" : "#cast-note");
    let people = [];
    let selection = new Map();
    let draft;
    let roleRequest = 0;
    let pickerRequest = 0;

    function renderSelection() {
        find(directors ? "#credit-count" : "#role-count").textContent = selection.size || "";
        note.textContent = selection.size ? "" : emptyNote;
        list.replaceChildren();
        for (const [id, person] of selection) {
            const row = document.createElement("div");
            const photo = document.createElement("span");
            photo.className = "portrait";
            setPortrait(photo, person);
            const name = document.createElement("strong");
            name.textContent = person.fullName;
            row.append(photo, name);
            if (!directors) {
                const label = document.createElement("label");
                const input = document.createElement("input");
                input.placeholder = "Karakter adı";
                input.maxLength = 100;
                input.value = person.characterName || "";
                input.addEventListener("input", () => (person.characterName = input.value));
                label.append(person.fullName + " için karakter adı", input);
                row.append(label);
            }
            const remove = document.createElement("button");
            remove.type = "button";
            const text = document.createElement("span");
            text.className = "visually-hidden";
            text.textContent = person.fullName + " seçimini kaldır";
            remove.append(icon("close"), text);
            remove.addEventListener("click", () => {
                selection.delete(id);
                renderSelection();
                choose.focus({ preventScroll: true });
            });
            row.append(remove);
            list.append(row);
        }
    }

    async function loadSelection(movieID) {
        const request = ++roleRequest;
        selection = null;
        list.replaceChildren();
        find(directors ? "#credit-count" : "#role-count").textContent = "";
        choose.disabled = true;
        note.textContent = group + " yükleniyor…";
        try {
            const rows = movieID < 0 ? [] : await connections(movieID);
            if (request !== roleRequest) return;
            selection = new Map(rows.map((row) => [row[idKey], row]));
            choose.disabled = false;
            renderSelection();
        } catch {
            if (request === roleRequest)
                retry(
                    note,
                    group + " yüklenemedi. Mevcut seçimler korunacak.",
                    () => loadSelection(movieID),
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
            for (const person of page) options.append(option(person));
            if (next) options.children[next].querySelector("input").focus();
            next += page.length;
            if (next < matches.length) options.append(more);
        }
        appendPage();
        if (!matches.length)
            options.textContent = query
                ? "Bu isimde bir kayıt bulunamadı."
                : "Henüz kayıt yok. Yeni bir profil oluşturabilirsin.";
        options.scrollTop = 0;
        updateCount();
    }

    function option(person) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = draft.has(person[idKey]);
        input.addEventListener("change", () => {
            if (input.checked) draft.set(person[idKey], selection.get(person[idKey]) || person);
            else draft.delete(person[idKey]);
            updateCount();
        });
        const photo = document.createElement("span");
        photo.className = "portrait";
        setPortrait(photo, person);
        const name = document.createElement("span");
        name.textContent = person.fullName;
        label.append(photo, name, input);
        return label;
    }

    async function load(createdID) {
        const request = ++pickerRequest;
        search.value = "";
        search.disabled = apply.disabled = true;
        options.textContent = title + " listesi yükleniyor…";
        try {
            const result = await service.list();
            if (request !== pickerRequest || !dialog.open) return;
            people = result.sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
            const created = people.find((person) => person[idKey] === createdID);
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
                retry(options, group + " yüklenemedi.", () => load(createdID), "link");
        }
    }

    choose.addEventListener("click", () => {
        if (!selection) return;
        // Vazgeçildiğinde film formundaki seçimler aynen kalır.
        draft = new Map(selection);
        dialog.showModal();
        load();
    });
    dialog.querySelector(".create-from-picker").addEventListener("click", createPerson);
    search.addEventListener("input", renderOptions);
    apply.addEventListener("click", () => {
        selection = draft;
        dialog.close();
        renderSelection();
    });

    function getSelection() {
        // Yükleme hatası ile bilinçli olarak boşaltılmış bir kadroyu ayır.
        if (!selection) return undefined;
        if (directors) return [...selection.keys()];
        return Array.from(selection.values(), (person) => ({
            actorID: person[idKey],
            characterName: person.characterName?.trim() || ""
        }));
    }

    return { loadSelection, getSelection, load, isOpen: () => dialog.open };
}

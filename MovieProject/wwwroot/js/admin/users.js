import { clearSession, profileFields, updateSessionName } from "../account.js";
import { searchKey } from "../catalog/search-rank.js";
import { session } from "../core/session.js";
import { find, notify, onSubmit, setBusy, showError } from "../core/ui.js";
import * as usersService from "../services/users.js";

export function createUserPanel() {
    const panel = find("#users-panel");
    const search = find("#user-filter");
    const roles = find("#role-filter");
    const sort = find("#user-sort");
    const list = find("#user-list");
    const table = list.querySelector("table");
    const body = table.querySelector("tbody");
    const state = find("#user-state");
    const refresh = find("#users-refresh");
    const count = find("#user-count");
    const details = find("#user-info");
    const confirm = find("#user-delete");
    const editForm = find("#admin-user-form");
    const roleField = editForm.elements.roleID;
    const roleNote = find("#role-note");
    let editing = null;
    const dateFormat = new Intl.DateTimeFormat("tr-TR", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
    let users = [];
    let revision = 0;
    let deleting = null;

    function displayName(user) {
        return (
            user.fullName?.trim() ||
            [user.firstName, user.lastName].filter(Boolean).join(" ") ||
            user.userName
        );
    }

    function populate(container, user) {
        const name = displayName(user);
        const self = session.id === user.userID;
        const date = new Date(user.createDate);
        container.querySelector(".full-name").textContent = name;
        container.querySelector(".handle").textContent = "@" + user.userName + (self ? " · Siz" : "");
        container.querySelector(".avatar").textContent = name
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join("")
            .toLocaleUpperCase("tr");
        container.querySelector(".user-email").textContent = user.email;
        container.querySelector(".joined").textContent =
            user.createDate && !isNaN(date) ? dateFormat.format(date) : "—";
        const role = container.querySelector(".user-role");
        role.textContent = user.roleID ? "Yönetici" : "Üye";
        role.classList.toggle("is-admin", user.roleID);
        container.querySelector('[data-user-action="delete"]').hidden = self;
        for (const button of container.querySelectorAll("[data-user-action]")) {
            button.dataset.id = user.userID;
        }
    }

    function showState(message, label, action) {
        body.replaceChildren();
        table.hidden = true;
        state.hidden = false;
        state.textContent = message;
        if (label) {
            const button = document.createElement("button");
            button.className = "secondary";
            button.textContent = label;
            button.addEventListener("click", action);
            state.append(button);
        }
    }

    function resetFilters() {
        search.value = "";
        roles.elements[0].checked = true;
        render();
    }

    function render() {
        const query = searchKey(search.value);
        const role = roles.querySelector("input:checked").value;
        const found = users.filter((user) =>
            [displayName(user), user.userName, user.email].some((field) =>
                searchKey(field || "").includes(query)
            )
        );
        const admins = found.filter((user) => user.roleID).length;
        const totals = { "": found.length, admin: admins, member: found.length - admins };
        for (const field of roles.elements) field.nextElementSibling.textContent = totals[field.value];
        const matches = role ? found.filter((user) => user.roleID === (role === "admin")) : found;
        count.textContent = query || role ? matches.length + " / " + users.length : users.length;
        if (!users.length) return showState("Aktif kullanıcı bulunamadı.");
        if (!matches.length)
            return showState("Aramanızla eşleşen kullanıcı yok.", "Filtreleri temizle", resetFilters);
        const order = sort.value;
        if (order === "asc" || order === "desc") {
            matches.sort(
                (a, b) => displayName(a).localeCompare(displayName(b), "tr") * (order === "asc" ? 1 : -1)
            );
        } else {
            matches.sort((a, b) => {
                const first = Date.parse(a.createDate),
                    second = Date.parse(b.createDate);
                if (isNaN(first) || isNaN(second)) return isNaN(first) - isNaN(second);
                return order === "new" ? second - first : first - second;
            });
        }
        const template = find("#user-row").content.firstElementChild;
        const rows = document.createDocumentFragment();
        for (const user of matches) {
            const row = template.cloneNode(true);
            populate(row, user);
            rows.append(row);
        }
        body.replaceChildren(rows);
        state.hidden = true;
        table.hidden = false;
    }

    async function reload() {
        if (!session?.admin || panel.hidden) return;
        const request = ++revision;
        refresh.disabled = search.disabled = roles.disabled = sort.disabled = true;
        list.setAttribute("aria-busy", "true");
        count.textContent = "";
        for (const field of roles.elements) field.nextElementSibling.textContent = "";
        showState("Kullanıcılar yükleniyor…");
        try {
            const data = await usersService.list();
            if (request !== revision) return;
            users = data;
            render();
            search.disabled = roles.disabled = sort.disabled = false;
        } catch (error) {
            if (request !== revision) return;
            users = [];
            showState(error.message, "Tekrar dene", reload);
        } finally {
            if (request === revision) {
                refresh.disabled = false;
                list.setAttribute("aria-busy", "false");
            }
        }
    }

    function setVisible(visible) {
        panel.hidden = !visible;
        if (visible) {
            reload();
            return;
        }
        revision++;
        users = [];
        deleting = null;
        details.close();
        confirm.close();
        search.value = "";
        roles.elements[0].checked = true;
        for (const field of roles.elements) field.nextElementSibling.textContent = "";
        body.replaceChildren();
        count.textContent = "";
        state.replaceChildren();
        confirm.querySelector(".question").textContent = "";
        details
            .querySelectorAll(".avatar, .full-name, .handle, dd:not(:has(span)), .user-role")
            .forEach((field) => (field.textContent = ""));
    }

    function describeRole() {
        const admin = roleField.value === "admin";
        let message = "";
        if (roleField.disabled) message = "Son aktif yöneticinin rolü değiştirilemez.";
        else if (admin !== editing.roleID) {
            if (editing.userID === session.id)
                message = "Üye rolüne geçersen yönetim yetkin kaldırılacak ve oturumun kapanacak.";
            else if (admin)
                message =
                    "Bu kullanıcı yeniden giriş yaptığında kullanıcıları ve kategorileri yönetebilir.";
            else message = "Bu kullanıcının yönetim yetkileri kaldırılacak.";
        }
        roleNote.textContent = message;
        roleNote.hidden = !message;
    }

    function showEdit(user) {
        editing = user;
        showError(details);
        find("#user-info-title").textContent = "Kullanıcıyı düzenle";
        details.querySelector(".user-data").hidden = true;
        for (const input of editForm.querySelectorAll("input")) input.value = user[input.name];
        roleField.value = user.roleID ? "admin" : "member";
        roleField.disabled =
            session.id === user.userID &&
            !users.some((other) => other.roleID && other.userID !== user.userID);
        describeRole();
        editForm.hidden = false;
        editForm.elements.firstName.focus();
    }

    async function showDetails(record, edit = false) {
        const request = revision;
        const content = details.querySelector(".user-data");
        const status = details.querySelector(".user-load-state");
        find("#user-info-title").textContent = edit ? "Kullanıcıyı düzenle" : "Kullanıcı detayları";
        editForm.hidden = true;
        status.textContent = "Kullanıcı bilgileri yükleniyor…";
        content.hidden = true;
        details.showModal();
        setBusy(details, true);
        try {
            const user = await usersService.detail(record.userID);
            if (request !== revision) return;
            if (user?.userID !== record.userID) throw new Error("Kullanıcı kaydı bulunamadı.");
            status.textContent = "";
            if (edit) return showEdit(user);
            populate(content, { ...user, createDate: record.createDate });
            content.querySelector(".user-id").textContent = user.userID;
            content.hidden = false;
        } catch (error) {
            if (request === revision) status.textContent = error.message;
        } finally {
            if (request === revision) setBusy(details, false);
        }
    }

    roleField.addEventListener("change", describeRole);
    details.addEventListener("close", () => {
        editForm.reset();
        editForm.hidden = true;
        editing = null;
    });

    onSubmit(editForm, async (data) => {
        if (!session?.admin || !editing || panel.hidden) return;
        const request = revision;
        const user = editing;
        const fields = profileFields(data);
        const admin = roleField.value === "admin";
        if (!roleField.disabled && admin !== user.roleID) fields.roleID = admin;
        await usersService.update(user.userID, fields);
        if (request !== revision || !session?.admin) return;
        details.close();
        if (user.userID === session.id) {
            if (fields.roleID === false) {
                clearSession();
                notify("Rolün üye olarak güncellendi. Lütfen yeniden giriş yap.");
                return;
            }
            updateSessionName(fields.userName);
        }
        notify("@" + fields.userName + " bilgileri güncellendi.");
        await reload();
    });

    function askDelete(user) {
        if (user.userID === session.id) return;
        details.close();
        deleting = user;
        showError(confirm);
        confirm.querySelector(".question").textContent =
            displayName(user) +
            " (@" +
            user.userName +
            ") hesabı pasife alınacak. Kullanıcı giriş yapamayacak ve aktif kullanıcı listesinden kaldırılacak.";
        confirm.showModal();
    }

    onSubmit(confirm.querySelector("form"), async () => {
        if (!session?.admin || !deleting || deleting.userID === session.id) return;
        const request = revision;
        const user = deleting;
        await usersService.deleteUser(user.userID);
        if (request !== revision) return;
        confirm.close();
        notify("@" + user.userName + " hesabı pasife alındı.");
        await reload();
    });

    confirm.addEventListener("close", () => {
        deleting = null;
    });
    search.addEventListener("input", render);
    roles.addEventListener("change", render);
    sort.addEventListener("change", render);
    refresh.addEventListener("click", reload);
    panel.addEventListener("click", (event) => {
        const button = event.target.closest("[data-user-action]");
        if (!button || panel.hidden || !session?.admin) return;
        const user = users.find((item) => item.userID === Number(button.dataset.id));
        if (!user) return;
        if (button.dataset.userAction === "details") showDetails(user);
        else if (button.dataset.userAction === "edit") showDetails(user, true);
        else if (button.dataset.userAction === "delete") askDelete(user);
    });

    return { setVisible, reload };
}

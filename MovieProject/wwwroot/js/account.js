import { endSession, renameSession, session, startSession } from "./core/session.js";
import { find, notify, onSubmit, setBusy, showError } from "./core/ui.js";
import * as accountService from "./services/account.js";
import * as usersService from "./services/users.js";

const auth = find("#auth");
const userForm = find("#user-form");
const authMessage = document.createElement("p");
authMessage.id = "auth-message";
authMessage.setAttribute("role", "status");
userForm.before(authMessage);
const profileDialog = find("#profile");
const profileForm = find("#profile-form");
const confirmDialog = find("#confirm");
const confirmForm = find("#confirm-form");
let authMode;

export function toggleMenu(open) {
    find("#account-menu").hidden = !open;
    find("#account-toggle").setAttribute("aria-expanded", String(open));
}

export function updateHeader() {
    toggleMenu(false);
    find("#guest").hidden = !!session;
    find("#account").hidden = !session;
    find("#profile-collection").hidden = !session;
    find("#admin-link").hidden = !session?.admin;
    find(".avatar").textContent = session?.username.slice(0, 1).toLocaleUpperCase("tr") ?? "";
    find(".username").textContent = session?.username ?? "";
    window.dispatchEvent(new Event("session-changed"));
}

export function clearSession() {
    endSession();
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    updateHeader();
    window.dispatchEvent(new Event("session-ended"));
}

function setPasswordVisible(button, visible) {
    const input = button.parentElement.querySelector("input");
    input.type = visible ? "text" : "password";
    button.querySelector("use").setAttribute("href", visible ? "#eye-off" : "#eye");
    button.querySelector(".visually-hidden").textContent = visible ? "Şifreyi gizle" : "Şifreyi göster";
}

export function openAuth(mode) {
    authMode = mode;
    const login = mode === "login";
    userForm.reset();
    userForm.querySelectorAll("[data-password]").forEach((button) => setPasswordVisible(button, false));
    userForm.elements.confirmPassword?.removeAttribute("aria-invalid");
    showError(auth);
    authMessage.textContent = "";
    for (const group of userForm.querySelectorAll("[data-details]")) {
        group.hidden = login;
        group.querySelectorAll("input").forEach((input) => (input.disabled = login));
    }
    find("#auth-title").textContent = login ? "Giriş yap" : "Kaydol";
    find("#username-label").textContent = login ? "Kullanıcı adı veya e-posta" : "Kullanıcı adı";
    userForm.elements.password.autocomplete = login ? "current-password" : "new-password";
    find("#user-form [type=submit]").textContent = find("#auth-title").textContent;
    find(".alternate span").textContent = login ? "Hesabın yok mu?" : "Zaten hesabın var mı?";
    find(".alternate button").textContent = login ? "Kaydol" : "Giriş yap";
    find(".alternate button").dataset.auth = login ? "register" : "login";
    if (!auth.open) auth.showModal();
    userForm.querySelector("input:enabled").focus();
}

export function profileFields(data) {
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

onSubmit(userForm, async (data) => {
    const name = data.get("userName").trim();
    const password = data.get("password");
    if (authMode === "login") {
        const tokens = await accountService.login(name, password);
        startSession(tokens);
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
    await accountService.register({ ...profileFields(data), password });
    openAuth("login");
    userForm.elements.userName.value = name;
    userForm.elements.password.focus();
    authMessage.textContent = "Hesabınız oluşturuldu. Giriş yapabilirsiniz.";
});

export async function openProfile() {
    if (!session) return;
    profileForm.reset();
    showError(profileDialog);
    find("#profile .avatar").textContent = session.username.slice(0, 1).toLocaleUpperCase("tr");
    find(".profile-name").textContent = session.username;
    profileDialog.showModal();
    setBusy(profileDialog, true);
    const fields = [...profileForm.querySelectorAll("input")];
    fields.forEach((input) => (input.disabled = true));
    try {
        const user = await usersService.detail(session.id);
        for (const input of fields) input.value = user[input.name] ?? "";
        find(".profile-name").textContent = user.firstName + " " + user.lastName;
    } catch (error) {
        profileDialog.close();
        notify(error.message);
    } finally {
        fields.forEach((input) => (input.disabled = false));
        setBusy(profileDialog, false);
    }
}

export function updateSessionName(userName) {
    renameSession(userName);
    updateHeader();
}

find("#profile-collection")?.addEventListener("click", () => profileDialog.close());

if (profileForm)
    onSubmit(profileForm, async (data) => {
        if (!session) return;
        const fields = profileFields(data);
        const current = session;
        await usersService.update(current.id, fields);
        if (session !== current) return;
        updateSessionName(fields.userName);
        profileDialog.close();
        window.dispatchEvent(new Event("profile-changed"));
        notify("Hesap bilgilerin güncellendi.");
    });

export function confirmLogout() {
    if (!session) return;
    confirmForm.reset();
    showError(confirmDialog);
    find("#confirm-title").textContent = "Çıkış yap";
    confirmDialog.querySelector(".question").textContent = "Hesabından çıkış yapmak istiyor musun?";
    confirmForm.querySelector("[type=submit]").textContent = "Çıkış Yap";
    confirmDialog.showModal();
}

onSubmit(confirmForm, async (data) => {
    if (!session) return;
    let message = "Çıkış yaptınız.";
    try {
        await accountService.logout(data.has("everywhere"));
    } catch {
        message = "Yalnızca bu sekmedeki oturum kapatıldı. Sunucuda çıkış doğrulanamadı.";
    }
    clearSession();
    notify(message);
});

find("#account-toggle").addEventListener("click", () => toggleMenu(find("#account-menu").hidden));
userForm.querySelectorAll("[data-password]").forEach((button) => {
    button.addEventListener("click", () =>
        setPasswordVisible(button, button.parentElement.querySelector("input").type === "password")
    );
});
userForm.addEventListener("input", () => {
    const repeat = userForm.elements.confirmPassword;
    if (repeat?.hasAttribute("aria-invalid") && repeat.value === userForm.elements.password.value) {
        repeat.removeAttribute("aria-invalid");
        showError(auth);
    }
});
auth.addEventListener("close", () => userForm.reset());

window.addEventListener("session-expired", () => {
    clearSession();
    notify("Oturumunuz sona erdi. Lütfen yeniden giriş yapın.");
});
setInterval(() => {
    if (session && session.expires <= Date.now()) window.dispatchEvent(new Event("session-expired"));
}, 30000);

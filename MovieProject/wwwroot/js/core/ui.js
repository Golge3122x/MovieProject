export const find = (selector) => document.querySelector(selector);
let toastTimer;

export function notify(message) {
    const toast = find("#toast");
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => (toast.hidden = true), 4200);
}

export function icon(name) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    node.classList.add("icon");
    node.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(node.namespaceURI, "use");
    use.setAttribute("href", "#" + name);
    node.append(use);
    return node;
}

export function actionButton(action, symbol, id) {
    const button = document.createElement("button");
    button.dataset.action = action;
    button.dataset.id = id;
    if (symbol) button.append(icon(symbol));
    return button;
}

export function showError(dialog, message = "") {
    dialog.querySelector(".error").textContent = message;
}

export function setBusy(dialog, busy) {
    dialog.setAttribute("aria-busy", String(busy));
    // Yükleme öncesinde devre dışı olan seçimler sonradan kendiliğinden açılmasın.
    for (const button of dialog.querySelectorAll(busy ? "button:enabled" : "button[data-busy]")) {
        button.toggleAttribute("data-busy", busy);
        button.disabled = busy;
    }
}

export function onSubmit(form, action) {
    const dialog = form.closest("dialog");
    form.addEventListener("submit", async (event) => {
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

export function retry(target, message, reload, style = "secondary") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = style;
    button.textContent = "Tekrar dene";
    button.addEventListener("click", reload);
    target.replaceChildren(message, button);
}

export function emptyList({ symbol, loading, error, message, search, reload }) {
    const state = document.createElement("div");
    state.className = "empty";
    state.setAttribute("role", "status");
    state.append(icon(symbol), loading || error || message);

    if (loading || (!error && !search)) return state;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    button.textContent = error ? "Tekrar dene" : "Aramayı temizle";
    button.addEventListener("click", () => {
        if (error) return reload();
        search.value = "";
        search.dispatchEvent(new Event("input"));
        search.focus();
    });
    state.append(button);
    return state;
}

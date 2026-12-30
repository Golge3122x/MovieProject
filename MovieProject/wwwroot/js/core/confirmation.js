import { find, onSubmit, showError } from "./ui.js";

const dialog = find("#remove-item");
let pending;

export function askRemove(title, question, action, confirmText = "Sil") {
    pending = action;
    find("#remove-title").textContent = title;
    dialog.querySelector(".question").textContent = question;
    dialog.querySelector("[type=submit]").textContent = confirmText;
    showError(dialog);
    dialog.showModal();
}

onSubmit(dialog.querySelector("form"), async () => {
    const action = pending;
    if (!action) return;
    await action();
    if (pending === action) dialog.close();
});

dialog.addEventListener("close", () => {
    if (!dialog.open) pending = null;
});

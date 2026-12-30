import { loadCategories } from "../catalog/filters.js";
import { categories } from "../catalog/state.js";
import { askRemove } from "../core/confirmation.js";
import { session } from "../core/session.js";
import { find, notify, onSubmit, setBusy, showError } from "../core/ui.js";
import * as categoriesService from "../services/categories.js";

export function setupCategoryEditor() {
    const categoryDialog = find("#category");
    const categoryForm = find("#category-form");
    let selected;

    function displayCategory(editing) {
        find(".category-body .caption").hidden = editing;
        const editTitle = selected.categoryID === -1 ? "Kategori Ekle" : "Kategoriyi Düzenle";
        find("#category-title").textContent = editing ? editTitle : selected.categoryName;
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
            selected = await categoriesService.detail(id);
            displayCategory(editing);
        } catch (error) {
            categoryDialog.close();
            notify(error.message);
        } finally {
            setBusy(categoryDialog, false);
        }
    }

    onSubmit(categoryForm, async (data) => {
        if (!session?.admin) return;
        const name = data.get("categoryName").trim();
        await categoriesService.save(selected.categoryID, name);
        categoryDialog.close();
        find("#category-filter").value = "";
        notify(selected.categoryID === -1 ? "Kategori eklendi." : "Kategori güncellendi.");
        await loadCategories();
    });

    function removeCategory(category) {
        if (!session?.admin || !category) return;
        const message =
            "“" +
            category.categoryName +
            "” kategorisi ve film bağlantıları silinecek. Bu işlem geri alınamaz.";
        askRemove("Kategoriyi sil", message, async () => {
            await categoriesService.deleteCategory(category.categoryID);
            notify("Kategori silindi.");
            await loadCategories();
        });
    }

    find("#admin").addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button || !session?.admin) return;
        const { action, id } = button.dataset;
        switch (action) {
            case "select":
                openCategory(Number(id), false);
                break;
            case "edit":
                if (categoryDialog.open && session?.admin) displayCategory(true);
                else openCategory(Number(id), true);
                break;
            case "new":
                openCategory(-1, true);
                break;
            case "delete":
                removeCategory(categories.find((c) => c.categoryID === Number(id)));
                break;
        }
    });
}

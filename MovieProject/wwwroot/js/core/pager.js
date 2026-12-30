import { icon } from "./ui.js";

export function createPager(container, goTo) {
    const pageSize = 12;
    let page = 1;

    function button(number, label) {
        const item = document.createElement("button");
        item.type = "button";
        item.textContent = label || number;
        if (number === page) item.setAttribute("aria-current", "page");
        else item.addEventListener("click", () => goTo(number));
        return item;
    }

    function slice(items) {
        const total = Math.ceil(items.length / pageSize);
        page = Math.max(1, Math.min(page, total));
        container.replaceChildren();
        container.hidden = total <= 1;
        if (total <= 1) return items;

        const prev = button(page - 1, "Önceki");
        const next = button(page + 1, "Sonraki");
        prev.disabled = page === 1;
        next.disabled = page === total;
        prev.prepend(icon("right"));
        next.append(icon("right"));
        container.append(prev);
        const first = Math.max(1, Math.min(page - 2, total - 4));
        for (let i = first; i <= Math.min(first + 4, total); i++) container.append(button(i));
        container.append(next);
        const start = (page - 1) * pageSize;
        return items.slice(start, start + pageSize);
    }

    return {
        slice,
        setPage(number) {
            page = number;
        },
        get page() {
            return page;
        }
    };
}

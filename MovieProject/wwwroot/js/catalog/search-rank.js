export function searchKey(value) {
    return value.trim().toLocaleLowerCase("tr").replaceAll("ı", "i");
}

function catalogSearchKey(value) {
    const key = searchKey(value);
    const normalized = key
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
    return normalized || key;
}

// Küçük puan daha yakın eşleşme demek. Örneğin "ay" için Ay, Ay Işığı, Ayla, Hayat.
function matchRank(name, query, words) {
    if (name === query) return 0;
    if (name.startsWith(query + " ")) return 1;
    if ((" " + name + " ").includes(" " + query + " ")) return 2;
    if (name.startsWith(query)) return 3;
    if (name.includes(" " + query)) return 4;
    if (name.includes(query)) return 5;
    if (words.length > 1 && words.every((word) => name.includes(word))) {
        return name.split(" ").length === words.length ? 6 : 7;
    }
    return Infinity;
}

const searchOrder = new Intl.Collator("tr", { numeric: true });

export function rankedMatches(items, getName, value) {
    const query = catalogSearchKey(value);
    if (!query) return { items, rank: Infinity };
    const exact = value.trim().toLocaleLowerCase("tr");
    const words = query.split(" ");
    const hits = [];
    for (const item of items) {
        const title = getName(item);
        const name = catalogSearchKey(title);
        const rank =
            name === query && title.trim().toLocaleLowerCase("tr") === exact
                ? -1
                : matchRank(name, query, words);
        if (Number.isFinite(rank)) hits.push({ item, name, rank });
    }
    hits.sort((a, b) => a.rank - b.rank || searchOrder.compare(a.name, b.name));
    return { items: hits.map((hit) => hit.item), rank: hits[0]?.rank ?? Infinity };
}

import { openAuth } from "../account.js";
import { session } from "../core/session.js";
import { find, notify } from "../core/ui.js";
import * as moviesService from "../services/movies.js";
import * as reactionsService from "../services/reactions.js";

export function createReactions() {
    const likeButton = find("#like-button");
    const dislikeButton = find("#dislike-button");
    const likeCount = find("#film-likes");
    const dislikeCount = find("#film-dislikes");
    let movieID = 0;
    let reactionRevision = 0;
    let currentReaction = null;

    function reset(id) {
        ++reactionRevision;
        movieID = id;
        currentReaction = null;
        renderReaction();
    }

    function renderReaction() {
        likeButton.setAttribute("aria-pressed", currentReaction === true);
        dislikeButton.setAttribute("aria-pressed", currentReaction === false);
    }

    function renderCounts(movie) {
        likeCount.textContent = movie.likeCount ?? 0;
        dislikeCount.textContent = movie.dislikeCount ?? 0;
    }

    function setReactionBusy(busy) {
        likeButton.disabled = busy;
        dislikeButton.disabled = busy;
    }

    async function loadReaction() {
        const request = ++reactionRevision;
        currentReaction = null;
        renderReaction();
        setReactionBusy(Boolean(session));
        if (!session) return;

        try {
            const result = await reactionsService.current(movieID);
            if (request !== reactionRevision) return;
            currentReaction = result?.isLike ?? null;
            renderReaction();
        } catch {
            if (request !== reactionRevision) return;
            // null oy verilmediğini, undefined ise oy bilgisinin okunamadığını belirtir.
            currentReaction = undefined;
            notify("Oy bilgisi yüklenemedi. Tekrar denemek için bir oy düğmesine bas.");
        } finally {
            if (request === reactionRevision) setReactionBusy(false);
        }
    }

    async function changeReaction(isLike) {
        if (!movieID || likeButton.disabled) return;
        if (!session) return openAuth("login");
        if (currentReaction === undefined) return loadReaction();

        const request = ++reactionRevision;
        const previous = currentReaction;
        const next = previous === isLike ? null : isLike;
        setReactionBusy(true);
        try {
            if (next === null) {
                await reactionsService.clear(movieID);
            } else {
                await reactionsService.save(movieID, isLike);
            }
            window.dispatchEvent(new Event("movie-activity-changed"));
            if (request !== reactionRevision) return;
            currentReaction = next;
            renderReaction();
        } catch (error) {
            if (request !== reactionRevision) return;
            notify(error.message || "Oyun kaydedilemedi.");
            return;
        } finally {
            if (request === reactionRevision) setReactionBusy(false);
        }

        // SAVE ve DELETE yalnızca film kimliğini döndürüyor. Oynatıcıyı yeniden kurmadan sayıları güncelle.
        if (previous === true) likeCount.textContent = Math.max(0, Number(likeCount.textContent) - 1);
        if (previous === false)
            dislikeCount.textContent = Math.max(0, Number(dislikeCount.textContent) - 1);
        if (next === true) likeCount.textContent = Number(likeCount.textContent) + 1;
        if (next === false) dislikeCount.textContent = Number(dislikeCount.textContent) + 1;
        try {
            const movie = await moviesService.detail(movieID);
            if (request === reactionRevision) renderCounts(movie);
        } catch {
            if (request === reactionRevision) notify("Oyun kaydedildi. Güncel toplamlar alınamadı.");
        }
    }

    likeButton.addEventListener("click", () => changeReaction(true));
    dislikeButton.addEventListener("click", () => changeReaction(false));

    return { reset, renderCounts, loadReaction };
}

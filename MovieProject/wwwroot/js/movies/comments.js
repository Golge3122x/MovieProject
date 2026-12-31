import { askRemove } from "../core/confirmation.js";
import { session } from "../core/session.js";
import { find, notify, retry } from "../core/ui.js";
import * as commentsService from "../services/comments.js";

export function createComments() {
    const list = find("#comment-list");
    const form = find("#comment-form");
    const submit = form.querySelector("[type=submit]");
    const cancel = find("#cancel-comment");
    const editorFields = form.querySelectorAll("input, textarea, button");
    const count = find("#comment-count");
    const jumpCount = find("#jump-comments span");
    const date = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" });
    let movieID = 0;
    let comments = [];
    let editing = -1;
    let revision = 0;
    let commentRevision = 0;

    function setSaving(saving) {
        for (const field of editorFields) field.disabled = saving;
        for (const action of list.querySelectorAll("button")) action.disabled = saving;
    }

    function edit(comment) {
        editing = comment?.commentID ?? -1;
        form.elements.commentTitle.value = comment?.commentTitle ?? "";
        form.elements.comment.value = comment?.comment ?? "";
        form.querySelector(".error").textContent = "";
        cancel.hidden = !comment;
        submit.textContent = comment ? "Değişiklikleri kaydet" : "Yorumu gönder";
        if (comment) {
            form.scrollIntoView({ block: "center" });
            form.elements.commentTitle.focus({ preventScroll: true });
        }
    }

    function remove(comment) {
        const id = movieID;
        askRemove(
            "Yorumu sil",
            "“" + comment.commentTitle + "” başlıklı yorum kalıcı olarak silinecek.",
            async () => {
                await commentsService.deleteComment(comment.commentID);
                window.dispatchEvent(new Event("movie-activity-changed"));
                if (movieID !== id) return;
                if (editing === comment.commentID) edit();
                notify("Yorum silindi.");
                await loadComments();
            }
        );
    }

    function review(comment) {
        const item = find("#comment-item").content.firstElementChild.cloneNode(true);
        const name = comment.userName || "Silinmiş kullanıcı";
        const owner = session?.id === comment.userID;
        item.querySelector(".avatar").textContent = name.slice(0, 1).toLocaleUpperCase("tr");
        item.querySelector("b").textContent = name;
        const time = item.querySelector("time");
        time.dateTime = comment.createDate;
        time.textContent =
            date.format(new Date(comment.createDate)) + (comment.modifyDate ? " · Düzenlendi" : "");
        item.querySelector("h3").textContent = comment.commentTitle;
        item.querySelector("p").textContent = comment.comment;
        const change = item.querySelector(".review-edit");
        change.hidden = !owner;
        change.addEventListener("click", () => edit(comment));
        item.querySelector(".review-actions").hidden = !owner && !session?.admin;
        item.querySelector(".review-delete").addEventListener("click", () => remove(comment));
        return item;
    }

    function renderComments() {
        count.textContent = comments.length;
        jumpCount.textContent = comments.length;
        list.replaceChildren(...comments.map(review));
        if (!comments.length) list.textContent = "Henüz yorum yok. İlk yorumu sen yaz.";
    }

    async function loadComments() {
        const request = ++commentRevision;
        list.textContent = "Yorumlar yükleniyor…";
        count.textContent = "";
        jumpCount.textContent = "";
        comments = [];
        try {
            const result = await commentsService.list(movieID);
            if (request !== commentRevision) return;
            comments = result.filter((item) => item.movieID === movieID);
            renderComments();
        } catch (error) {
            if (request === commentRevision) retry(list, error.message, loadComments);
        }
    }

    function updateSession() {
        find("#comment-guest").hidden = !!session;
        form.hidden = !session;
        if (!session) edit();
        if (comments.length) renderComments();
    }

    function reset(id) {
        ++revision;
        ++commentRevision;
        movieID = id;
        comments = [];
        edit();
        setSaving(false);
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!session || submit.disabled) return;
        const request = revision;
        const message = form.querySelector(".error");
        const commentTitle = form.elements.commentTitle.value.trim();
        const comment = form.elements.comment.value.trim();
        if (!commentTitle || !comment) {
            message.textContent = "Başlık ve yorum alanlarını doldur.";
            return;
        }
        message.textContent = "";
        const commentID = editing;
        setSaving(true);
        try {
            await commentsService.save({ commentID, movieID, commentTitle, comment });
            if (commentID === -1) window.dispatchEvent(new Event("movie-activity-changed"));
            if (request !== revision) return;
            edit();
            notify(commentID === -1 ? "Yorumun yayımlandı." : "Yorumun güncellendi.");
            await loadComments();
        } catch (error) {
            if (request === revision) message.textContent = error.message;
        } finally {
            if (request === revision) setSaving(false);
        }
    });

    cancel.addEventListener("click", () => edit());
    return { reset, loadComments, updateSession };
}

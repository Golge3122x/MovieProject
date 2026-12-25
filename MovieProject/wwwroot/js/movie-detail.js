"use strict";

function createFilmPage() {
    const page = find("#movie-detail");
    const content = find("#film-content");
    const status = find("#film-status");
    const list = find("#comment-list");
    const form = find("#comment-form");
    const submit = form.querySelector("[type=submit]");
    const cancel = find("#cancel-comment");
    const editorFields = form.querySelectorAll("input, textarea, button");
    const count = find("#comment-count");
    const heading = page.querySelector("h1");
    const cover = page.querySelector(".film-intro .poster");
    const coverDialog = find("#cover-view");
    const coverButton = find("#expand-cover");
    const backdrop = page.querySelector(".film-backdrop");
    const description = find("#film-description");
    const more = find("#expand-description");
    const addressField = find("#film-url");
    const jumpCount = find("#jump-comments span");
    const player = createPlayer();
    const series = createSeriesView(player);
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

    function retry(target, message, reload) {
        const button = document.createElement("button");
        button.className = "secondary";
        button.textContent = "Tekrar dene";
        button.addEventListener("click", reload);
        target.replaceChildren(message, button);
    }

    function refreshCatalog() {
        filmCast.refreshFilms();
        if (!movieID) return;
        const aside = page.querySelector(".film-suggestions");
        const suggestions = catalog.suggestions(movieID);
        aside.hidden = !suggestions.length;
        aside.querySelector("div").replaceChildren(...suggestions.map(movie => {
            const link = document.createElement("a");
            link.href = "#film/" + movie.movieID;
            link.append(moviePreview(movie));
            return link;
        }));
        const genres = find("#film-genres");
        genres.replaceChildren();
        if (loadError || catalog.error) {
            retry(genres, "Kategoriler yüklenemedi.", () => {
                if (loadError) loadCategories();
                if (catalog.error) catalog.load();
            });
            return;
        }
        for (const category of catalog.genres(movieID)) {
            const chip = document.createElement("button");
            chip.textContent = category.categoryName;
            chip.addEventListener("click", () => {
                resetFilters();
                toggleCategory(category.categoryID);
                showMovies();
            });
            genres.append(chip);
        }
    }

    function renderFilm(movie, episodeID) {
        page.querySelector(".film-info h2").textContent = movie.isSeries ? "Dizi özeti" : "Film özeti";
        series.show(movie, episodeID);
        heading.textContent = movie.movieName;
        document.title = movie.movieName + " · MovieProject";
        coverButton.hidden = true;
        backdrop.removeAttribute("src");
        backdrop.hidden = true;
        setPoster(cover, movie);
        const photo = cover.querySelector("img");
        photo?.addEventListener("load", () => {
            if (movieID !== movie.movieID || !photo.isConnected) return;
            coverButton.hidden = false;
            backdrop.src = photo.src;
            backdrop.hidden = false;
        }, { once: true });
        find(".film-rating b").textContent = movieScore(movie);
        find("#film-likes").textContent = movie.likeCount;
        find("#film-dislikes").textContent = movie.dislikeCount;
        description.textContent = movie.description?.trim() || "Henüz özet eklenmedi.";
        expandDescription(false);
        refreshCatalog();
        status.hidden = true;
        content.hidden = false;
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
        catalog.askRemove("Yorumu sil", "“" + comment.commentTitle + "” başlıklı yorum kalıcı olarak silinecek.", async () => {
            await movieApi.deleteComment(session.accessToken, comment.commentID);
            if (movieID !== id) return;
            if (editing === comment.commentID) edit();
            notify("Yorum silindi.");
            await loadComments();
        });
    }

    function review(comment) {
        const item = find("#comment-item").content.firstElementChild.cloneNode(true);
        const name = comment.userName || "Silinmiş kullanıcı";
        const owner = session?.id === comment.userID;
        item.querySelector(".avatar").textContent = name.slice(0, 1).toLocaleUpperCase("tr");
        item.querySelector("b").textContent = name;
        const time = item.querySelector("time");
        time.dateTime = comment.createDate;
        time.textContent = date.format(new Date(comment.createDate)) + (comment.modifyDate ? " · Düzenlendi" : "");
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
            const result = await movieApi.comments(movieID);
            if (request !== commentRevision) return;
            comments = result.filter(item => item.movieID === movieID);
            renderComments();
        } catch (error) {
            if (request === commentRevision) retry(list, error.message, loadComments);
        }
    }

    function updateSession() {
        find("#manage-movies").hidden = !session?.admin;
        find("#comment-guest").hidden = !!session;
        form.hidden = !session;
        if (!session) edit();
        if (comments.length) renderComments();
    }

    async function show(id, episodeID = 0) {
        series.close();
        if (coverDialog.open) coverDialog.close();
        filmCast.show(id);
        addressField.hidden = true;
        const request = ++revision;
        ++commentRevision;
        movieID = id;
        comments = [];
        edit();
        setSaving(false);
        content.hidden = true;
        if (!movieID) return;
        status.hidden = false;
        status.textContent = "Film yükleniyor…";
        try {
            const movie = await movieApi.movie(id);
            if (request !== revision) return;
            renderFilm(movie, episodeID);
            loadComments();
        } catch (error) {
            if (request === revision) retry(status, "İçerik açılamadı. " + error.message, () => show(id, episodeID));
        }
    }

    form.addEventListener("submit", async event => {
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
            await movieApi.saveComment(session.accessToken, { commentID, movieID, commentTitle, comment });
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

    function expandDescription(expanded) {
        description.classList.toggle("expanded", expanded);
        more.setAttribute("aria-expanded", String(expanded));
        more.textContent = expanded ? "Daha az göster" : "Devamını oku";
    }

    new ResizeObserver(() => {
        if (!description.classList.contains("expanded")) {
            more.hidden = description.scrollHeight <= description.clientHeight + 1;
        }
    }).observe(description);
    more.addEventListener("click", () => expandDescription(!description.classList.contains("expanded")));

    coverButton.addEventListener("click", () => {
        const image = coverDialog.querySelector("img");
        image.src = cover.querySelector("img").src;
        image.alt = heading.textContent + " kapak fotoğrafı";
        coverDialog.showModal();
    });
    coverDialog.addEventListener("click", event => {
        if (event.target === coverDialog) coverDialog.close();
    });
    find("#copy-film").addEventListener("click", async () => {
        const url = location.href;
        try {
            await navigator.clipboard.writeText(url);
            notify("Film bağlantısı kopyalandı.");
        } catch {
            if (url !== location.href) return;
            addressField.value = url;
            addressField.hidden = false;
            addressField.select();
        }
    });

    cancel.addEventListener("click", () => edit());
    find("#jump-comments").addEventListener("click", () => {
        const title = page.querySelector(".discussion h2");
        title.scrollIntoView({ block: "start" });
        title.focus({ preventScroll: true });
    });

    return { show, updateSession, refreshCatalog };
}

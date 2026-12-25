"use strict";

const movieApi = (() => {
    const base = document.body.dataset.api.replace(/\/+$/, "");

    async function request(path, { method = "GET", body, token } = {}) {
        const headers = { Accept: "application/json" };
        const upload = body instanceof FormData;
        if (body != null && !upload) headers["Content-Type"] = "application/json";
        if (token) headers.Authorization = "Bearer " + token;

        let response;
        try {
            response = await fetch(base + path, {
                method, headers, body: upload ? body : JSON.stringify(body), signal: AbortSignal.timeout(upload ? 60000 : 12000)
            });
        } catch (error) {
            throw new Error(error.name === "TimeoutError"
                ? "İstek zaman aşımına uğradı. Tekrar deneyin."
                : "Sunucuya ulaşılamadı. Lütfen tekrar deneyin.");
        }
        if (response.status === 401 && token) {
            window.dispatchEvent(new Event("session-expired"));
            throw new Error("Oturumunuz sona erdi. Lütfen yeniden giriş yapın.");
        }
        const result = await response.json().catch(() => null);
        if (!response.ok || !result || result.success === false || result.succes === false) {
            const message = result?.errorMessage;
            if (response.status === 403) throw new Error("Bu işlem için yetkiniz yok.");
            if (typeof message === "string" && message.length < 220 && !/sql|exception|procedure|server|connection/i.test(message))
                throw Object.assign(new Error(message), { status: response.status });
            throw new Error("İşlem tamamlanamadı. Lütfen tekrar deneyin.");
        }
        // User doğrudan DTO, diğer uçlar data ile sarılı yanıt döndürüyor.
        return Object.hasOwn(result, "data") ? result.data : result;
    }

    function target(id) {
        return typeof id === "string" && id.startsWith("episode:")
            ? "episodeID=" + encodeURIComponent(id.slice(8)) : "movieID=" + encodeURIComponent(id);
    }

    return {
        seasons: (id, token) => request("/Series/" + (token ? "Manage" : "Seasons") + "?movieID=" + encodeURIComponent(id), { token }),
        savePart(token, kind, data, photo) {
            const body = new FormData();
            body.append("data", JSON.stringify(data));
            if (photo) body.append("photo", photo);
            return request("/Series/Save" + kind, { token, body, method: "POST" });
        },
        deletePart: (token, kind, id) => request("/Series/Delete" + kind + "?" + kind.toLowerCase() + "ID=" + encodeURIComponent(id),
            { method: "DELETE", token }),
        publishEpisode: (token, id, published) => request("/Series/Publish?episodeID=" + encodeURIComponent(id),
            { method: "PUT", token, body: published }),
        movies: () => request("/Movie/MovieList"),
        videoUrl(path) {
            if (!path?.trim() || path.includes("\\") || path.trim().startsWith("//")) return "";
            try {
                const url = new URL(path.trim().replace(/^\/+/, ""), new URL(base + "/", location.href));
                return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
            } catch { return ""; }
        },
        videoStatus: (token, id) => request("/Video/Status?" + target(id), { token }),
        publishFilm: (token, id, path) => request("/Video/Publish?" + target(id), { method: "PUT", token, body: path }),
        deleteVideo: (token, id, path, pending = false) => request("/Video/Delete?" + target(id) + (pending ? "&pending=true" : ""),
            { method: "DELETE", token, body: path }),
        activeVideos: (token, episodes = false) => request("/Video/Active?includeReady=true" + (episodes ? "&episodes=true" : ""), { token }),
        cancelVideo: (token, id, jobID) => request("/Video/Cancel?" + target(id) +
            "&jobID=" + encodeURIComponent(jobID), { token, method: "POST" }),
        uploadVideo(token, id, file, progress, signal) {
            // Dosya doğrudan gönderilir. XHR ile sunucuya giden baytları izleyebiliriz.
            return new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("PUT", base + "/Video/Upload?" + target(id));
                xhr.responseType = "json";
                xhr.setRequestHeader("Authorization", "Bearer " + token);
                xhr.setRequestHeader("Content-Type", "application/octet-stream");
                xhr.upload.onprogress = e => progress(Math.floor(100 * e.loaded / file.size));
                xhr.onload = () => {
                    if (xhr.status === 401) window.dispatchEvent(new Event("session-expired"));
                    if (xhr.status === 200 && xhr.response?.data) resolve(xhr.response.data);
                    else reject(new Error(xhr.response?.errorMessage || (xhr.status === 413
                        ? "Dosya sunucunun yükleme sınırını aşıyor." : "Video yüklenemedi.")));
                };
                xhr.onerror = () => reject(new DOMException("Bağlantı kesildi. Videoyu tekrar yükleyin.", "NetworkError"));
                xhr.onabort = () => reject(new Error("Yükleme iptal edildi."));
                signal.addEventListener("abort", () => xhr.abort(), { once: true });
                xhr.send(file);
            });
        },
        showcase: () => request("/Movie/Showcase"),
        saveShowcase: (token, movieIds, previousIds) => request("/Movie/SaveShowcase", {
            method: "PUT", token, body: { movieIds, previousIds }
        }),
        movie: id => request("/Movie/MovieSelect?movieID=" + encodeURIComponent(id)),
        actors: () => request("/Actor/ActorList"),
        actor: id => request("/Actor/ActorSelect?actorID=" + encodeURIComponent(id)),
        cast: id => request("/MovieActors/MovieActorsList" + (id == null ? "" : "?movieID=" + encodeURIComponent(id))),
        saveActor(token, actor, photo) {
            if (!photo) return request("/Actor/ActorSave", { token, method: "POST", body: actor });
            const body = new FormData();
            for (const [key, value] of Object.entries(actor)) {
                if (value != null) body.append(key, value);
            }
            body.append("photo", photo);
            return request("/Actor/ActorSaveWithPhoto", { token, method: "POST", body });
        },
        deleteActor: (token, id) => request("/Actor/ActorDelete?actorID=" + encodeURIComponent(id), {
            token, method: "DELETE"
        }),
        movieCategories: () => request("/MovieCategory/MovieCategoryList"),
        posterUrl: path => base + path,
        saveMovie(token, movie, poster) {
            if (!poster) return request("/Movie/MovieSave", { token, method: "POST", body: movie });
            const body = new FormData();
            body.append("movie", JSON.stringify(movie));
            body.append("poster", poster);
            return request("/Movie/MovieSaveWithPoster", { token, method: "POST", body });
        },
        deleteMovie: (token, id) => request("/Movie/MovieDelete?movieID=" + encodeURIComponent(id), {
            token, method: "DELETE"
        }),
        comments: id => request("/Comment/CommentList?movieID=" + encodeURIComponent(id)),
        saveComment: (token, body) => request("/Comment/CommentSave", { token, method: "POST", body }),
        deleteComment: (token, id) => request("/Comment/CommentDelete?commentID=" + encodeURIComponent(id), {
            token, method: "DELETE"
        }),
        categories: () => request("/Category/CategoryList"),
        category: id => request("/Category/CategorySelect?categoryID=" + encodeURIComponent(id)),
        saveCategory: (token, categoryID, categoryName) => request("/Category/CategorySave", {
            token, method: "POST", body: { categoryID, categoryName }
        }),
        deleteCategory: (token, id) => request("/Category/CategoryDelete?categoryID=" + encodeURIComponent(id), {
            token, method: "DELETE"
        }),
        login: (userName, password) => request("/Auth/Login", {
            method: "POST", body: { userName, password }
        }),
        logout: (session, logoutAllDevices) => request("/Auth/Logout", {
            token: session.accessToken, method: "POST", body: { refreshToken: session.refreshToken, logoutAllDevices }
        }),
        users: session => request("/User/UserLIST", { token: session.accessToken }),
        user: (session, id = session.id) => request("/User/UserSELECT?userID=" + encodeURIComponent(id), {
            token: session.accessToken
        }),
        deleteUser: (session, id) => request("/User/UserDELETE?userID=" + encodeURIComponent(id), {
            token: session.accessToken, method: "DELETE"
        }),
        register: fields => request("/User/UserSAVE", {
            method: "POST", body: { ...fields, userID: -1 }
        }),
        updateUser: (session, userID, { firstName, lastName, userName, email, roleID }) => request("/User/UserSAVE", {
            token: session.accessToken, method: "POST",
            body: { userID, firstName, lastName, userName, email, roleID }
        })
    };
})();

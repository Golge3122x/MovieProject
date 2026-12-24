"use strict";

const movieApi = (() => {
    const base = document.body.dataset.api.replace(/\/+$/, "");

    async function request(path, { method = "GET", body, token } = {}) {
        const headers = { Accept: "application/json" };
        const upload = body instanceof FormData;
        if (body && !upload) headers["Content-Type"] = "application/json";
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

    return {
        movies: () => request("/Movie/MovieList"),
        showcase: () => request("/Movie/Showcase"),
        saveShowcase: (token, movieIds, previousIds) => request("/Movie/SaveShowcase", {
            method: "PUT", token, body: { movieIds, previousIds }
        }),
        movie: id => request("/Movie/MovieSelect?movieID=" + encodeURIComponent(id)),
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

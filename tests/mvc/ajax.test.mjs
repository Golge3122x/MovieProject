// Node 22+. MVC gerçek uygulamadır. Yalnızca MovieAPI yerine geçici bir HTTP sunucusu kullanılır.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";

const project = fileURLToPath(new URL("../../MovieProject/", import.meta.url));
const requests = [];
const catalogData = {
    "/Movie/Activity": [
        { movieID: 1, likeCount: 4, dislikeCount: 1, commentCount: 0 },
        { movieID: 2, likeCount: 4, dislikeCount: 0, commentCount: 1 },
        { movieID: 3, likeCount: 0, dislikeCount: 2, commentCount: 8 }
    ],
    "/Movie/MovieList": [
        { movieID: 1, movieName: "A", isSeries: false },
        { movieID: 2, movieName: "B", isSeries: true },
        { movieID: 3, movieName: "C", isSeries: false }
    ],
    "/Category/CategoryList": [
        { categoryID: 5, categoryName: "Dram" },
        { categoryID: 6, categoryName: "Komedi" }
    ],
    "/MovieCategory/MovieCategoryList": [
        { movieID: 1, categoryID: 5 },
        { movieID: 2, categoryID: 5 },
        { movieID: 3, categoryID: 6 }
    ],
    "/Actor/ActorList": [
        { actorID: 7, fullName: "Can Yılmaz" },
        { actorID: 8, fullName: "Mert Yıldız" }
    ],
    "/MovieActors/MovieActorsList": [
        { movieID: 1, actorID: 7 },
        { movieID: 2, actorID: 7 },
        { movieID: 3, actorID: 8 }
    ],
    "/Director/DirectorList": [{ directorID: 7, fullName: "Deniz Kaya" }],
    "/MovieDirector/MovieDirectorList": [
        { movieID: 2, directorID: 7 },
        { movieID: 3, directorID: 7 }
    ]
};
const upstream = createServer(async (req, res) => {
    if (req.url.startsWith("/Video/Upload?")) {
        res.setHeader("Access-Control-Allow-Origin", root.slice(0, -1));
        if (req.method === "OPTIONS") {
            res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
            res.setHeader("Access-Control-Allow-Methods", "PUT");
            res.writeHead(204).end();
            return;
        }
    }
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) body += chunk;
    requests.push({ method: req.method, path: req.url, headers: req.headers, body });
    if (req.url === "/User/UserLIST") {
        res.writeHead(401).end();
        return;
    }
    if (req.url === "/Movie/SaveShowcase") {
        res.writeHead(409, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: false, errorMessage: "Sıralama değişti." }));
        return;
    }
    res.setHeader("Content-Type", "application/json");
    if (req.method === "GET" && Object.hasOwn(catalogData, req.url)) {
        res.end(JSON.stringify({ succes: true, data: catalogData[req.url] }));
        return;
    }
    if (req.url === "/MovieDirector/MovieDirectorList?movieID=9") {
        res.end(JSON.stringify({ succes: true, data: [{ directorID: 7, fullName: "Deniz Kaya" }] }));
        return;
    }
    if (req.url === "/MovieDirector/MovieDirectorList?movieID=10") {
        res.writeHead(503).end();
        return;
    }
    if (req.url === "/MovieActors/MovieActorsList?movieID=9") {
        const role = { actorID: 7, fullName: "Can Yılmaz", characterName: "Ateş" };
        res.end(JSON.stringify({ succes: true, data: [role] }));
        return;
    }
    if (req.url === "/Movie/MovieSelect?movieID=42") {
        res.end(JSON.stringify({ success: false, errorMessage: "Film bulunamadı." }));
        return;
    }
    if (req.url === "/User/UserSELECT?userID=1") {
        res.end(JSON.stringify({ userID: 1 }));
        return;
    }
    res.end(JSON.stringify({ succes: true, data: req.method === "GET" ? null : { result: 9 } }));
});

let app, root, dom;
const service = (name) => import("../../MovieProject/wwwroot/js/services/" + name + ".js");

before(async () => {
    upstream.listen(0, "127.0.0.1");
    await once(upstream, "listening");
    const api = "http://127.0.0.1:" + upstream.address().port;
    const dll = process.env.MVC_TEST_DLL || resolve(project, "bin/Debug/net9.0/MovieProject.dll");
    app = spawn("dotnet", [dll, "--urls", "http://127.0.0.1:0"], {
        cwd: project,
        windowsHide: true,
        env: {
            ...process.env,
            ASPNETCORE_ENVIRONMENT: "Development",
            MovieApi__HttpUrl: api,
            MovieApi__HttpsUrl: api.replace("http:", "https:"),
            ASPNETCORE_HTTPS_PORT: "",
            Logging__LogLevel__Default: "Information",
            Logging__EventLog__LogLevel__Default: "None"
        },
        stdio: ["ignore", "pipe", "inherit"]
    });
    root = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("MVC başlangıç zaman aşımı")), 15000);
        timeout.unref();
        let log = "";
        app.once("error", reject);
        app.once("exit", () => reject(new Error(log)));
        app.stdout.on("data", (data) => {
            log += data;
            const url = log.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/);
            if (url) {
                clearTimeout(timeout);
                resolve(url[1] + "/");
            }
        });
    });
    // MVC'nin ürettiği HTML ile projedeki gerçek jQuery sürümünü kullan.
    dom = new JSDOM(await (await fetch(root)).text(), { url: root });
    globalThis.window = dom.window;
    for (const key of [
        "document",
        "location",
        "history",
        "sessionStorage",
        "Event",
        "EventTarget",
        "FormData",
        "File",
        "XMLHttpRequest"
    ])
        globalThis[key] = window[key];
    await import("../../MovieProject/wwwroot/lib/jquery/dist/jquery.min.js");
    globalThis.$ = window.jQuery;
    const { startSession } = await import("../../MovieProject/wwwroot/js/core/session.js");
    const claims = Buffer.from(JSON.stringify({ UserID: 1, exp: 4102444800 })).toString("base64url");
    startSession({ accessToken: "test." + claims + ".test", refreshToken: "test" });
});

after(() => {
    dom?.window.close();
    app?.kill();
    upstream.closeAllConnections();
    upstream.close();
});

test("İlk HTML'de editör ve player yok, MVC parçaları ayrı yükleniyor", async () => {
    const home = await (await fetch(root)).text();
    assert.match(home, /type="module" src="\/js\/site.js/);
    const jquery = document.querySelector('script[src^="/lib/jquery/dist/jquery.min.js"]');
    assert.ok(jquery && home.indexOf("jquery.min.js") < home.indexOf("site.js"));
    assert.equal((await fetch(jquery.src)).status, 200);
    assert.doesNotMatch(home, /id="(movie-form|film-player)"|\/js\/api\.js/);
    for (const [name, marker] of [
        ["admin", "movie-form"],
        ["movie", "film-player"]
    ]) {
        const html = await $.ajax({ url: root + "panels/" + name, method: "GET", dataType: "html" });
        assert.ok(html.includes('id="' + marker + '"'));
    }
    assert.equal((await fetch(root + "404")).status, 404);
});

test("Film detayındaki kadro ile yönetimdeki tek video düzenleyicisi birbirinden bağımsız", async () => {
    const panels = await Promise.all(
        ["admin", "movie"].map(async (name) => (await fetch(root + "panels/" + name)).text())
    );
    const markup = JSDOM.fragment(panels.join(""));
    const elements = [...markup.querySelectorAll("[id]")].map((item) => item.id);
    assert.equal(new Set(elements).size, elements.length);
    const modal = markup.querySelector("#movie-editor");
    assert.equal(markup.querySelector("#series-manager, #part-editor"), null);
    assert.equal(markup.querySelector("#admin-movie-row").content.querySelector(".series-edit"), null);
    assert.ok(modal.querySelector("#content-media #season-browser #new-season"));
    assert.ok(modal.querySelector("#content-media #part-form #part-video"));
    assert.equal(modal.querySelector("#save-part").form.id, "part-form");
    assert.equal(modal.querySelector("#save-movie").form.id, "movie-form");
    assert.equal(modal.querySelector("#movie-form [name=number]"), null);
    const cast = markup.querySelector(".film-cast");
    assert.equal(cast.querySelector("h2").textContent, "Kadro");
    assert.deepEqual(
        [...cast.querySelectorAll(".cast-list")].map((list) => list.id),
        ["cast-list", "film-directors"]
    );
});

test("Kayıt sonunda önceden kilitli düğmeler kapalı kalıyor", async () => {
    const { setBusy } = await import("../../MovieProject/wwwroot/js/core/ui.js");
    const modal = JSDOM.fragment(
        "<dialog><button>Kaydet</button><button disabled>Oyuncu seç</button></dialog>"
    ).firstChild;
    setBusy(modal, true);
    assert.equal(modal.querySelector("button:enabled"), null);
    setBusy(modal, false);
    assert.equal(modal.querySelector("button:enabled").textContent, "Kaydet");
    assert.equal(modal.querySelector("button:disabled").textContent, "Oyuncu seç");
});

test(
    "Katalog ve filtre paneli aynı türü, kategorileri ve kişi bağlantılarını kullanıyor",
    { timeout: 8000 },
    async () => {
        const { catalog } = await import("../../MovieProject/wwwroot/js/catalog/movies.js");
        const { loadCategories, resetFilters } =
            await import("../../MovieProject/wwwroot/js/catalog/filters.js");
        const get = (selector) => document.querySelector(selector);
        const titles = () =>
            [...document.querySelectorAll("#movie-list h3")].map((node) => node.textContent);
        const chooseGroup = async (key) => {
            get(".filter-groups [data-group=" + key + "]").click();
            if (get("#categories button[data-id]")) return;
            await new Promise((resolve) => {
                const observer = new window.MutationObserver(() => {
                    if (!get("#categories .category[data-id], #categories .empty button")) return;
                    observer.disconnect();
                    resolve();
                });
                observer.observe(get("#categories"), { childList: true });
            });
        };
        await Promise.all([catalog.load(), loadCategories()]);
        assert.deepEqual(titles(), ["A", "B", "C"]);
        get("#catalog-kind [value=series]").click();
        assert.deepEqual(titles(), ["B"]);
        assert.equal(get("#filter-kind :checked").value, "series");
        assert.equal(get("#categories [data-id='6'] small").textContent, "0 yapım");
        get("#filter-kind [value=movies]").click();
        assert.deepEqual(titles(), ["A", "C"]);
        assert.equal(get("#catalog-kind :checked").value, "movies");
        get("#categories [data-id='5']").click();
        assert.deepEqual(titles(), ["A"]);
        get("#categories [data-id='6']").click();
        assert.deepEqual(titles(), ["A", "C"]);
        await chooseGroup("actors");
        get("#categories [data-id='7']").click();
        assert.deepEqual(titles(), ["A"]);
        await chooseGroup("directors");
        get("#categories [data-id='7']").click();
        assert.deepEqual(titles(), []);
        assert.equal(get("#filter-hint").hidden, false);
        get("#filter-kind [value=all]").click();
        assert.deepEqual(titles(), ["B"]);
        assert.equal(get("#result-count").textContent, "1");
        await chooseGroup("actors");
        get("#categories [data-id='8']").click();
        assert.deepEqual(titles(), ["B", "C"]);
        await chooseGroup("categories");
        get("#categories .all-options").click();
        assert.deepEqual(titles(), ["B", "C"]);
        assert.equal(get("#filter-count").textContent, "3");
        resetFilters();
        assert.deepEqual(titles(), ["A", "B", "C"]);
        assert.ok(get("#active-filters").hidden);
    }
);

test("Listeler tek toplu istekle sıralanıyor, seçimler ve sıra numaraları korunuyor", async () => {
    const { createRankings, rankingRoute } =
        await import("../../MovieProject/wwwroot/js/catalog/rankings.js");
    const { catalog } = await import("../../MovieProject/wwwroot/js/catalog/movies.js");
    await catalog.load();
    const rankings = createRankings();
    const show = (hash) => rankings.show(rankingRoute(hash));
    const titles = () =>
        [...document.querySelectorAll("#rank-results h2")].map((node) => node.textContent);
    const calls = () => requests.filter((req) => req.path === "/Movie/Activity");
    const before = calls().length;
    await show("#listeler");
    assert.deepEqual(titles(), ["A", "B"]);
    assert.deepEqual(
        [...document.querySelectorAll(".rank-position")].map((item) => item.textContent),
        ["01", "02"]
    );
    assert.equal(document.querySelector(".rank-leader").hash, "#film/1");
    assert.equal(document.querySelector(".rank-value").textContent, "4 beğeni");
    show("#listeler/yorum");
    assert.deepEqual(titles(), ["C", "B"]);
    assert.equal(document.querySelector(".rank-value").textContent, "8 yorum");
    show("#listeler/yorum/diziler");
    assert.deepEqual(titles(), ["B"]);
    assert.equal(rankings.address, "#listeler/yorum/diziler");
    assert.equal(document.querySelector(".rank-tabs [data-key=oy]").hash, "#listeler/oy/diziler");
    show("#listeler/oy/filmler");
    assert.deepEqual(titles(), ["A", "C"]);
    assert.equal(document.querySelector(".rank-value").textContent, "5 oy");
    assert.equal(calls().length, before + 1);
    assert.equal(calls().at(-1).headers.authorization, undefined);
    show("#listeler/imdb");
    assert.deepEqual(titles(), []);
    assert.ok(!document.querySelector("#rank-state").hidden);
    assert.equal(rankingRoute("#listeler/bilinmeyen"), null);
    assert.equal(rankingRoute("#listeler/oy/0"), null);
    show("#anasayfa");
    assert.ok(document.querySelector("#rankings").hidden);
});

test("Puan, gerçek eklenme tarihi ve eşitlikler katalog sırasını değiştirmiyor", async () => {
    const { rankMovies, rankingRoute } =
        await import("../../MovieProject/wwwroot/js/catalog/rankings.js");
    const movies = [
        { movieID: 1, isSeries: false, movieIMDBPoint: 7, createDate: "2026-05-01T11:00:00" },
        { movieID: 2, isSeries: true, movieIMDBPoint: 9, createDate: "2026-05-02T10:00:00" },
        { movieID: 3, isSeries: false, movieIMDBPoint: 9, createDate: "2026-05-01T10:00:00" },
        { movieID: 4, isSeries: false, movieIMDBPoint: 0, createDate: null }
    ];
    const counts = new Map(catalogData["/Movie/Activity"].map((row) => [row.movieID, row]));
    const ids = (key, activity) =>
        rankMovies(movies, rankingRoute("#listeler/" + key), activity).map((row) => row.movie.movieID);
    assert.deepEqual(ids("begeni", counts), [2, 1]);
    assert.deepEqual(ids("oy", counts), [1, 2, 3]);
    assert.deepEqual(ids("imdb"), [2, 3, 1]);
    assert.deepEqual(ids("imdb/filmler"), [3, 1]);
    assert.deepEqual(ids("yeni"), [2, 1, 3]);
    assert.deepEqual(
        movies.map((movie) => movie.movieID),
        [1, 2, 3, 4]
    );
});

test("Film ve dizi sorguları, oy değiştirme, silme ve token ayrımı", async () => {
    const movies = await service("movies");
    const series = await service("series");
    const reactions = await service("reactions");
    await movies.detail(9);
    assert.equal(requests.at(-1).headers.authorization, undefined);
    await assert.rejects(movies.detail(42), { status: 200, message: "Film bulunamadı." });
    await series.seasons(9);
    assert.equal(requests.at(-1).path, "/Series/Seasons?movieID=9");
    assert.equal(await reactions.current(9), null);
    assert.match(requests.at(-1).headers.authorization, /^Bearer test\./);
    for (const isLike of [true, false]) {
        const result = await reactions.save(9, isLike);
        assert.equal(result.result, 9);
        assert.equal(requests.at(-1).path, "/MovieReactions/MovieReactionSave");
        assert.deepEqual(JSON.parse(requests.at(-1).body), { movieID: 9, isLike });
    }
    await reactions.clear(9);
    assert.equal(requests.at(-1).method, "DELETE");
    assert.equal(requests.at(-1).path, "/MovieReactions/MovieReactionDelete?movieID=9");
});

test("Hesap ve yönetim servisleri yalnızca ilgili action'a gidiyor", async () => {
    const account = await service("account");
    const users = await service("users");
    const comments = await service("comments");
    const categories = await service("categories");
    await account.login("test", "example");
    assert.equal(requests.at(-1).path, "/Auth/Login");
    assert.equal(requests.at(-1).headers.authorization, undefined);
    await account.register({ userName: "test" });
    assert.equal(JSON.parse(requests.at(-1).body).userID, -1);
    assert.equal((await users.detail(1)).userID, 1);
    await users.update(8, { userName: "example", roleID: false });
    assert.deepEqual(JSON.parse(requests.at(-1).body), {
        userID: 8,
        userName: "example",
        roleID: false
    });
    await comments.save({ movieID: 9, commentID: -1, comment: "İyi" });
    assert.equal(requests.at(-1).path, "/Comment/CommentSave");
    await categories.save(-1, "Dram");
    assert.equal(requests.at(-1).path, "/Category/CategorySave");
    await categories.deleteCategory(2);
    assert.equal(requests.at(-1).path, "/Category/CategoryDelete?categoryID=2");
    const count = requests.length;
    const unknown = await fetch(root + "ajax/unknown");
    assert.equal(unknown.status, 404);
    assert.equal(requests.length, count);
});

test("Kapak, oyuncu fotoğrafı ve bölüm kaydı form alanlarını koruyor", async () => {
    const file = new File(["image-data"], "kapak.jpg", { type: "image/jpeg" });
    const movies = await service("movies");
    const actors = await service("actors");
    const series = await service("series");
    await movies.save({ movieID: 9 });
    assert.equal(requests.at(-1).path, "/Movie/MovieSave");
    await movies.save({ movieID: 9 }, file);
    assert.equal(requests.at(-1).path, "/Movie/MovieSaveWithPoster");
    assert.match(requests.at(-1).headers["content-type"], /multipart\/form-data; boundary=/);
    assert.match(requests.at(-1).body, /name="poster"/);
    assert.match(requests.at(-1).body, /"movieID":9/);
    await actors.save({ firstName: "Yağmur" }, file);
    assert.equal(requests.at(-1).path, "/Actor/ActorSaveWithPhoto");
    assert.match(requests.at(-1).body, /Yağmur/);
    await series.manage(9);
    assert.equal(requests.at(-1).path, "/Series/Manage?movieID=9");
    await series.savePart("Season", { movieID: 9, seasonID: -1, seasonNumber: 2 });
    assert.equal(requests.at(-1).path, "/Series/SaveSeason");
    assert.match(requests.at(-1).body, /"seasonNumber":2/);
    await series.publish(3, false);
    assert.equal(requests.at(-1).path, "/Series/Publish?episodeID=3");
    assert.equal(requests.at(-1).body, "false");
    await series.deletePart("Episode", 3);
    assert.equal(requests.at(-1).path, "/Series/DeleteEpisode?episodeID=3");
    await series.deletePart("Season", 4);
    assert.equal(requests.at(-1).path, "/Series/DeleteSeason?seasonID=4");
    await series.savePart("Episode", { episodeID: 3 }, file);
    assert.equal(requests.at(-1).path, "/Series/SaveEpisode");
    assert.match(requests.at(-1).body, /name="data"/);
    assert.match(requests.at(-1).body, /image-data/);
});

test("Yönetmen profili, fotoğraf ve film bağlantıları doğru adrese gidiyor", async () => {
    const directors = await service("directors");
    const movies = await service("movies");
    await directors.list();
    assert.equal(requests.at(-1).path, "/Director/DirectorList");
    await directors.detail(7);
    assert.equal(requests.at(-1).path, "/Director/DirectorSelect?directorID=7");
    await directors.forMovie();
    assert.equal(requests.at(-1).path, "/MovieDirector/MovieDirectorList");
    await directors.forMovie(9);
    assert.equal(requests.at(-1).path, "/MovieDirector/MovieDirectorList?movieID=9");
    assert.equal(requests.at(-1).headers.authorization, undefined);
    const person = { directorID: 7, firstName: "Deniz", lastName: "Kaya" };
    await directors.save(person);
    assert.equal(requests.at(-1).path, "/Director/DirectorSave");
    assert.deepEqual(JSON.parse(requests.at(-1).body), person);
    const file = new File(["image-data"], "portre.jpg", { type: "image/jpeg" });
    await directors.save(person, file);
    assert.equal(requests.at(-1).path, "/Director/DirectorSaveWithPhoto");
    assert.match(requests.at(-1).body, /name="photo"/);
    assert.match(requests.at(-1).headers.authorization, /^Bearer test\./);
    await directors.deleteDirector(7);
    assert.equal(requests.at(-1).method, "DELETE");
    assert.equal(requests.at(-1).path, "/Director/DirectorDelete?directorID=7");
    await movies.save({ movieID: 9, directorIDs: [7, 8] }, file);
    assert.match(requests.at(-1).body, /"directorIDs":\[7,8\]/);
});

test("Oyuncu ve yönetmen seçimleri bağımsız, yükleme hatası bağlantıları silmiyor", async () => {
    const html = await (await fetch(root + "panels/admin")).text();
    document.body.insertAdjacentHTML("beforeend", html);
    const { createActorsPanel, createDirectorsPanel } =
        await import("../../MovieProject/wwwroot/js/admin/people.js");
    const actors = createActorsPanel();
    const directors = createDirectorsPanel();
    await Promise.all([actors.loadSelection(9), directors.loadSelection(9)]);
    assert.deepEqual(directors.getSelection(), [7]);
    assert.equal(document.querySelector("#credit-list strong").textContent, "Deniz Kaya");
    assert.equal(document.querySelector("#credit-list input"), null);
    document.querySelector("#credit-list button").click();
    assert.deepEqual(directors.getSelection(), []);
    assert.deepEqual(actors.getSelection(), [{ actorID: 7, characterName: "Ateş" }]);
    await directors.loadSelection(10);
    assert.equal(directors.getSelection(), undefined);
    assert.ok(document.querySelector("#pick-directors").disabled);
    await directors.loadSelection(-1);
    assert.deepEqual(directors.getSelection(), []);
});

test("Ortak istek ayarları diğer jQuery çağrılarını etkilemiyor", async () => {
    const html = await $.ajax({ url: root + "panels/movie" });
    assert.match(html, /id="film-player"/);
    assert.equal($.ajaxSettings.headers?.Authorization, undefined);
    assert.equal($.ajaxSettings.timeout ?? 0, 0);
});

test("Fotoğraf ve video seçiminde dosya türleri ve boyut sınırları korunuyor", async () => {
    const { validImage, validVideo } = await import("../../MovieProject/wwwroot/js/admin/uploads.js");
    assert.ok(validImage({ type: "image/webp", size: 5 * 1024 ** 2 }));
    assert.ok(!validImage({ type: "image/jpeg", size: 0 }));
    assert.ok(!validImage({ type: "image/png", size: 5 * 1024 ** 2 + 1 }));
    assert.ok(!validImage({ type: "image/gif", size: 100 }));
    assert.ok(validVideo({ name: "Film.MKV", size: 20 * 1024 ** 3 }));
    assert.ok(!validVideo({ name: "Film.mp4", size: 20 * 1024 ** 3 + 1 }));
    assert.ok(!validVideo({ name: "Film.mp4.txt", size: 50 }));
});

test("Video hedefi, false değeri ve DELETE gövdesi doğru aktarılıyor", async () => {
    const videos = await service("videos");
    const series = await service("series");
    const { episodeKey } = await import("../../MovieProject/wwwroot/js/core/media.js");
    await videos.status(3);
    assert.equal(requests.at(-1).path, "/Video/Status?movieID=3");
    await videos.status(episodeKey(3));
    assert.equal(requests.at(-1).path, "/Video/Status?episodeID=3");
    await videos.active(true);
    assert.match(requests.at(-1).path, /^\/Video\/Active\?includeReady=true&episodes=true$/i);
    await series.publish(3, false);
    assert.equal(requests.at(-1).body, "false");
    await videos.deleteVideo("episode:3", "/test/master.m3u8", true);
    const last = requests.at(-1);
    assert.equal(last.method, "DELETE");
    assert.match(last.path, /^\/Video\/Delete\?episodeID=3&pending=true$/i);
    assert.equal(JSON.parse(last.body), "/test/master.m3u8");
    await videos.cancel(9, "27bbd064-2722-48f7-8948-b9f32c8fb325");
    assert.match(requests.at(-1).path, /^\/Video\/Cancel\?movieID=9&jobID=/);
});

test("Video dosyası doğrudan yükleniyor ve devam eden yükleme iptal edilebiliyor", async () => {
    const videos = await service("videos");
    const file = new File(["test-video"], "test.mp4", { type: "video/mp4" });
    const controller = new AbortController();
    const updates = [];
    await videos.uploadVideo("episode:3", file, (n) => updates.push(n), controller.signal);
    const request = requests.at(-1);
    assert.equal(request.path, "/Video/Upload?episodeID=3");
    assert.equal(request.method, "PUT");
    assert.match(request.headers.authorization, /^Bearer test\./);
    assert.equal(request.headers["content-type"], "application/octet-stream");
    assert.equal(request.body, "test-video");
    assert.equal(updates.at(-1), 100);
    await videos.uploadVideo(3, file, () => {}, controller.signal);
    assert.equal(requests.at(-1).path, "/Video/Upload?movieID=3");
    const upload = videos.uploadVideo(9, file, () => {}, controller.signal);
    controller.abort();
    await assert.rejects(upload, /Yükleme iptal edildi/);
});

test("Çakışma kodu ve gövdesiz 401 oturum olayı korunuyor", async () => {
    const showcase = await service("showcase");
    const users = await service("users");
    let expired = false;
    window.addEventListener("session-expired", () => {
        expired = true;
    });
    await assert.rejects(showcase.save([3, 9], [9]), { status: 409, message: "Sıralama değişti." });
    assert.equal(expired, false);
    await assert.rejects(users.list(), { status: 401 });
    assert.equal(expired, true);
});

test("Eski 401 yeni oturumu kapatmıyor ve girişsiz oy isteği gönderilmiyor", async () => {
    const users = await service("users");
    const reactions = await service("reactions");
    const { session, startSession, endSession } =
        await import("../../MovieProject/wwwroot/js/core/session.js");
    let expired = false;
    window.addEventListener("session-expired", () => {
        expired = true;
    });
    const oldRequest = users.list();
    startSession({ accessToken: session.accessToken + "2", refreshToken: "new" });
    await assert.rejects(oldRequest, { status: 401 });
    assert.equal(expired, false);
    endSession();
    const count = requests.length;
    await assert.rejects(reactions.save(9, true), /Lütfen giriş yapın/);
    assert.equal(requests.length, count);
});

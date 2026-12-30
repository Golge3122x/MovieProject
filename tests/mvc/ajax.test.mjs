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
    for (const key of ["document", "sessionStorage", "Event", "FormData", "File", "XMLHttpRequest"])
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
    await series.savePart("Episode", { episodeID: 3 }, file);
    assert.equal(requests.at(-1).path, "/Series/SaveEpisode");
    assert.match(requests.at(-1).body, /name="data"/);
    assert.match(requests.at(-1).body, /image-data/);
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

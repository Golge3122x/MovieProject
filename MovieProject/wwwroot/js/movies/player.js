import { posterAddress } from "../catalog/poster.js";
import { mediaUrl } from "../core/media.js";
import { find, icon } from "../core/ui.js";

export function createPlayer() {
    const watch = find("#watch-film");
    const root = find("#film-player");
    let started = false;
    const get = (selector) => root.querySelector(selector);
    const screen = get(".player-screen");
    const video = get("video");
    const bottom = get(".player-bottom");
    const wait = get(".player-wait");
    const failure = get(".player-failure");
    const center = get("#player-center");
    const toggle = get("#player-toggle");
    const mute = get("#player-mute");
    const full = get("#player-full");
    const volume = get(".volume input");
    const seek = get(".timeline input");
    const preview = get("output");
    const speed = get(".speed");
    const quality = get(".quality");
    const current = get(".player-time span");
    const total = get(".player-time span:last-child");
    const number = new Intl.NumberFormat("tr-TR");
    let source = "";
    let hls;
    let library;
    let generation = 0;
    let hideTimer;
    let waitTimer;
    let stallTimer;
    let frameCallback;
    let lastFrameTime;
    let bufferWait;
    let hold;
    let suppressClick = false;

    // Ana sayfa ve film detayında ağ isteği yok. Kütüphane ilk HLS oynatımında yüklenir.
    function loadHls() {
        if (!library)
            library = new Promise((resolve) => {
                const script = document.createElement("script");
                script.src = root.dataset.hls;
                script.onload = () => resolve(window.Hls);
                script.onerror = () => {
                    library = null;
                    script.remove();
                    resolve(null);
                };
                document.head.append(script);
            });
        return library;
    }

    function reveal() {
        clearTimeout(hideTimer);
        screen.classList.remove("idle");
        if (!video.paused)
            hideTimer = setTimeout(() => {
                if (
                    !video.paused &&
                    !get('[aria-expanded="true"]') &&
                    !get(":focus-visible:not(.player-screen)")
                )
                    screen.classList.add("idle");
            }, 3000);
    }

    function menus(except) {
        for (const setting of [speed, quality]) {
            if (setting === except) continue;
            setting.firstElementChild.setAttribute("aria-expanded", "false");
            setting.lastElementChild.hidden = true;
        }
    }

    for (const setting of [speed, quality]) {
        const button = setting.firstElementChild;
        const panel = setting.lastElementChild;
        button.addEventListener("click", () => {
            menus(setting);
            panel.hidden = !panel.hidden;
            button.setAttribute("aria-expanded", String(!panel.hidden));
            if (!panel.hidden)
                panel.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
            reveal();
        });
        setting.addEventListener("focusout", (event) => {
            if (event.relatedTarget && !setting.contains(event.relatedTarget)) menus();
        });
    }

    function choices(setting, options, selected, choose) {
        const panel = setting.lastElementChild;
        panel.replaceChildren(panel.firstElementChild);
        for (const [value, label] of options) {
            const button = document.createElement("button");
            button.type = "button";
            button.setAttribute("aria-pressed", String(selected === value));
            button.append(label, icon("check"));
            button.addEventListener("click", () => {
                for (const item of panel.querySelectorAll("button"))
                    item.setAttribute("aria-pressed", String(item === button));
                setting.querySelector("b").textContent = label;
                choose(value);
                menus();
                setting.firstElementChild.focus({ preventScroll: true });
                reveal();
            });
            panel.append(button);
        }
    }

    function clock(seconds) {
        const s = Math.max(0, Math.floor(seconds || 0));
        const pad = (n) => String(n).padStart(2, "0");
        const m = Math.floor(s / 60) % 60;
        return (s >= 3600 ? Math.floor(s / 3600) + ":" + pad(m) : m) + ":" + pad(s % 60);
    }

    function timeline() {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        seek.disabled = !duration;
        seek.max = duration || 1;
        seek.value = video.currentTime;
        current.textContent = clock(video.currentTime);
        total.textContent = clock(duration);
        seek.setAttribute("aria-valuetext", current.textContent + " / " + total.textContent);
        let buffered = 0;
        for (let i = 0; i < video.buffered.length; i++)
            if (video.buffered.start(i) <= video.currentTime + 0.15) buffered = video.buffered.end(i);
        seek.style.setProperty("--played", (100 * video.currentTime) / (duration || 1) + "%");
        seek.style.setProperty("--buffer", Math.min(100, (100 * buffered) / (duration || 1)) + "%");
    }

    function sound() {
        const silent = video.muted || !video.volume;
        mute.classList.toggle("muted", silent);
        mute.querySelector("span").textContent = silent ? "Sesi aç" : "Sesi kapat";
        volume.value = silent ? 0 : video.volume;
        volume.style.setProperty("--played", 100 * volume.valueAsNumber + "%");
    }

    function playback() {
        const paused = video.paused && !bufferWait?.resume;
        const playIcon = video.ended ? "#refresh" : "#play";
        const playLabel = video.ended ? "Baştan oynat" : "Oynat";
        const showPlay = paused || video.ended;
        const label = showPlay ? playLabel : "Duraklat";
        toggle.querySelector("use").setAttribute("href", showPlay ? playIcon : "#pause");
        toggle.querySelector("span").textContent = label;
        center.querySelector("span").textContent = label;
        center.querySelector("use").setAttribute("href", playIcon);
        center.hidden = !paused || !!waitTimer || !wait.hidden || !failure.hidden;
        reveal();
    }

    function loading(busy) {
        if (busy) {
            if (root.hidden || !failure.hidden || waitTimer || !wait.hidden) return;
            // Kısa tampon geçişlerinde göstergenin yanıp sönmesini önle.
            waitTimer = setTimeout(() => {
                waitTimer = null;
                wait.hidden = false;
            }, 180);
        } else {
            clearTimeout(waitTimer);
            waitTimer = null;
            wait.hidden = true;
        }
        playback();
    }

    function stopFrameWatch() {
        clearInterval(stallTimer);
        if (frameCallback != null) video.cancelVideoFrameCallback(frameCallback);
        frameCallback = null;
        lastFrameTime = undefined;
    }

    function watchFrames() {
        stopFrameWatch();
        const onFrame = (_, frame) => {
            lastFrameTime = frame.mediaTime;
            frameCallback = video.requestVideoFrameCallback(onFrame);
        };
        if (video.requestVideoFrameCallback) frameCallback = video.requestVideoFrameCallback(onFrame);
        const progress = () =>
            frameCallback != null
                ? lastFrameTime
                : (video.getVideoPlaybackQuality?.().totalVideoFrames ?? video.currentTime);
        let previous = progress();
        let lastChange = performance.now();
        stallTimer = setInterval(() => {
            const currentFrame = progress();
            if (
                document.hidden ||
                video.paused ||
                video.seeking ||
                video.ended ||
                currentFrame !== previous
            ) {
                previous = currentFrame;
                lastChange = performance.now();
            } else if (performance.now() - lastChange >= 550) {
                // Ses saati ilerlese bile ekrana yeni kare gelmemiş olabilir.
                const position = lastFrameTime ?? video.currentTime;
                waitForVideo();
                waitForFrame(position);
            }
        }, 200);
    }

    function waitForVideo(level = null) {
        const resume = bufferWait?.resume ?? !video.paused;
        stopFrameWatch();
        bufferWait = { level, resume };
        video.pause();
        clearTimeout(waitTimer);
        waitTimer = null;
        wait.hidden = !resume;
        playback();
    }

    function setResume(resume) {
        bufferWait.resume = resume;
        wait.hidden = !resume;
        playback();
    }

    // Tampon dolsa bile eski görüntü ekranda kalabilir. Duraklatılmış videoda
    // konumu yeniden seçerek o konumun karesini çizdir, ardından sesi başlat.
    function waitForFrame(position, height) {
        const pending = bufferWait;
        pending.needsFrame = true;
        if (video.requestVideoFrameCallback) {
            const onFrame = (_, frame) => {
                if (bufferWait !== pending) return;
                if (
                    (height && frame.height !== height) ||
                    Math.abs(frame.mediaTime - video.currentTime) > 0.5
                ) {
                    frameCallback = video.requestVideoFrameCallback(onFrame);
                    return;
                }
                frameCallback = null;
                pending.needsFrame = false;
                resumeWhenReady();
            };
            frameCallback = video.requestVideoFrameCallback(onFrame);
        } else {
            pending.awaitSeek = true;
        }
        // Çözücüden hiç kare gelmezse yeniden deneme düğmesini göster.
        stallTimer = setTimeout(() => {
            if (bufferWait === pending) fail();
        }, 12000);
        video.currentTime = position;
    }

    function resumeWhenReady() {
        if (
            !bufferWait ||
            bufferWait.level !== null ||
            bufferWait.needsFrame ||
            video.seeking ||
            video.readyState < video.HAVE_FUTURE_DATA
        )
            return;
        if (bufferWait.requestFrame) {
            bufferWait.requestFrame = false;
            waitForFrame(video.currentTime);
            return;
        }
        const resume = bufferWait.resume;
        stopFrameWatch();
        bufferWait = null;
        if (resume) play();
        else loading(false);
    }

    function stopWaiting() {
        stopFrameWatch();
        bufferWait = null;
        loading(false);
    }

    function fail() {
        if (!started || root.hidden || !failure.hidden) return;
        endHold();
        video.pause();
        hls?.stopLoad();
        menus();
        bottom.hidden = true;
        failure.hidden = false;
        stopWaiting();
    }

    async function play() {
        const id = generation;
        try {
            await video.play();
        } catch (error) {
            if (id !== generation || error.name === "AbortError") return;
            if (error.name === "NotAllowedError") loading(false);
            else fail();
        }
    }

    function reset() {
        generation++;
        started = false;
        stopWaiting();
        clearTimeout(hideTimer);
        menus();
        hls?.destroy();
        hls = null;
        video.pause();
        video.removeAttribute("src");
        video.load();
        preview.hidden = true;
        quality.hidden = true;
    }

    async function start() {
        // load() çağrısından önce kapağı kaldır, yükleme sırasında yeniden çizilmesin.
        video.removeAttribute("poster");
        reset();
        started = true;
        root.classList.remove("unplayed");
        const id = generation;
        failure.hidden = true;
        bottom.hidden = false;
        loading(true);
        sound();
        timeline();
        video.playbackRate = 1;
        speed.querySelector("b").textContent = "1×";
        choices(
            speed,
            [0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => [n, number.format(n) + "×"]),
            1,
            (value) => {
                endHold();
                video.playbackRate = value;
            }
        );
        if (/\.m3u8(?:[?#]|$)/i.test(source)) {
            const Hls = await loadHls();
            // Beklerken kullanıcı pencereyi kapatmış veya başka bir film açmış olabilir.
            if (id !== generation || root.hidden) return;
            if (Hls?.isSupported()) {
                const stream = (hls = new Hls({ maxBufferLength: 25, backBufferLength: 30 }));
                let recovered = false;
                stream.on(Hls.Events.ERROR, (_, data) => {
                    if (!data.fatal || id !== generation) return;
                    if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
                        recovered = true;
                        stream.recoverMediaError();
                    } else fail();
                });
                stream.on(Hls.Events.MANIFEST_PARSED, () => {
                    if (id !== generation) return;
                    const levels = stream.levels
                        .map((level, index) => [index, level.height + "p"])
                        .reverse();
                    quality.hidden = levels.length < 2;
                    quality.querySelector("b").textContent = "Otomatik";
                    choices(quality, [[-1, "Otomatik"], ...levels], -1, (value) => {
                        // -1 ile hız ölçümüne dayalı otomatik kalite seçimine dön.
                        if (value === -1 && stream.autoLevelEnabled && !bufferWait) return;
                        if (!bufferWait && stream.currentLevel === value) {
                            stream.loadLevel = value;
                            return;
                        }
                        waitForVideo(value);
                        stream.currentLevel = value;
                    });
                    play();
                });
                stream.on(Hls.Events.FRAG_BUFFERED, (_, { frag }) => {
                    if (id !== generation || bufferWait?.level == null || frag.type !== "main") return;
                    if (bufferWait.level !== -1 && frag.level !== bufferWait.level) return;
                    if (frag.end < video.currentTime || frag.start > video.currentTime + 0.25) return;
                    bufferWait.level = null;
                    waitForFrame(video.currentTime, stream.levels[frag.level]?.height);
                });
                stream.on(Hls.Events.LEVEL_SWITCHED, (_, { level }) => {
                    if (stream.autoLevelEnabled && stream.levels[level])
                        quality.querySelector("b").textContent =
                            "Oto · " + stream.levels[level].height + "p";
                });
                stream.loadSource(source);
                stream.attachMedia(video);
                return;
            }
            if (!video.canPlayType("application/vnd.apple.mpegurl")) return fail();
        }
        // Yerleşik HLS destekleyen tarayıcılar ve önceden kaydedilmiş MP4 adresleri.
        video.src = source;
        play();
    }

    function togglePlay() {
        if (bufferWait) return setResume(!bufferWait.resume);
        if (!started) return begin();
        if (video.paused) play();
        else video.pause();
    }

    function skip(seconds) {
        if (!seek.disabled)
            video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
    }

    function toggleSound() {
        if (!video.volume) {
            video.volume = 0.75;
            video.muted = false;
        } else video.muted = !video.muted;
    }

    async function fullscreen() {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else if (screen.requestFullscreen) await screen.requestFullscreen();
            else video.webkitEnterFullscreen();
        } catch {
            reveal();
        }
    }

    full.hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen;
    document.addEventListener("fullscreenchange", () => {
        const active = document.fullscreenElement === screen;
        full.querySelector("span").textContent = active ? "Tam ekrandan çık" : "Tam ekran";
        full.querySelector("path").setAttribute(
            "d",
            active ? "M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5" : "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"
        );
    });
    function begin() {
        if (!source || root.hidden) return;
        screen.focus({ preventScroll: true });
        if (!started || !failure.hidden) start();
        else if (bufferWait) setResume(true);
        else if (video.paused) play();
    }

    // Kısa basışta oynat/duraklat kararını tuş bırakılana kadar beklet.
    function startHold(key) {
        if (hold) return;
        hold = { key };
        hold.timer = setTimeout(() => {
            if (key !== "Space") {
                // Parmağı veya fareyi görüntünün dışına taşısa da bırakma olayını al.
                try {
                    screen.setPointerCapture(key);
                } catch {
                    return endHold();
                }
                suppressClick = true;
            }
            if (!started) begin();
            else if (bufferWait) setResume(true);
            else if (video.paused) play();
            hold.rate = video.playbackRate;
            video.playbackRate = 2;
            screen.classList.add("boosting");
        }, 350);
    }

    function endHold() {
        if (!hold) return;
        clearTimeout(hold.timer);
        if (hold.rate !== undefined) {
            video.playbackRate = hold.rate;
            screen.classList.remove("boosting");
        }
        hold = null;
    }

    screen.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        suppressClick = false;
        if (event.target !== video && !center.contains(event.target)) return;
        if (!failure.hidden || get('[aria-expanded="true"]')) return;
        startHold(event.pointerId);
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
        document.addEventListener(
            name,
            (event) => {
                if (event.pointerId !== hold?.key) return;
                if (name === "lostpointercapture" && event.target !== screen) return;
                endHold();
            },
            true
        );
    }
    screen.addEventListener("contextmenu", (event) => {
        if (event.pointerType === "touch" || (hold && hold.key !== "Space")) event.preventDefault();
    });
    window.addEventListener("blur", endHold);
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) endHold();
    });

    watch.addEventListener("click", () => {
        root.scrollIntoView({ block: "center" });
        begin();
    });
    root.addEventListener("click", (event) => {
        if (!event.target.closest(".player-setting")) menus();
    });
    root.addEventListener("focusout", (event) => {
        if (!root.contains(event.relatedTarget)) menus();
    });
    screen.addEventListener("pointermove", (event) => {
        if (event.pointerType === "mouse") reveal();
    });
    screen.addEventListener("focusin", reveal);
    video.addEventListener("click", (event) => {
        if (suppressClick) return;
        if (
            get('[aria-expanded="true"]') ||
            (event.pointerType === "touch" && screen.classList.contains("idle"))
        )
            reveal();
        else togglePlay();
    });
    video.addEventListener("dblclick", () => {
        if (!suppressClick) fullscreen();
    });
    video.addEventListener("error", () => {
        if (started && video.error && !hls) fail();
    });
    for (const event of ["timeupdate", "durationchange", "progress"])
        video.addEventListener(event, timeline);
    video.addEventListener("playing", () => {
        if (video.paused || bufferWait) return;
        if (hold?.rate !== undefined) video.playbackRate = 2;
        stopWaiting();
        watchFrames();
    });
    for (const event of ["pause", "ended"])
        video.addEventListener(event, () => {
            if ((bufferWait && !video.ended) || !video.paused) return;
            if (video.paused) endHold();
            stopWaiting();
        });
    video.addEventListener("play", () => {
        if (bufferWait && !video.paused) video.pause();
        playback();
    });
    for (const event of ["waiting", "seeking", "stalled"]) {
        video.addEventListener(event, () => {
            if (
                !video.paused &&
                !video.ended &&
                (video.seeking || video.readyState < video.HAVE_FUTURE_DATA)
            ) {
                waitForVideo();
                bufferWait.requestFrame = true;
            }
        });
    }
    video.addEventListener("seeked", () => {
        if (bufferWait?.awaitSeek) bufferWait.needsFrame = false;
        resumeWhenReady();
    });
    for (const event of ["canplay", "progress"]) video.addEventListener(event, resumeWhenReady);
    video.addEventListener("volumechange", sound);
    seek.addEventListener("input", () => {
        video.currentTime = seek.valueAsNumber;
        reveal();
    });
    seek.addEventListener("pointermove", (event) => {
        if (seek.disabled) return;
        const rect = seek.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        preview.textContent = clock(ratio * video.duration);
        preview.style.left = "clamp(32px, " + 100 * ratio + "%, 100% - 32px)";
        preview.hidden = false;
    });
    seek.addEventListener("pointerleave", () => (preview.hidden = true));
    volume.addEventListener("input", () => {
        video.muted = false;
        video.volume = volume.valueAsNumber;
    });
    for (const button of root.querySelectorAll("[data-skip]"))
        button.addEventListener("click", () => skip(Number(button.dataset.skip)));
    toggle.addEventListener("click", togglePlay);
    center.addEventListener("click", togglePlay);
    mute.addEventListener("click", toggleSound);
    full.addEventListener("click", fullscreen);
    failure.querySelector("button").addEventListener("click", start);
    function acceptsShortcut(event) {
        if (
            !source ||
            root.closest("[hidden]") ||
            !failure.hidden ||
            document.hidden ||
            event.defaultPrevented ||
            event.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            document.querySelector("dialog[open]")
        )
            return false;
        const target = event.target;
        if (root.contains(target)) return !target.closest(".player-setting > div");
        if (
            target.isContentEditable ||
            target.closest("input, textarea, select, [role=textbox], [role=slider]")
        )
            return false;
        return event.key !== " " || !target.closest("button, a, [role=button]");
    }

    // Oynatıcı sayfaya gömülü. Kısayollar için önce videoya tıklamak gerekmez.
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            const open = get('[aria-expanded="true"]');
            if (open) {
                menus();
                open.focus();
            }
            return;
        }
        if (!acceptsShortcut(event)) return;
        switch (event.key.toLowerCase()) {
            case " ":
                if (!event.repeat) startHold("Space");
                break;
            case "k":
                if (!event.repeat) togglePlay();
                break;
            case "arrowright":
            case "l":
                skip(10);
                break;
            case "arrowleft":
            case "j":
                skip(-10);
                break;
            case "arrowup":
            case "arrowdown":
                video.volume = Math.min(
                    1,
                    Math.max(0, video.volume + (event.key === "ArrowUp" ? 0.05 : -0.05))
                );
                video.muted = false;
                break;
            case "m":
                if (!event.repeat) toggleSound();
                break;
            case "f":
                if (!event.repeat) fullscreen();
                break;
            default:
                return;
        }
        reveal();
        event.preventDefault();
    });
    document.addEventListener("keyup", (event) => {
        if (event.key !== " " || hold?.key !== "Space") return;
        const tap = hold.rate === undefined && acceptsShortcut(event);
        endHold();
        event.preventDefault();
        if (tap) togglePlay();
    });

    return {
        close() {
            endHold();
            if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
            source = "";
            root.hidden = watch.hidden = true;
            reset();
            video.removeAttribute("poster");
        },
        setMovie(movie, autoplay = false) {
            endHold();
            if (started) reset();
            source = mediaUrl(movie.videoPath);
            root.hidden = watch.hidden = !source;
            root.classList.add("unplayed");
            get("#player-title").textContent = movie.movieName;
            const photo = posterAddress(movie.photoPath);
            if (photo) video.poster = photo;
            else video.removeAttribute("poster");
            bottom.hidden = failure.hidden = true;
            loading(false);
            if (autoplay) begin();
        }
    };
}

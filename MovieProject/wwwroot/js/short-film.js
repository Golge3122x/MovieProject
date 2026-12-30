"use strict";

(() => {
    const footer = document.querySelector(".cinema-footer");
    const reel = footer.querySelector(".film-reel");
    const wheels = footer.querySelectorAll(".wheel");
    const button = footer.querySelector(".short-film");
    const film = button.querySelector("video");
    const motion = cinemaMotion;
    const sounds = typeof cinemaSound === "undefined" ? null : cinemaSound;
    const pixelsPerSecond = 80;
    const cursor = document.createElement("span");
    cursor.className = "reel-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.textContent = "↔";
    let edgeFrame;
    let frame;
    let position = 0;
    let pendingSeek = false;
    let visible = false;
    let playing = false;
    let resumeOnEnter = false;
    let drag = null;
    let didDrag = false;

    footer.querySelector("[data-action=top]").addEventListener("click", () => {
        const home = document.querySelector("#home");
        if (home && !home.hidden && location.hash !== "#anasayfa") location.hash = "#anasayfa";
        else window.scrollTo(0, 0);
    });

    function setPlaying(value) {
        if (frame != null) film.cancelVideoFrameCallback(frame);
        frame = null;
        playing = value;
        button.classList.toggle("playing", value);
        if (!value && !film.paused) film.pause();
    }

    function updatePosition(seconds) {
        position = Math.max(0, Math.min(film.duration || Infinity, seconds));
        for (const wheel of wheels) wheel.style.rotate = position * 210 + "deg";
        if (film.duration) button.style.setProperty("--elapsed", position / film.duration);
    }

    // Sarma sırasında tarayıcı bir kareyi çözerken sadece son hedefi sakla.
    function applySeek() {
        if (!pendingSeek || !film.readyState || film.seeking) return;
        pendingSeek = false;
        updatePosition(position);
        if (Math.abs(film.currentTime - position) > 0.001) film.currentTime = position;
    }

    function reveal() {
        if (visible && !pendingSeek && film.readyState >= 2) button.classList.add("showing");
    }

    function seek(seconds) {
        visible = true;
        if (!film.src || film.error) {
            film.preload = "auto";
            film.src = film.dataset.src;
        }
        updatePosition(seconds);
        pendingSeek = true;
        applySeek();
        reveal();
    }

    function syncPlayback() {
        if (!playing) return;
        if (!pendingSeek && !film.seeking) updatePosition(film.currentTime);
        frame = film.requestVideoFrameCallback?.(syncPlayback);
    }

    function play(from = position) {
        seek(from);
        setPlaying(true);
        film.play().catch((error) => {
            if (error.name !== "AbortError") fadeOut();
        });
        syncPlayback();
    }

    function fadeOut() {
        resumeOnEnter = playing;
        visible = false;
        setPlaying(false);
        button.classList.remove("showing");
        sounds?.stop("projector");
    }

    function reset() {
        if (drag) endDrag(false);
        pendingSeek = false;
        position = 0;
        fadeOut();
        for (const wheel of wheels) wheel.style.removeProperty("rotate");
    }

    film.addEventListener("loadedmetadata", applySeek);
    film.addEventListener("loadeddata", reveal);
    film.addEventListener("playing", reveal);
    film.addEventListener("seeked", () => {
        applySeek();
        reveal();
    });
    if (!film.requestVideoFrameCallback) film.addEventListener("timeupdate", syncPlayback);
    film.addEventListener("ended", () => {
        if (!playing || pendingSeek) return;
        updatePosition(film.duration);
        fadeOut();
    });
    film.addEventListener("error", fadeOut);

    footer.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse" || motion.matches || playing || drag) return;
        // Solma bitmeden geri dönülürse görüntüyü başa atlatma.
        if (Number(getComputedStyle(film).opacity) > 0 && position < film.duration) {
            if (resumeOnEnter) play();
            else seek(position);
        } else play(0);
    });
    footer.addEventListener("pointerleave", (event) => {
        if (event.pointerType === "mouse" && !drag && !motion.matches) fadeOut();
    });
    button.addEventListener("click", (event) => {
        if (event.detail && didDrag) return;
        if (playing) {
            setPlaying(false);
            sounds?.stop("projector");
            sounds?.play("brake");
        } else {
            sounds?.stop("brake");
            sounds?.play("projector");
            play(position === film.duration ? 0 : position);
        }
    });

    // Küçük makara ve projektörün iki makarası aynı filmi sarar.
    function beginDrag(event) {
        if (!event.isPrimary || event.button !== 0 || drag) return;
        didDrag = false;
        if (event.currentTarget === button && !event.target.closest(".wheel")) return;
        drag = {
            id: event.pointerId,
            control: event.currentTarget,
            resume: playing,
            x: event.clientX,
            mouse: event.pointerType === "mouse",
            cursorX: event.clientX,
            cursorY: event.clientY
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    // Dokunmatik ekranlarda ve işaretçi kilidi yoksa kenarda basılı tutarak sar.
    function windAtEdge() {
        cancelAnimationFrame(edgeFrame);
        const margin = 8;
        if (drag.x > margin && drag.x < innerWidth - margin) return;
        const direction = drag.x <= margin ? -1 : 1;
        let last = performance.now();
        function advance(now) {
            if (!drag || drag.locked) return;
            const elapsed = Math.max(0, Math.min(now - last, 80));
            last = now;
            seek(position + direction * elapsed * 0.002);
            if (position > 0 && position < (film.duration || Infinity))
                edgeFrame = requestAnimationFrame(advance);
        }
        edgeFrame = requestAnimationFrame(advance);
    }

    function wind(event) {
        if (event.pointerId !== drag?.id || drag.locked || document.pointerLockElement === drag.control)
            return;
        const delta = event.clientX - drag.x;
        if (!didDrag) {
            if (Math.abs(delta) < 4) return;
            didDrag = true;
            setPlaying(false);
            sounds?.stop("projector");
            sounds?.play("sprocket");
            footer.classList.add("winding");
            if (drag.mouse && drag.control.requestPointerLock) {
                // İzin verilmezse normal sürükleme ve kenarda sarma devam eder.
                drag.control.requestPointerLock()?.catch(() => {});
            }
        }
        // Ekranın iki kenarında da aynı mesafe aynı süreyi sarar.
        seek(position + delta / pixelsPerSecond);
        drag.x = event.clientX;
        windAtEdge();
    }

    document.addEventListener("pointerlockchange", () => {
        const locked = document.pointerLockElement;
        if (locked === reel || locked === button) {
            if (locked !== drag?.control) return document.exitPointerLock();
            drag.locked = true;
            drag.lockedAt = performance.now();
            cancelAnimationFrame(edgeFrame);
            // Kilit alınana kadar fare ilerlese bile imleci ilk basılan noktada göster.
            cursor.style.left = drag.cursorX + "px";
            cursor.style.top = drag.cursorY + "px";
            document.body.append(cursor);
        } else if (drag?.locked) {
            endDrag(drag.resume);
        }
    });

    // Kilitliyken gerçek imleç sabit kalır. Görsel imleç karşı kenardan devam eder.
    document.addEventListener("mousemove", (event) => {
        if (!drag?.locked || document.pointerLockElement !== drag.control || !event.movementX) return;
        const width = document.documentElement.clientWidth;
        // Kilit açılırken merkezleme birkaç normal hareketten sonra da gelebilir.
        // Dikey hareket ve ekran ölçeği bu sırada tarayıcıya göre değişir.
        const dx = event.movementX;
        const starting = performance.now() - drag.lockedAt < 200;
        const toCenter = width / 2 - drag.x;
        if (starting && Math.abs(dx) > width / 4) return;
        if (Math.abs(dx) > width / 6 && Math.abs(dx - toCenter) < 32) return;
        drag.cursorX = (((drag.cursorX + dx) % width) + width) % width;
        cursor.style.left = drag.cursorX + "px";
        seek(position + dx / pixelsPerSecond);
    });

    function endDrag(resume) {
        cancelAnimationFrame(edgeFrame);
        cursor.remove();
        if (document.pointerLockElement === drag.control) document.exitPointerLock();
        drag = null;
        if (!didDrag) return;
        footer.classList.remove("winding");
        sounds?.stop("sprocket");
        if (resume && position < (film.duration || Infinity)) play();
        else setPlaying(false);
    }

    for (const control of [reel, button]) {
        control.addEventListener("pointerdown", beginDrag);
        control.addEventListener("pointermove", wind);
    }
    function release(event) {
        if (event.pointerId === drag?.id) endDrag(drag.resume);
    }
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    window.addEventListener("blur", () => {
        if (drag) endDrag(false);
    });

    reel.addEventListener("click", (event) => {
        if (event.detail && didDrag) return;
        sounds?.stop("projector");
        sounds?.play("reel");
        play(0);
    });
    reel.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
        event.preventDefault();
        const target = event.key === "Home" ? 0 : position + (event.key === "ArrowRight" ? 1 : -1);
        if (playing) play(target);
        else {
            seek(target);
            setPlaying(false);
        }
    });

    motion.addEventListener("change", reset);
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) reset();
    });
    new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) reset();
    }).observe(footer);
})();

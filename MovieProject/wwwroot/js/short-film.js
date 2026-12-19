"use strict";

(() => {
    const footer = document.querySelector(".cinema-footer");
    const reel = footer.querySelector(".film-reel");
    const hint = reel.querySelector(".reel-hint");
    const wheels = footer.querySelectorAll(".wheel");
    const button = footer.querySelector(".short-film");
    const canvas = button.querySelector("canvas");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sounds = typeof cinemaSound === "undefined" ? null : cinemaSound;
    const pixelsPerSecond = 80;
    const cursor = document.createElement("span");
    cursor.className = "reel-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.textContent = "↔";
    let edgeFrame;
    let film;
    let frame;
    let position = 0;
    let playing = false;
    let resumeOnEnter = false;
    let drag = null;
    let didDrag = false;
    const dragHint = hint.textContent;

    footer.querySelector("[data-action=top]").addEventListener("click", () => {
        const home = document.querySelector("#home");
        if (home && !home.hidden && location.hash !== "#anasayfa") location.hash = "#anasayfa";
        else window.scrollTo(0, 0);
    });

    function setPlaying(value) {
        cancelAnimationFrame(frame);
        playing = value;
        button.classList.toggle("playing", value);
        const action = playing ? "duraklat" : position > 0 && position < film?.duration ? "sürdür" : "başlat";
        button.setAttribute("aria-label", "Gece Ekspresi’ni " + action);
    }

    function seek(seconds) {
        film ??= createNightExpress(canvas);
        position = Math.max(0, Math.min(film.duration, seconds));
        film.draw(position);
        button.classList.add("showing");
        for (const wheel of wheels) wheel.style.rotate = position * 210 + "deg";
        button.style.setProperty("--elapsed", position / film.duration);
        if (didDrag && drag) {
            const seconds = position.toFixed(1).padStart(4, "0").replace(".", ",");
            hint.textContent = "00:" + seconds + " / 00:" + film.duration;
        }
    }

    function play(from = position) {
        seek(from);
        setPlaying(true);
        const start = performance.now() - position * 1000;
        let lastTick = Math.floor(position * 24);
        function advance(now) {
            const seconds = (now - start) / 1000;
            if (seconds >= film.duration) {
                seek(film.duration);
                fadeOut();
                return;
            }
            const tick = Math.floor(seconds * 24);
            if (tick > lastTick) {
                seek(tick / 24);
                lastTick = tick;
            }
            frame = requestAnimationFrame(advance);
        }
        frame = requestAnimationFrame(advance);
    }

    function fadeOut() {
        resumeOnEnter = playing;
        setPlaying(false);
        button.classList.remove("showing");
        sounds?.stop("projector");
    }

    function reset() {
        if (drag) endDrag(false);
        position = 0;
        fadeOut();
        for (const wheel of wheels) wheel.style.removeProperty("rotate");
    }

    footer.addEventListener("pointerenter", event => {
        if (event.pointerType !== "mouse" || motion.matches || playing || drag) return;
        // Solma bitmeden geri dönülürse görüntüyü başa atlatma.
        if (Number(getComputedStyle(canvas).opacity) > 0 && position < film?.duration) {
            if (resumeOnEnter) play();
            else seek(position);
        } else play(0);
    });
    footer.addEventListener("pointerleave", event => {
        if (event.pointerType === "mouse" && !drag && !motion.matches) fadeOut();
    });
    button.addEventListener("click", event => {
        if (event.detail && didDrag) return;
        if (playing) {
            setPlaying(false);
            sounds?.stop("projector");
            sounds?.play("brake");
        } else {
            sounds?.stop("brake");
            sounds?.play("projector");
            play(position === film?.duration ? 0 : position);
        }
    });

    // Küçük makara ve projektörün iki makarası aynı filmi sarar.
    function beginDrag(event) {
        if (!event.isPrimary || event.button !== 0 || drag) return;
        didDrag = false;
        if (event.currentTarget === button && !event.target.closest(".wheel")) return;
        drag = {
            id: event.pointerId, control: event.currentTarget, resume: playing,
            x: event.clientX, mouse: event.pointerType === "mouse",
            cursorX: event.clientX, cursorY: event.clientY
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    // Dokunmatik ekranlarda ve işaretçi kilidi yoksa kenarda basılı tutarak sar.
    function windAtEdge() {
        cancelAnimationFrame(edgeFrame);
        const margin = 8;
        const direction = drag.x <= margin ? -1 : drag.x >= innerWidth - margin ? 1 : 0;
        if (!direction) return;
        let last = performance.now();
        function advance(now) {
            if (!drag || drag.locked) return;
            const elapsed = Math.max(0, Math.min(now - last, 80));
            last = now;
            seek(position + direction * elapsed * .002);
            if (position > 0 && position < film.duration) edgeFrame = requestAnimationFrame(advance);
        }
        edgeFrame = requestAnimationFrame(advance);
    }

    function wind(event) {
        if (event.pointerId !== drag?.id || drag.locked || document.pointerLockElement === drag.control) return;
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
    document.addEventListener("mousemove", event => {
        if (!drag?.locked || document.pointerLockElement !== drag.control || !event.movementX) return;
        const width = document.documentElement.clientWidth;
        // Kilit açılırken merkezleme birkaç normal hareketten sonra da gelebilir.
        // Dikey hareket ve ekran ölçeği bu sırada tarayıcıya göre değişir.
        const dx = event.movementX;
        const starting = performance.now() - drag.lockedAt < 200;
        const toCenter = width / 2 - drag.x;
        if (starting && Math.abs(dx) > width / 4) return;
        if (Math.abs(dx) > width / 6 && Math.abs(dx - toCenter) < 32) return;
        drag.cursorX = ((drag.cursorX + dx) % width + width) % width;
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
        hint.textContent = dragHint;
        sounds?.stop("sprocket");
        if (resume && position < film.duration) play();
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
    window.addEventListener("blur", () => { if (drag) endDrag(false); });

    reel.addEventListener("click", event => {
        if (event.detail && didDrag) return;
        sounds?.stop("projector");
        sounds?.play("reel");
        play(0);
    });
    reel.addEventListener("keydown", event => {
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
    document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });
    new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) reset(); }).observe(footer);
})();

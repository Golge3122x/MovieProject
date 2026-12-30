"use strict";

(() => {
    const page = document.querySelector(".missing");
    const strip = document.querySelector("#film-strip");
    const track = strip.querySelector(".film-track");
    const reel = strip.querySelector(".film-reel");
    const controls = strip.querySelector(".film-controls");
    const playback = page.querySelector(".film-playback");
    const status = strip.querySelector(".frame-status");
    const reducedMotion = cinemaMotion;
    let timer;
    let playing = false;
    let pointer = null;
    let origin = 0;
    let drag = 0;
    let reelTap = false;

    const screen = page.querySelector(".missing-content");
    const room = document.createElement("canvas");
    room.className = "auditorium";
    room.setAttribute("aria-hidden", "true");
    page.prepend(room);
    strip.after(strip.querySelector(".viewfinder"));

    if (!reducedMotion.matches) {
        const curtain = document.createElement("div");
        curtain.className = "stage-curtain";
        curtain.setAttribute("aria-hidden", "true");
        curtain.addEventListener("animationend", () => curtain.remove(), { once: true });
        screen.append(curtain);
    }

    // Metal bobin ve ışığı yansıtan rakamlar
    const number = page.querySelector(".frame-number");
    number.querySelector("defs").insertAdjacentHTML(
        "beforeend",
        `
        <linearGradient id="projection-white" x1="0" x2="0" y1="0" y2="1">
            <stop stop-color="#ffffff"/><stop offset=".62" stop-color="#fcfbf2"/><stop offset="1" stop-color="#ccd6db"/>
        </linearGradient>
        <linearGradient id="spool" x2=".65" y2="1">
            <stop stop-color="#fff"/><stop stop-color="currentColor" offset=".22"/>
            <stop stop-color="currentColor" offset=".64"/><stop stop-color="#76a4a1" offset="1"/>
        </linearGradient>`
    );
    number.style.fill = "url(#projection-white)";
    reel.querySelector("circle").setAttribute("fill", "url(#spool)");

    const lights = document.createElement("button");
    lights.className = "house-lights";
    lights.type = "button";
    lights.innerHTML = `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">
        <path d="M9 17h6m-5 4h4M9 14C9 12 5.5 11 5.5 7.5a6.5 6.5 0 0 1 13 0C18.5 11 15 12 15 14Z"/>
        <path d="M12 14V9m-2-2 2 2 2-2"/>
    </svg><span>Salon ışıkları</span>`;
    lights.setAttribute("aria-pressed", "false");
    playback.before(lights);
    lights.addEventListener("click", () => {
        const on = page.classList.toggle("lit");
        cinemaSound.play("switch");
        lights.setAttribute("aria-pressed", String(on));
        drawRoom();
    });

    const seats = [];
    const cat = document.createElement("button");
    cat.className = "cinema-cat";
    cat.type = "button";
    cat.innerHTML = `<svg viewBox="0 0 100 95" aria-hidden="true">
        <defs>
            <radialGradient id="fur" cx=".24" cy=".12" r=".86">
                <stop stop-color="#343044"/><stop offset=".62" stop-color="#141421"/><stop offset="1" stop-color="#08070e"/>
            </radialGradient>
            <linearGradient id="cat-rim" x2="0" y2="1">
                <stop stop-color="var(--accent)"/><stop offset=".48" stop-color="#78677d"/><stop offset="1" stop-opacity="0"/>
            </linearGradient>
            <radialGradient id="cat-iris">
                <stop stop-color="#f7c136"/><stop offset=".71" stop-color="#ffe479"/><stop offset="1" stop-color="#ff9f2f"/>
            </radialGradient>
        </defs>
        <g class="kitten">
            <path d="M12 46Q9 21 16 7Q19 4 36 25Q50 21 64 25Q81 5 84 7Q91 23 88 46Q102 79 70 85H30Q-2 79 12 46Z"
                fill="url(#fur)" stroke="url(#cat-rim)" stroke-width="1.6"/>
            <path d="M16 36Q15 25 18 15L29 29ZM84 36Q85 25 82 15L71 29Z" fill="#ac5467" opacity=".68"/>
            <g class="cat-eyes">
                <g fill="url(#cat-iris)" stroke="#12111b" stroke-width="2">
                    <ellipse cx="33" cy="53" rx="11.8" ry="12.8"/><ellipse cx="67" cy="53" rx="11.8" ry="12.8"/>
                </g>
                <g class="cat-pupils">
                    <ellipse cx="33" cy="53" rx="6" ry="10" fill="#090913"/><ellipse cx="67" cy="53" rx="6" ry="10" fill="#090913"/>
                    <g fill="white"><circle cx="30" cy="48" r="2.5"/><circle cx="64" cy="48" r="2.5"/></g>
                </g>
            </g>
            <path fill="#ef8893" d="M46 65Q50 63 54 65L50 69Z"/>
            <path fill="none" stroke="#918498" stroke-width="1.3" d="M50 69q-3 5-7 2m7-2q3 5 7 2M24 65 2 61m21 9L1 72m75-7 22-4M77 70l22 2"/>
            <g fill="url(#fur)" stroke="url(#cat-rim)" stroke-width="1.5">
                <rect x="15" y="76" width="24" height="17" rx="8"/><rect x="61" y="76" width="24" height="17" rx="8"/>
            </g>
            <path stroke="#050609" stroke-width="1.6" d="M24 93v-6m6 6v-6m40 6v-6m6 6v-6"/>
        </g>
    </svg>`;
    page.append(cat);
    let seatNumber = 0;

    function placeCat() {
        cat.hidden = !seats.length;
        if (!seats.length) return;
        seatNumber %= seats.length;
        const { x, y, size } = seats[seatNumber];
        cat.style.left = x + "px";
        cat.style.top = y + size * 0.14 + "px";
        cat.style.setProperty("--cat-size", size + "px");
    }

    cat.addEventListener("click", async () => {
        if (seats.length < 2 || cat.dataset.moving) return;
        cinemaSound.play("cat");
        cat.dataset.moving = "true";
        const kitten = cat.querySelector(".kitten");
        const hide = [{ transform: "translateY(0)" }, { transform: "translateY(100%)" }];
        if (!reducedMotion.matches)
            await kitten.animate(hide, { duration: 170, easing: "ease-in" }).finished;
        seatNumber += 1 + Math.floor(Math.random() * (seats.length - 1));
        placeCat();
        if (!reducedMotion.matches)
            await kitten.animate(hide.reverse(), {
                duration: 370,
                easing: "cubic-bezier(.2,.95,.3,1.16)"
            }).finished;
        delete cat.dataset.moving;
    });

    page.addEventListener("pointermove", (event) => {
        if (reducedMotion.matches || event.pointerType !== "mouse") return;
        const box = screen.getBoundingClientRect();
        const rect = cat.getBoundingClientRect();
        const dx = event.clientX - rect.left - rect.width / 2;
        const dy = event.clientY - rect.top - rect.height / 2;
        const distance = Math.max(55, Math.hypot(dx, dy));
        cat.style.setProperty("--gaze-x", (4.5 * dx) / distance + "px");
        cat.style.setProperty("--gaze-y", (2.5 * dy) / distance + "px");
        strip.style.setProperty("--mx", event.clientX - box.left + "px");
        strip.style.setProperty("--my", event.clientY - box.top + "px");
    });

    // Salonu sadece boyut, ışık veya sahne değiştiğinde yeniden çiz.
    function drawRoom() {
        const { width: w, height: h } = page.getBoundingClientRect();
        const edge = screen.offsetLeft;
        const top = screen.offsetTop;
        const base = top + screen.offsetHeight;
        const floor = h - base;
        const center = w / 2;
        const hue = getComputedStyle(page).getPropertyValue("--accent").trim();
        const scale = Math.min(devicePixelRatio, 2, 2800 / w);
        room.width = w * scale;
        room.height = h * scale;
        const ctx = room.getContext("2d");
        ctx.scale(scale, scale);
        const lit = page.classList.contains("lit");

        function fill(color, x, y, width, height) {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, width, height);
        }
        function gradient(x1, y1, x2, y2, colors) {
            const g = ctx.createLinearGradient(x1, y1, x2, y2);
            colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
            return g;
        }
        function glow(x, y, rx, ry, color) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(rx, ry);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            g.addColorStop(0, color);
            g.addColorStop(1, color.slice(0, 7) + "00");
            fill(g, -1, -1, 2, 2);
            ctx.restore();
        }
        function light(x, y, r, strength) {
            glow(x, y, r * 8, r * 6, "#ff8a4042");
            glow(x, y, r * 3, r * 2, "#ff822e91");
            fill(strength ? "#fff3d0" : "#ffa768", x - r, y, 2 * r, Math.max(1.5, r * 0.48));
        }

        // Tavan ve perdenin iki yanındaki kadife kıvrımlar.
        fill(gradient(0, 0, 0, base, ["#050509", lit ? "#29161c" : "#0d0b10", "#03030a"]), 0, 0, w, h);
        glow(center, top, center * 0.95, top * 1.3, hue + (lit ? "54" : "2b"));
        for (let side = 0; side < 2; side++) {
            ctx.save();
            if (side) {
                ctx.translate(w, 0);
                ctx.scale(-1, 1);
            }
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, edge, base + 10);
            ctx.clip();
            const fold = Math.max(14, Math.min(66, edge / 3.6));
            for (let x = -fold * 0.65; x < edge + 6; x += fold) {
                const shade = gradient(
                    x,
                    0,
                    x + fold,
                    0,
                    lit
                        ? ["#1f030b", "#4d0611", "#b81328", "#f23441", "#941222", "#480510", "#1f030b"]
                        : ["#0b0207", "#28030f", "#690819", "#8b1120", "#490714", "#22040d", "#0b0207"]
                );
                fill(shade, x, 0, fold + 1, base + 20);
            }
            fill(
                gradient(0, 0, 0, base, [
                    "#03040afc",
                    "#0804096b",
                    "#07071111",
                    "#0603094d",
                    "#030208ee"
                ]),
                0,
                0,
                edge + 9,
                base + 22
            );
            fill(
                gradient(0, 0, edge, 0, ["#03030aba", "#06020a20", "#07050c24"]),
                0,
                0,
                edge,
                base + 16
            );
            glow(edge, (top + base) / 2, edge * 0.82, base * 0.64, hue + "24");
            ctx.restore();
            fill("#0a080d", edge - 10, top - 10, 24, screen.offsetHeight + 24);
            if (edge > 55) {
                glow(edge - 16, base - 12, 52, screen.offsetHeight * 0.64, "#ff3b1666");
                fill(
                    gradient(0, top, 0, base, ["#ffb67c00", "#ff9a5f99", "#ffa366"]),
                    edge - 16,
                    top,
                    1.5,
                    base - top
                );
            }
            for (let i = 0; i < (w < 650 ? 3 : 4); i++) {
                const x = center * (w < 650 ? 0.67 + i * 0.105 : 0.49 + i * 0.129);
                const y = top * (w < 650 ? 0.47 + i * 0.14 : 0.11 + i * 0.186);
                light(x, y, (4.8 - i * 0.85) * Math.min(w / 1000, 1.3), lit);
                if (lit) glow(x, y, top * 0.75, top * 0.72, "#ffbd6940");
            }
            ctx.restore();
        }
        // Projektör merceği ve tavana yayılan ışık.
        if (w > 680 && top > 70) {
            const lensY = top * 0.43;
            glow(center, lensY, top * 1.6, top * 0.78, hue + "26");
            glow(center, lensY, top * 0.33, top * 0.29, hue + "70");
            glow(center, lensY, top * 0.14, top * 0.12, "#ffffffbd");
            glow(center, lensY, top * 0.87, 1.8, "#edffffb0");
            glow(center, lensY, 7, 5, "#fffffffd");
            ctx.beginPath();
            ctx.moveTo(center, lensY);
            ctx.lineTo(center - w * 0.14, top);
            ctx.lineTo(center + w * 0.14, top);
            ctx.closePath();
            ctx.fillStyle = gradient(0, lensY, 0, top, [hue + "2b", hue + "02"]);
            ctx.fill();
        }
        // Işığın perdeden sahneye ve orta koridora yansıması.
        fill(
            gradient(0, base, 0, h, ["#030309", "#211019", "#070409", "#060307"]),
            0,
            base + 10,
            w,
            floor
        );
        glow(center, base, w * 0.55, floor * 0.72, hue + (lit ? "85" : "4d"));
        const stage = base + floor * 0.12;
        fill(gradient(0, stage, 0, stage + 15, ["#030407", "#171019", "#030307"]), 0, stage, w, 15);
        fill(
            gradient(0, 0, w, 0, ["#fc804900", "#f58555", "#ffcf98", "#f58555", "#fc804900"]),
            0,
            stage,
            w,
            1.5
        );
        glow(center, stage, w * 0.37, 9, "#ff9c442e");
        const gap = Math.min(floor * 0.27, w * 0.077);
        const pitch = Math.max(31, Math.min(floor * 0.32, w * 0.155));
        const aisle = (t) => gap * (1 + t * 1.45);
        for (let i = 0; i < 9; i++) {
            const t = 0.16 + Math.pow(i / 9, 1.42) * 0.92;
            const y = base + floor * t;
            const half = aisle(t) * 1.15;
            const step = Math.max(4, floor * (0.012 + t * 0.043));
            fill(
                gradient(0, y, 0, y + step, ["#311622", "#110914", "#040206"]),
                center - half,
                y,
                half * 2,
                step
            );
            fill("#ffab6755", center - half, y, half * 2, 1);
            for (const dir of [-1, 1])
                light(center + dir * half * 0.62, y + 2, Math.max(1.8, half * 0.04), true);
        }

        // Koltuklar arkadan öne doğru çizilir. Sıralar yaklaştıkça genişler.
        function seat(cx, cy, size, row, angle) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);
            ctx.scale(size / 100, size / 100);
            const back = new Path2D("M5 106 L3 25 Q3 7 18 4 Q50 -3 82 4 Q97 7 97 25 L95 106Z");
            ctx.fillStyle = "#030207";
            ctx.beginPath();
            ctx.roundRect(-0.5, 36, 101, 73, 9);
            ctx.fill();
            ctx.fill(back);
            ctx.save();
            ctx.clip(back);
            const velvet = lit
                ? ["#f57161", "#ce252c", "#9a0a1d", "#620813", "#36030d"]
                : ["#ff836c", "#bd0e23", "#710518", "#350210", "#120309"];
            fill(gradient(0, 0, 0, 76, velvet), 0, 0, 100, 110);
            fill(
                gradient(0, 0, 100, 0, [
                    "#09010ad9",
                    "#10020a18",
                    "#ff908110",
                    "#1f000510",
                    "#030105dd"
                ]),
                0,
                0,
                100,
                110
            );
            ctx.fillStyle = gradient(
                0,
                8,
                0,
                86,
                lit ? ["#b31421", "#700314", "#23010a"] : ["#840b1c", "#370310", "#0a0205"]
            );
            ctx.fill(new Path2D("M11 99 L10 34 Q9 15 20 13 Q50 6 80 13 Q91 15 90 34 L89 99Z"));
            ctx.lineWidth = 1.1;
            ctx.strokeStyle = "#1b020bb3";
            ctx.stroke(new Path2D("M10 85 L9 28 Q9 13 22 11 Q50 6 78 11 Q91 13 91 28 L90 85"));
            glow(50, 1, 54, 10, hue + "66");
            fill(gradient(0, 0, 0, 68, ["#08031400", "#06031161", "#02030af9"]), 0, 0, 100, 104);
            ctx.restore();
            ctx.strokeStyle = gradient(0, 0, 0, 27, [hue + "c7", "#ff736338", "#03010999"]);
            ctx.lineWidth = 0.95;
            ctx.stroke(back);
            if (row >= 1) {
                fill("#17040a", 43, 28, 14, 4);
                fill("#ce8d5566", 44, 28, 12, 1);
            }
            ctx.restore();
        }
        seats.length = 0;
        const rows = [0.205, 0.375, 0.6, 0.89];
        for (const [row, t] of rows.entries()) {
            const size = pitch * [1, 1.28, 1.64, 2.1][row];
            for (const dir of [-1, 1]) {
                for (let offset = aisle(t) + size / 2; offset < center + size; offset += size) {
                    const x = center + offset * dir;
                    const curve = (offset / center) ** 2;
                    const y = base + floor * (t - 0.102 * curve);
                    seat(x - size / 2, y, size, row, -0.048 * dir * curve);
                    if (row >= 2 && offset + size * 0.45 < center && y < h - 12) {
                        seats.push({ x, y, size: Math.min(130, Math.max(49, size * 0.67)) });
                    }
                }
            }
            fill(
                gradient(0, base + floor * t, 0, base + floor * (t + 0.18), [
                    "#02020a00",
                    lit ? "#02020a08" : "#02020a18"
                ]),
                0,
                base + floor * t,
                w,
                floor
            );
        }
        fill(
            gradient(0, 0, w, 0, ["#01010994", "#06000000", "#00000000", "#02040a00", "#01010994"]),
            0,
            base,
            w,
            floor
        );
        fill(
            gradient(0, h - floor * 0.45, 0, h, ["#04020b00", "#03020896"]),
            0,
            h - floor * 0.45,
            w,
            floor * 0.45
        );
        placeCat();
    }

    const dust = document.createElement("div");
    dust.className = "projector-dust";
    dust.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 56; i++) {
        const mote = document.createElement("i");
        const size = Math.random() * 2.2 + 0.7;
        mote.style.left = Math.random() * 100 + "%";
        mote.style.top = Math.random() * 89 + "%";
        mote.style.width = mote.style.height = size + "px";
        mote.style.animationDuration = 4 + Math.random() * 7 + "s";
        mote.style.animationDelay = -Math.random() * 12 + "s";
        dust.append(mote);
    }
    page.append(dust);

    const resize = new ResizeObserver(drawRoom);
    resize.observe(page);
    resize.observe(screen);
    drawRoom();

    // Yan kareler, kaydırmanın iki ucunda da şeridin devam etmesini sağlar.
    const first = track.firstElementChild;
    track.prepend(track.lastElementChild.cloneNode());
    track.append(first.cloneNode());
    status.textContent = track.children[2].alt;
    controls.hidden = playback.hidden = false;

    function schedule() {
        clearTimeout(timer);
        if (playing && !document.hidden && pointer === null) {
            timer = setTimeout(() => advance(1), 6000);
        }
    }

    function advance(direction) {
        if (pointer !== null) return;
        const middle = track.children[2];
        if (direction === 1) {
            track.append(middle.cloneNode());
            track.firstElementChild.remove();
        } else if (direction === -1) {
            track.prepend(middle.cloneNode());
            track.lastElementChild.remove();
        }
        page.dataset.backdrop = track.children[2].dataset.frame;
        if (direction) {
            cinemaSound.play("reel");
            status.textContent = track.children[2].alt;
            drawRoom();
        }
        const remaining = direction + drag;
        drag = 0;
        track.style.transform = reel.style.transform = "";
        if (!reducedMotion.matches && remaining !== 0) {
            const timing = { duration: direction ? 560 : 240, easing: "cubic-bezier(.2,.75,.25,1)" };
            track.animate(
                [{ transform: `translateX(${remaining * 100}%)` }, { transform: "none" }],
                timing
            );
            reel.animate(
                [{ transform: `rotate(${-remaining * 144}deg)` }, { transform: "none" }],
                timing
            );
        }
        schedule();
    }

    function togglePlayback() {
        playing = !playing;
        cinemaSound.stop(playing ? "brake" : "projector");
        cinemaSound.play(playing ? "projector" : "brake");
        status.setAttribute("aria-live", playing ? "off" : "polite");
        playback.querySelector("span").textContent = playing ? "Duraklat" : "Şeridi oynat";
        playback.querySelector("use").setAttribute("href", playing ? "#pause" : "#play");
        schedule();
    }

    playback.addEventListener("click", togglePlayback);
    function syncMotion() {
        if (reducedMotion.matches && playing) togglePlayback();
        playback.disabled = reducedMotion.matches;
    }
    reducedMotion.addEventListener("change", syncMotion);
    syncMotion();
    for (const button of controls.querySelectorAll("button")) {
        button.addEventListener("click", () => advance(Number(button.dataset.direction)));
        // Kaydırmadan hemen sonraki dokunuşta tarayıcı click olayını atlayabilir.
        button.addEventListener(
            "touchend",
            (event) => {
                if (!event.cancelable || event.touches.length) return;
                const touch = event.changedTouches[0];
                if (button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) {
                    event.preventDefault();
                    button.click();
                }
            },
            { passive: false }
        );
    }
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("keydown", (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            advance(event.key === "ArrowRight" ? 1 : -1);
        }
    });

    reel.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) advance(1);
    });
    reel.addEventListener("click", (event) => {
        if (event.detail === 0) advance(1);
    });
    screen.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0 || event.target.closest("button, a")) return;
        reelTap = reel.contains(event.target);
        pointer = event.pointerId;
        origin = event.clientX;
        strip.setPointerCapture(pointer);
        schedule();
    });
    let lastTick = 0;
    strip.addEventListener("pointermove", (event) => {
        if (event.pointerId !== pointer) return;
        const previous = drag;
        if (Math.abs(event.clientX - origin) > 6) reelTap = false;
        drag = Math.max(-1, Math.min(1, (event.clientX - origin) / track.clientWidth));
        if (Math.trunc(drag * 22) !== Math.trunc(previous * 22) && event.timeStamp - lastTick > 55) {
            cinemaSound.play("sprocket");
            lastTick = event.timeStamp;
        }
        track.style.transform = `translateX(${drag * 100}%)`;
        if (!reducedMotion.matches) reel.style.transform = `rotate(${-drag * 144}deg)`;
    });
    function release(event) {
        if (event.pointerId !== pointer) return;
        pointer = null;
        const moved = Math.abs(drag) * track.clientWidth;
        let direction = 0;
        if (event.type === "pointerup") {
            if (moved > 40) direction = -Math.sign(drag);
            else if (reelTap) direction = 1;
        }
        advance(direction);
    }
    strip.addEventListener("pointerup", release);
    strip.addEventListener("lostpointercapture", release);
})();

"use strict";

function initAtmosphere(hero, picker, motion) {
    const updateCat = initSceneCat(hero, picker, motion);
    const canvas = hero.querySelector(".atmosphere");
    const ctx = canvas.getContext("2d");
    if (!ctx) return () => {};

    let width, height, lensX, lensY;
    let scene = hero.dataset.backdrop;
    let elapsed = 0;
    let previous = 0;
    let frame;
    let pointer = null;
    let wind = 0;
    let lastRipple = 0;
    const bursts = [];
    const particles = Array.from({ length: 490 }, () => ({
        x: Math.random(), y: Math.random(), depth: Math.random()
    }));
    const drops = particles.slice(0, 12);
    const kernelColors = ["#ffd578", "#fff7cd", "#fffce3", "#ffedb0", "#ffe39b"];

    function resize() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        const scale = Math.min(devicePixelRatio, 1.5, 2400 / width);
        canvas.width = width * scale;
        canvas.height = height * scale;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);

        // Projektör, salon fotoğrafında (477, 116) noktasında. Kırpılan alanı hesaba kat.
        const photo = hero.querySelector('[data-scene="screen"]');
        const position = getComputedStyle(photo).objectPosition.split(" ").map(parseFloat);
        const zoom = Math.max(photo.clientWidth / 960, photo.clientHeight / 540);
        lensX = photo.offsetLeft + (photo.clientWidth - 960 * zoom) * position[0] / 100 + 477 * zoom;
        lensY = (photo.clientHeight - 540 * zoom) * position[1] / 100 + 116 * zoom;
        pointer = null;
        bursts.length = 0;
    }

    function glow(x, y, radius, color) {
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, "transparent");
        ctx.fillStyle = gradient;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    function ripple(x, y, age, size) {
        ctx.strokeStyle = "rgba(159, 229, 255," + (1 - age) * .75 + ")";
        ctx.lineWidth = 1.3 - age * .8;
        const radius = (1 - (1 - age) ** 2) * size;
        ctx.beginPath();
        ctx.ellipse(x, y, radius, radius * .29, 0, 0, 2 * Math.PI);
        ctx.stroke();
    }

    function rain() {
        const count = Math.min(particles.length, Math.ceil(width * height / 1950));
        const lean = -.16 + wind * .24;
        for (let i = 0; i < count; i++) {
            const { x, y, depth } = particles[i];
            const distance = (elapsed * (290 + depth * 450) + y * height) % (height + 35);
            const left = (x * width + distance * lean + width) % width;
            const length = 5 + depth ** 2 * 18;
            ctx.strokeStyle = "rgba(185, 225, 255," + (.09 + depth * .27) + ")";
            ctx.lineWidth = .45 + depth * .65;
            ctx.beginPath();
            ctx.moveTo(left, distance);
            ctx.lineTo(left - length * lean, distance - length);
            ctx.stroke();
        }
        for (const drop of drops) {
            const age = (elapsed * .85 + drop.depth) % 1;
            ripple(width * (.44 + drop.x * .28), height * (.68 + drop.y * .29), age, 7 + drop.depth * 15);
        }
    }

    function bird(x, y, size, phase) {
        const wing = Math.sin(phase) * size * .55;
        ctx.fillStyle = "#21190fe6";
        ctx.beginPath();
        ctx.moveTo(x - size, y - wing);
        ctx.quadraticCurveTo(x - size * .4, y - size * .42, x, y);
        ctx.quadraticCurveTo(x + size * .44, y - size * .5, x + size, y - wing * .83);
        ctx.quadraticCurveTo(x + size * .36, y - size * .24, x, y + size * .21);
        ctx.quadraticCurveTo(x - size * .44, y - size * .17, x - size, y - wing);
        ctx.fill();
    }

    function mountain() {
        const center = width * .72 + Math.sin(elapsed * .3) * width * .16 + wind * 48;
        for (let i = 0; i < 9; i++) {
            const x = center - i * 19 + Math.sin(elapsed + i) * 12;
            const y = height * .36 + (i % 2 ? 1 : -1) * i * 6 + Math.cos(elapsed * 1.7 + i) * 8;
            bird(x, y, 5 + particles[i].depth * 6, elapsed * 6 + i * 3.7);
        }
        glow(width * .81 + wind * 80, height * .21, height * .62, "#ffc05235");
    }

    function projector() {
        const targetX = pointer?.x ?? width * (.65 + .16 * Math.sin(elapsed * .6));
        const targetY = pointer?.y ?? height * .79;
        const reach = Math.hypot(width, height);
        ctx.save();
        ctx.translate(lensX, lensY);
        ctx.rotate(Math.atan2(targetY - lensY, targetX - lensX));
        ctx.globalCompositeOperation = "lighter";
        const light = ctx.createLinearGradient(0, 0, reach * .65, 0);
        light.addColorStop(0, "#a2cdff0c");
        light.addColorStop(1, "transparent");
        ctx.fillStyle = light;
        for (let i = 0; i < 12; i++) {
            const spread = .24 + i * .018;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(reach, reach * spread);
            ctx.lineTo(reach, -reach * spread);
            ctx.fill();
        }
        ctx.restore();
        glow(lensX, lensY, 100, "#7cbfff97");
        glow(lensX, lensY, 27, "#ffffffeb");
        glow(targetX, targetY, 160, "#c5defa3b");
    }

    function motes() {
        for (let i = 0; i < 78; i++) {
            const {x, y, depth} = particles[i];
            const phase = elapsed * (depth + .45) + i;
            const left = x * width + 19 * Math.sin(phase) + wind * depth * 38;
            const top = (y * height + 14 * Math.cos(phase) + height) % height;
            ctx.globalAlpha = .45 + .32 * Math.sin(phase);
            ctx.fillStyle = scene === "summit" ? "#ffe3a5" : "#fff8de";
            ctx.beginPath();
            ctx.arc(left, top, .4 + depth * 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function popcorn(x, y, size, angle) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(size, size);
        ctx.fillStyle = "#df8a2b";
        ctx.beginPath();
        ctx.arc(0, 0, .74, 0, 2 * Math.PI);
        ctx.fill();
        for (const color of kernelColors) {
            ctx.rotate(1.26);
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(.57, 0, .52, 0, 2 * Math.PI);
            ctx.fill();
        }
        ctx.restore();
    }

    function reaction({x, y, start, small}, age) {
        if (scene === "city") {
            ripple(x, y, age, small ? 33 : 99);
            if (!small && age > .16) ripple(x, y, (age - .16) / .84, 69);
            glow(x, y, 90, "rgba(104,209,251," + .26 * (1 - age) + ")");
            return;
        }
        ctx.globalAlpha = Math.min(1, (1 - age) * 4);
        for (let i = 0; i < 8; i++) {
            const {depth} = particles[(i + Math.floor(start * 10)) % particles.length];
            const left = x + (i - 3.5) * 60 * age;
            if (scene === "summit") {
                bird(left, y - age * (110 + depth * 170), (1 - age) * 17 + 3, start + age * 20 + i);
            } else {
                const top = y - age * (310 + depth * 440) + 820 * age ** 2;
                popcorn(left, top, 6 + depth * 6, age * 11 + i);
            }
        }
        ctx.globalAlpha = 1;
    }

    function draw(now) {
        frame = requestAnimationFrame(draw);
        if (now - previous < 30) return;
        const delta = Math.min(.05, (now - previous) / 1000);
        previous = now;
        if (scene !== hero.dataset.backdrop) {
            scene = hero.dataset.backdrop;
            bursts.length = 0;
            elapsed = 0;
            canvas.animate([{ opacity: 0 }, { opacity: 1 }], {duration: 690});
        }
        elapsed += delta;
        updateCat(delta, elapsed, pointer);
        wind += ((pointer ? pointer.x / width * 2 - 1 : 0) - wind) * .08;
        ctx.clearRect(0, 0, width, height);
        if (scene === "city") rain();
        else {
            if (scene === "summit") mountain();
            else projector();
            motes();
        }
        while (bursts.length && elapsed - bursts[0].start >= 1.25) bursts.shift();
        for (const burst of bursts) reaction(burst, (elapsed - burst.start) / 1.25);
    }

    function react(small) {
        if (bursts.length >= 10) bursts.shift();
        bursts.push({ ...pointer, start: elapsed, small });
    }

    function point(event) {
        const rect = hero.getBoundingClientRect();
        pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    hero.addEventListener("pointermove", event => {
        if (!frame || event.target.closest(".lookup, .scene-picker")) return;
        point(event);
        if (scene === "city" && event.timeStamp - lastRipple > 110) {
            lastRipple = event.timeStamp;
            react(true);
        }
    });
    hero.addEventListener("pointerleave", () => pointer = null);
    hero.addEventListener("click", event => {
        if (!frame || event.target.closest(".lookup, .scene-picker")) return;
        const actor = event.target.closest(".scene-cat");
        if (actor) {
            if (hero.dataset.backdrop === "city") return;
            const rect = actor.getBoundingClientRect();
            const bounds = hero.getBoundingClientRect();
            pointer = { x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height * .53 };
        } else {
            point(event);
        }
        react(false);
    });

    function refresh() {
        cancelAnimationFrame(frame);
        frame = null;
        if (!picker.classList.contains("out-of-view") && !motion.matches && !document.hidden && !document.querySelector("dialog[open]")) {
            frame = requestAnimationFrame(draw);
        }
    }
    new ResizeObserver(resize).observe(canvas);
    const dialogs = new MutationObserver(refresh);
    document.querySelectorAll("dialog").forEach(dialog => dialogs.observe(dialog, { attributes: true, attributeFilter: ["open"] }));
    motion.addEventListener("change", refresh);
    return refresh;
}

"use strict";

// Tüm hareketler aynı zaman koduna bağlı. Geri sararken de aynı kare çizilir.
function createNightExpress(canvas) {
    const screen = canvas.getContext("2d");
    screen.scale(2, 2);
    let ctx = screen;
    const countdownSeconds = 3;
    const duration = countdownSeconds + 16;
    const ink = "#0a1124";
    const gold = "#ffc470";
    const tau = 2 * Math.PI;
    const fade = n => Math.min(1, Math.max(0, n));
    const noise = n => Math.abs(Math.sin(n * 37.71 + 2) * 3821) % 1;
    const pine = new Path2D("M0 0 -6 24 -3 22 -12 42 -6 39 -17 60 -8 57 -20 79 -12 75 -24 95 -3 91 -3 102 3 102 3 91 23 96 11 76 19 80 9 58 16 61 6 40 12 44 3 22 6 26Z");

    function rect(x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    }
    function disc(x, y, r, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        ctx.fill();
    }
    function paint(path, color) {
        ctx.fillStyle = color;
        ctx.fill(path);
    }
    function wash(y, end, ...colors) {
        const gradient = ctx.createLinearGradient(0, y, 0, end);
        colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
        return gradient;
    }
    function glow(x, y, radius, color) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
        light.addColorStop(0, color);
        light.addColorStop(1, color.slice(0, 7) + "00");
        rect(x - radius, y - radius, radius * 2, radius * 2, light);
    }
    function tree(x, bottom, h, color) {
        ctx.save();
        ctx.translate(x, bottom - h);
        ctx.scale(h / 100, h / 100);
        paint(pine, color);
        ctx.restore();
    }

    // Dağları, köyü ve kıyıyı her karede yeniden çizmeden ayrı hızlarda kaydır.
    function layer(draw, width = 750) {
        const image = document.createElement("canvas");
        image.width = width * 2;
        image.height = 480;
        ctx = image.getContext("2d");
        ctx.scale(2, 2);
        draw();
        ctx = screen;
        return image;
    }

    function mountains() {
        // Kar çizgisini oluşturmak için aynı zirvenin aydınlık ve gölgeli yamaçları.
        for (let i = 0; i < 10; i++) {
            const y = [66, 36, 79, 58, 99, 76, 47, 66, 39, 84][i];
            const x = i * 86 - 24;
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(.7 + noise(i) * .58, (158 - y) / 100);
            paint(new Path2D("M-124 100-66 52-48 47-22 19-12 16 0 0 18 15 25 17 57 56 71 57 120 100Z"), "#394878");
            paint(new Path2D("M0 0 18 15 25 17 57 56 71 57 120 100 18 100 13 67-6 55 5 41-4 25Z"), "#202e59");
            paint(new Path2D("M-48 47-22 19-12 16 0 0 18 15 25 17 40 36 21 25 16 28 4 14 5 23-8 12-21 33-19 25Z"), "#8d98bf");
            paint(new Path2D("M0 0 18 15 25 17 40 36 21 25 16 28 4 14Z"), "#ebbbbf");
            ctx.restore();
        }
        rect(0, 75, 750, 80, wash(75, 155, "#d894b500", "#d894b59c"));
    }

    function lakeside() {
        const hills = new Path2D("M0 90Q100 145 200 124T404 113T630 100L750 92V158H0Z");
        paint(hills, "#303865");
        for (let i = 0; i < 240; i++) {
            const x = i * 3.2;
            const h = 14 + (Math.cos(x * .024) + 1) * 13;
            tree(x, 153, h + noise(i) * 17, "#182749");
        }
        rect(0, 145, 750, 95, wash(145, 240, "#795c83", "#304577", "#101f3a"));
        for (let i = 0; i < 68; i++) {
            const x = 11 * i;
            const y = 132 + Math.sin(i * .4) * 4 + noise(i) * 6;
            const color = i % 3 ? "#17203c" : "#323255";
            rect(x, y, 12, 147 - y, color);
            ctx.save();
            ctx.translate(x, y);
            paint(new Path2D("M-2 0 5-6 14 0Z"), ink);
            ctx.restore();
            if (i % 2 || noise(i) > .4) {
                rect(x + 2, y + 2, 2, 2, gold);
                rect(x + 7, y + 2, 2, 2, "#ffeaba");
                glow(x + 4, y + 3, 9, "#ff765958");
                for (let j = 0; j < 4; j++) {
                    const ripple = noise(i * 4 + j);
                    rect(x + 6 * ripple, 150 + 3 * j + ripple * 3, 2 + ripple * 5, .9, "#fba97777");
                }
            }
        }
        for (const x of [86, 422, 470, 683]) {
            rect(x - 5, 110, 10, 36, "#111e3b");
            ctx.save();
            ctx.translate(x, 110);
            paint(new Path2D("M-7 1 0-24 7 1Z"), ink);
            ctx.restore();
            disc(x, 116, 2.6, gold);
            glow(x, 116, 12, "#ff935999");
        }
    }

    function skyline(time, shot) {
        rect(0, 0, 480, 150, sky);
        for (let i = 0; i < 105; i++) {
            const x = noise(i) * 520 - time * 1.5;
            const y = noise(i + 50) * 93;
            ctx.globalAlpha = .67 + .33 * Math.sin(time * 3 + i);
            disc(x, y, i % 8 ? .5 : 1, "#fffbdf");
            if (i % 16 === 0) {
                rect(x - 2, y - .3, 4, .6, "#fff1bf");
                rect(x - .3, y - 2.6, .6, 5.2, "#fff1bf");
            }
        }
        ctx.globalAlpha = 1;
        if (time > 1 && time < 2.5) {
            ctx.save();
            ctx.translate(345 - 215 * (time - 1), (time - 1) * 65);
            ctx.rotate(-.3);
            paint(streak, "#fff4cfcd");
            ctx.restore();
        }
        const moon = 375 - time * 1.5;
        glow(moon, 48, 78, "#fff0af77");
        disc(moon, 48, 22, "#fff2c7");
        disc(moon - 10, 48, 5, "#fae5b9");
        disc(moon - 4, 57, 3, "#fae5b9");
        ctx.drawImage(peaks, -time * 4, 0, 750, 240);
        const offset = shot === 1 ? 55 + (time - 5.8) * 26 : time * 10;
        ctx.drawImage(village, -offset, 0, 750, 240);
        for (let i = 0; i < 60; i++) {
            const x = moon + Math.sin(i * 64 + time * 2) * (i * .47 + 10);
            rect(x - 6, 147 + i * 1.5, 5 + noise(i) * 18, 1.2, "#ffdfa478");
        }
    }

    const arch = new Path2D("M0 0H108V84H100V54C100 0 8 0 8 54V84H0Z");
    function bridge(t, y, speed) {
        ctx.save();
        ctx.translate(-(t * speed % 108), y);
        for (let i = 0; i < 6; i++) {
            paint(arch, "#434061");
            ctx.translate(0, 3);
            paint(arch, ink);
            ctx.translate(108, -3);
        }
        ctx.restore();
        rect(0, y, 480, 2, "#ac7884");
        rect(0, y + 3, 480, 6, "#12162a");
        for (let x = -(t * speed % 12); x < 480; x += 12) rect(x, y + 2, 7, 3, "#624259");
    }

    const headlight = new Path2D("M0-29 154-77V0L0-24Z");
    const chimney = new Path2D("M-30-36-31-50-35-56H-15L-19-50-20-36Z");
    const pilot = new Path2D("M-14-17H-6L5-2H-7Z");
    function locomotive(t, distance) {
        // Buhar lokomotiften ayrıldıktan sonra yükselip geride kalır.
        for (let i = 0; i < 32; i++) {
            const age = (t * 11 + i) % 32;
            const x = -25 - age * 6;
            const y = -57 - Math.sqrt(age) * 8 + Math.sin(i * 3) * 3;
            const r = 4 + age * .72;
            ctx.globalAlpha = fade(age * 1.7) * (1 - age / 32) * .43;
            glow(x, y, r * 1.65, "#fce6cc");
            disc(x + r * .25, y - r * .37, r * .76, "#e8deec66");
            disc(x - r * .4, y + r * .25, r * .63, "#b8c7e855");
        }
        ctx.globalAlpha = 1;

        const beam = ctx.createLinearGradient(0, 0, 154, 0);
        beam.addColorStop(0, "#ffe691c9");
        beam.addColorStop(1, "#ffbb6500");
        paint(headlight, beam);
        rect(-424, -15, 420, 5, ink);
        for (let car = 0; car < 3; car++) {
            const x = -208 - car * 107;
            rect(x, -43, 101, 30, "#701f37");
            rect(x - 2, -48, 105, 6, ink);
            rect(x, -42, 101, 2, gold);
            rect(x, -23, 101, 1, gold);
            for (let j = 0; j < 8; j++) {
                const left = x + 5 + j * 12;
                rect(left, -38, 8, 12, j % 3 ? "#ffda87" : "#ff975a");
                if ((j + car) % 3 === 1) {
                    disc(left + 4, -31, 2, "#8e4640");
                    rect(left + 2, -30, 4, 4, "#8e4640");
                }
            }
            for (const dx of [9, 21, 80, 92]) disc(x + dx, -6, 6, ink);
        }
        paint(chimney, ink);
        rect(-35, -57, 20, 3, gold);
        disc(-53, -38, 7, ink);
        rect(-81, -39, 74, 25, wash(-39, -14, "#131932", "#49526a", "#0e182d", "#080d1c"));
        for (const x of [-69, -46, -16]) rect(x, -39, 2, 22, "#c09160");
        rect(-100, -51, 31, 37, "#17243d");
        rect(-104, -56, 40, 6, ink);
        rect(-102, -51, 35, 1, gold);
        rect(-94, -46, 17, 15, "#ffbd63");
        rect(-87, -46, 2, 15, ink);
        rect(-97, -26, 24, 4, "#ad413a");
        rect(-65, -25, 55, 1.4, "#dcb181");
        rect(-102, -19, 101, 4, "#d4513d");
        for (let x = -96; x < -7; x += 7) disc(x, -17, .8, "#ffbe78");
        paint(pilot, "#ac3538");
        disc(-5, -27, 6, ink);
        disc(-2, -27, 4, "#fffacc");
        glow(0, -27, 21, "#ffde71e6");

        const angle = distance / 11;
        for (const x of [-85, -60, -35, -14]) {
            ctx.save();
            ctx.translate(x, x === -14 ? -6 : -11);
            if (x === -14) ctx.scale(.55, .55);
            ctx.rotate(angle);
            disc(0, 0, 11, ink);
            disc(0, 0, 9.5, "#e69058");
            disc(0, 0, 8, "#391f35");
            for (let i = 0; i < 4; i++) {
                ctx.rotate(tau / 8);
                rect(-1, -8, 2, 16, "#b43b39");
            }
            disc(0, 0, 2.5, gold);
            ctx.restore();
        }
        rect(-86 + Math.cos(angle) * 5, -12 + Math.sin(angle) * 5, 53, 2.5, "#ffdda5");
    }

    function fireworks(t, x, y, color) {
        if (t < 0 || t > 1.8) return;
        if (t < .45) {
            glow(x, 135 + (y - 135) * t / .45, 5, color);
            return;
        }
        const age = (t - .45) / 1.35;
        glow(x, y, 55, color + "38");
        for (let i = 0; i < 36; i++) {
            const angle = i * tau / 36;
            const speed = i % 2 ? 41 : 59;
            for (let j = 0; j < 4; j++) {
                const u = Math.max(0, age - j * .035);
                const radius = speed * (1 - (1 - u) ** 3);
                ctx.globalAlpha = (1 - age) * (1 - .21 * j);
                disc(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius + 29 * u * u,
                    1.6 - j * .25, color);
            }
        }
        ctx.globalAlpha = 1;
    }

    function caption(text, x, y, size, opacity) {
        ctx.save();
        ctx.globalAlpha = fade(opacity);
        ctx.textAlign = "center";
        ctx.font = "italic " + size + "px DMSerif, Georgia, serif";
        ctx.shadowColor = "#070e21";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = "#fff2ca";
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    const sky = wash(0, 142, "#081638", "#3d437e", "#be6888", "#ffaf72");
    const streak = new Path2D("M0 0 63-1 0 2Z");
    const peaks = layer(mountains);
    const village = layer(lakeside);

    function countdown(time) {
        ctx.save();
        ctx.translate(240, 120);
        const paper = ctx.createRadialGradient(0, 0, 35, 0, 0, 270);
        paper.addColorStop(0, "#f9edcd");
        paper.addColorStop(.7, "#debf8a");
        paper.addColorStop(1, "#8d6747");
        rect(-240, -120, 480, 240, paper);

        // Her saniyede bir tur atan klasik geri sayım dilimi.
        const start = -tau / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 270, start, start + time % 1 * tau);
        ctx.fillStyle = "#49342755";
        ctx.fill();
        rect(-240, -1, 480, 2, "#36292085");
        rect(-1, -120, 2, 240, "#36292085");
        ctx.strokeStyle = "#fff6dd";
        ctx.lineWidth = 3;
        for (const radius of [86, 99]) {
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, tau);
            ctx.stroke();
        }
        ctx.save();
        for (let i = 0; i < 24; i++) {
            rect(-1, -109, 2, i % 6 ? 4 : 9, "#422f2688");
            ctx.rotate(tau / 24);
        }
        ctx.restore();
        ctx.font = "bold 156px sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#281f1b";
        ctx.fillText(countdownSeconds - Math.floor(time), 0, 55);

        const frame = Math.floor(time * 24);
        for (let i = 0; i < 80; i++) {
            const seed = frame * 80 + i;
            disc(noise(seed) * 480 - 240, noise(seed + 17) * 240 - 120,
                .35 + noise(seed + 41), i % 2 ? "#fff6d94d" : "#4232202b");
        }
        ctx.restore();
    }

    function journey(t) {
        const shot = t < 5.8 ? 0 : t < 10.4 ? 1 : 2;
        const close = shot === 1;
        const size = close ? 2.28 : .79;
        const rail = close ? 207 : 182;
        const engine = close ? 365 + Math.sin(t * 1.4) * 25 :
            shot === 0 ? 69 * t - 15 : 218 + (t - 10.4) * 115;
        const railSpeed = close ? 198 : 5;

        skyline(t, shot);
        if (shot === 2) {
            fireworks(t - 10.55, 146, 46, "#ffbb67");
            fireworks(t - 11.3, 305, 54, "#73ffed");
            fireworks(t - 12.2, 85, 64, "#ff977a");
            fireworks(t - 13.1, 389, 68, "#ffe687");
        }
        bridge(t, rail, railSpeed);
        ctx.save();
        ctx.translate(engine, rail);
        ctx.scale(size, size);
        locomotive(t, (engine + t * railSpeed) / size);
        ctx.restore();
        if (close) {
            const x = 580 - ((t - 5.8) * 250 % 705);
            rect(x, 73, 6, 170, ink);
            rect(x - 22, 74, 48, 6, ink);
            rect(x - 19, 80, 12, 16, gold);
            glow(x - 13, 87, 42, "#ffb865bf");
        }
        const scroll = t * (close ? 280 : 31);
        for (let i = 0; i < 10; i++) {
            const x = i * 61 - scroll % 61;
            tree(x, 260, 34 + noise(i + Math.floor(scroll / 61)) * 13, "#0a1327");
        }
        // Yakındaki bir çamın gövdesi, plan değişimlerini örter.
        for (const cut of [5.8, 10.4]) {
            if (Math.abs(t - cut) < .46) {
                const x = 240 - (t - cut) * 1520;
                tree(x, 382, 830, ink);
                rect(x - 54, 0, 108, 240, ink);
                rect(0, 0, 480, 240, "rgba(10,17,36," + fade(1 - Math.abs(t - cut) * 5) + ")");
            }
        }
        if (t < 3.2) caption("Gece Ekspresi", 170, 88, 45, (3.2 - t) * 1.5);
        if (t > 13.2) {
            rect(0, 0, 480, 240, "rgba(6,11,28," + fade((t - 13.2) * .7) * .63 + ")");
            caption("Son", 240, 141, 73, t - 13.2);
        }
    }

    let opening;
    function draw(time) {
        const t = time - countdownSeconds;
        if (t >= 0) return journey(t);
        countdown(time);
        // Son rakamdan açılış planına sararken de aynı geçişi göster.
        if (t > -.45) {
            opening ??= layer(() => journey(0), 480);
            ctx.save();
            ctx.globalAlpha = .5 + .5 * Math.cos(Math.PI * t / .45);
            ctx.drawImage(opening, 0, 0, 480, 240);
            ctx.restore();
        }
    }

    return { duration, draw };
}

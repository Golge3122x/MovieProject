"use strict";

function initSceneCat(hero, picker, motion) {
    const actor = hero.querySelector(".scene-cat");
    const pupils = actor.querySelector(".traveller-gaze");
    const burner = actor.querySelector(".burner");
    const hints = {
        city: "Tabelanın ışıklarını değiştir",
        summit: "Balonu yükselt",
        screen: "Kedinin gözlüğünü tak veya çıkar"
    };
    let scene;
    let x = 0, y = 0;
    let vx = 0, vy = 0;
    let drag = null;
    let suppressClick = false;
    let pauseTimer;
    let voiceTimer;
    let liftedAt = -Infinity;

    // Etkileşim sırasında otomatik geçişin sahneyi değiştirmesini önle.
    function linger() {
        picker.classList.add("playing-scene");
        clearTimeout(pauseTimer);
        pauseTimer = setTimeout(() => picker.classList.remove("playing-scene"), 2300);
    }

    function reset() {
        scene = hero.dataset.backdrop;
        drag = null;
        liftedAt = -Infinity;
        x = y = vx = vy = 0;
        actor.style.transform = "";
        pupils.style.translate = "";
        actor.classList.remove("calling");
        actor.title = hints[scene];
        actor.setAttribute("aria-label", actor.title);
        if (!motion.matches) actor.animate([{opacity: 0}, {opacity: 1}], { duration: 470 });
    }

    actor.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0 || motion.matches) return;
        suppressClick = false;
        drag = { id: event.pointerId, left: event.clientX - x, top: event.clientY - y, moved: false };
        actor.setPointerCapture(drag.id);
        linger();
    });
    actor.addEventListener("pointermove", event => {
        if (drag?.id !== event.pointerId) return;
        const nextX = event.clientX - drag.left;
        const nextY = event.clientY - drag.top;
        if (!drag.moved && Math.hypot(nextX - x, nextY - y) < 5) return;
        drag.moved = true;
        const expanded = hero.classList.contains("expanded");
        const radius = actor.offsetWidth * .48;
        const left = expanded ? radius : Math.min(actor.offsetLeft, hero.clientWidth * .48 + radius);
        const right = hero.clientWidth - radius;
        x = Math.max(left, Math.min(right, actor.offsetLeft + nextX)) - actor.offsetLeft;
        const limit = expanded ? hero.clientHeight * .24 : Math.min(48, radius * .46);
        y = Math.min(limit, Math.max(-limit, nextY));
        vx = vy = 0;
        linger();
    });
    actor.addEventListener("lostpointercapture", event => {
        if (event.pointerId !== drag?.id) return;
        suppressClick = drag.moved;
        drag = null;
    });

    actor.addEventListener("click", event => {
        if (event.detail && suppressClick) {
            event.stopPropagation();
            return;
        }
        cinemaSound.play("cat");
        linger();
        actor.classList.add("calling");
        clearTimeout(voiceTimer);
        voiceTimer = setTimeout(() => actor.classList.remove("calling"), 430);
        if (scene === "city") {
            actor.classList.toggle("dimmed");
            vx = 265;
        } else if (scene === "summit") {
            liftedAt = performance.now();
            if (!motion.matches) burner.animate([{opacity: 1}, {opacity: 1}, {opacity: .28}], {duration: 1200});
        } else {
            actor.classList.toggle("bare-eyed");
            vy = -215;
        }
    });

    // Sürükleme bittiğinde tabela sarkaç gibi, balon daha yavaş geri döner.
    function update(delta, elapsed, pointer) {
        const city = scene === "city";
        const flying = scene === "summit";
        const age = (performance.now() - liftedAt) / 1000;
        if (!drag) {
            const lift = flying ? Math.max(0, 1 - age / 2.8) : 0;
            const targetY = flying ? 8 * Math.sin(elapsed * 1.9) - actor.offsetHeight * .3 * lift : 0;
            const spring = flying ? 18 : 45;
            vx -= x * spring * delta;
            vy += (targetY - y) * spring * delta;
            vx *= Math.exp(-delta * (city ? 2.3 : 5.2));
            vy *= Math.exp(-delta * 6);
            x += vx * delta;
            y += vy * delta;
        }
        const sway = (city ? 1.7 : .75) * Math.sin(elapsed * 1.65);
        const tilt = city ? -Math.atan2(x, actor.offsetTop) * 57.3 : vx * .02;
        actor.style.transform = `translate(${x}px,${y}px) rotate(${sway + tilt}deg)`;
        const dx = pointer ? pointer.x - actor.offsetLeft - x : 0;
        const dy = pointer ? pointer.y - actor.offsetTop - y : 0;
        const distance = Math.max(70, Math.hypot(dx, dy));
        pupils.style.translate = `${dx / distance * 5}px ${dy / distance * 3}px`;
    }

    actor.hidden = false;
    reset();
    new MutationObserver(reset).observe(hero, {attributes: true, attributeFilter: ["data-backdrop"]});
    motion.addEventListener("change", reset);
    return update;
}

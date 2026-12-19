"use strict";

const cinemaSound = (() => {
    const soundButtons = document.querySelectorAll(".sound-toggle");
    const sounds = new Map([...document.querySelectorAll("audio[data-sound]")]
        .map(audio => [audio.dataset.sound, audio]));
    const meows = ["cat", "cat-soft", "cat-short"].map(name => sounds.get(name));
    let nextMeow = 0;

    function play(name) {
        if (document.hidden || soundButtons[0].getAttribute("aria-pressed") !== "true") return;
        let audio = sounds.get(name);
        if (name === "cat") {
            if (meows.some(clip => !clip.paused)) return;
            audio = meows[nextMeow];
            nextMeow = (nextMeow + 1) % meows.length;
        }
        audio.currentTime = 0;
        audio.play().catch(() => {}); // Tarayıcı ses izni vermese de etkileşim çalışır.
    }
    function stopSounds() {
        for (const audio of sounds.values()) audio.pause();
    }
    function setSound(enabled) {
        for (const button of soundButtons) {
            button.setAttribute("aria-pressed", String(enabled));
            button.title = enabled ? "Sesi kapat" : "Sesi aç";
        }
        if (!enabled) stopSounds();
    }
    try {
        setSound(localStorage.getItem("movie.muted") !== "true");
    } catch {
        // Depolama kapalıysa ses tercihi bu sayfa için geçerli.
    }
    function toggleSound() {
        const enabled = soundButtons[0].getAttribute("aria-pressed") === "false";
        setSound(enabled);
        if (enabled) play("switch");
        try {
            localStorage.setItem("movie.muted", String(!enabled));
        } catch {
            // Tercih yalnızca bu sayfada tutulur.
        }
    }
    for (const button of soundButtons) {
        button.hidden = false;
        button.addEventListener("click", toggleSound);
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopSounds();
    });
    return { play, stop: name => sounds.get(name).pause() };
})();

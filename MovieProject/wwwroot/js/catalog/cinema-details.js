import { icon } from "../core/ui.js";

(() => {
    const motion = cinemaMotion;
    const slate = document.querySelector(".slate");
    const arm = slate.querySelector(".slate-arm");
    const stage = document.querySelector(".catalog-stage");
    const studio = stage.querySelector(".studio");
    const lights = document.querySelector(".aisle-switch");
    const movies = document.querySelector("#movie-list");

    function tossTickets() {
        const spread = Math.min(146, slate.parentElement.clientWidth * 0.34);
        for (const [index, symbol] of ["reel", "film", "play", "reel"].entries()) {
            const ticket = document.createElement("span");
            ticket.className = "ticket";
            ticket.setAttribute("aria-hidden", "true");
            ticket.append(icon(symbol));
            slate.append(ticket);
            const direction = index % 2 ? 1 : -1;
            const distance = direction * spread * (index < 2 ? 1 : 0.63);
            const peak = index < 2 ? -10 : -35;
            const flight = ticket.animate(
                [
                    { transform: "translate(0, 0) scale(.45)", opacity: 0 },
                    {
                        transform: `translate(${distance * 0.8}px,${peak}px) rotate(${direction * 17}deg)`,
                        opacity: 1,
                        offset: 0.34
                    },
                    {
                        transform: `translate(${distance}px,${peak + 14}px) rotate(${direction * 31}deg)`,
                        opacity: 1,
                        offset: 0.69
                    },
                    {
                        transform: `translate(${distance * 1.14}px,50px) rotate(${direction * 68}deg)`,
                        opacity: 0
                    }
                ],
                { duration: 1060, delay: index * 38, fill: "both" }
            );
            flight.onfinish = () => ticket.remove();
        }
    }

    slate.addEventListener("click", () => {
        if (arm.getAnimations().some((effect) => effect.id === "clap")) return;
        cinemaSound.play("clap");
        if (motion.matches) return;
        arm.animate(
            [
                { transform: "rotate(0deg)" },
                { transform: "rotate(-4deg)" },
                { transform: "rotate(0deg)" },
                { transform: "rotate(-16deg)" }
            ],
            { id: "clap", duration: 360, easing: "ease-out" }
        );
        if (!stage.classList.contains("dim")) {
            studio.animate([{ filter: "brightness(1.55)" }, { filter: "brightness(1)" }], {
                duration: 650
            });
        }
        tossTickets();
    });

    movies.addEventListener("pointermove", (event) => {
        const poster = event.target.closest(".poster");
        if (!poster || motion.matches || event.pointerType !== "mouse") return;
        const rect = poster.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        poster.style.setProperty("--tilt-x", (0.5 - y) * 4 + "deg");
        poster.style.setProperty("--tilt-y", (x - 0.5) * 5 + "deg");
        poster.style.setProperty("--spot-x", x * 100 + "%");
        poster.style.setProperty("--spot-y", y * 100 + "%");
    });

    lights.addEventListener("click", () => {
        const off = stage.classList.toggle("dim");
        lights.setAttribute("aria-pressed", String(!off));
        cinemaSound.play("switch");
    });
})();

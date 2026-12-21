import { protectRound } from "./guard.js";

const round = Number(document.querySelector("script[data-round]").dataset.round);
protectRound(() => {
  if (round === 2) {
    const audio = document.querySelector(".round-task audio");
    const listen = document.querySelector(".round-task .listen");
    const status = document.querySelector(".audio-status");
    if (!audio || !listen || !status) return;

    const updateLabel = () => {
      listen.textContent = audio.paused ? "◖)) Listen to the Task" : "Pause Task Audio";
    };
    for (const name of ["play", "pause", "ended"]) {
      audio.addEventListener(name, updateLabel);
    }
    listen.addEventListener("click", async () => {
      if (!audio.paused) {
        audio.pause();
        return;
      }
      status.textContent = "";
      if (!audio.hasAttribute("src")) audio.src = audio.dataset.src;
      try {
        await audio.play();
      } catch (error) {
        if (error.name !== "AbortError") status.textContent = "The audio could not play. Try again or read the task above.";
      }
    });
    return;
  }
  if (round !== 1) return;
  // Load the puzzle and its assets only after checking the pass.
  const script = document.createElement("script");
  script.src = "script.js";
  document.head.append(script);
});

import { completeRound, protectRound } from "./guard.js";

const round = Number(document.querySelector("script[data-round]").dataset.round);
let saving = false;

async function advance(button, feedback) {
  if (saving) return;
  saving = true;
  button.disabled = true;
  try {
    await completeRound("Mr_Hush", round + 1);
    location.assign("/Mr_Hush/round" + (round + 1) + "/index.html");
  } catch {
    saving = false;
    button.disabled = false;
    feedback.textContent = "Could not save progress. Please try again.";
  }
}

protectRound("Mr_Hush", round, () => {
  if (round === 2) {
    const video = document.getElementById("story");
    const next = document.getElementById("next-round");
    video.addEventListener("ended", () => { next.style.display = "block"; });
    next.addEventListener("click", () => advance(next, document.getElementById("feedback")));
    return;
  }
  // Load the puzzle and its assets only after checking the pass.
  window.finishRound = () => advance(document.querySelector(".unlock"), document.getElementById("feedback"));
  const script = document.createElement("script");
  script.src = "script.js";
  document.head.append(script);
});

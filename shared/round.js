import { protectRound } from "./guard.js";

const round = Number(document.querySelector("script[data-round]").dataset.round);
protectRound(() => {
  if (round === 2) {
    document.getElementById("next-round").addEventListener("click", () => {
      location.assign("/Mr_Hush/round3/index.html");
    });
    return;
  }
  // Load the puzzle and its assets only after checking the pass.
  const script = document.createElement("script");
  script.src = "script.js";
  document.head.append(script);
});

import { protectRound } from "./guard.js";

const round = Number(document.querySelector("script[data-round]").dataset.round);
protectRound(() => {
  if (round !== 1) return;
  // Load the puzzle and its assets only after checking the pass.
  const script = document.createElement("script");
  script.src = "script.js";
  document.head.append(script);
});

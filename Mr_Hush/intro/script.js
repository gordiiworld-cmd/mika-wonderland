import { protectRound, completeRound } from "/shared/guard.js";

// 1. Check that they bought Mr_Hush, are in their 3-day window, and unlocked intro (0)
protectRound("Mr_Hush", 0);

// 2. When they click LET'S PLAY!, unlock Round 1 in Firebase and go to round1
const Go = document.getElementById("go");

Go.addEventListener("click", () => {
  console.log("Button clicked! Unlocking Round 1...");
  completeRound("Mr_Hush", 1);
});

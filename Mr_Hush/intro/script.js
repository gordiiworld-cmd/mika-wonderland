import { protectRound, completeRound } from "/shared/guard.js";

protectRound("Mr_Hush", 0);
const go = document.getElementById("go");
go.addEventListener("click", async () => {
  go.disabled = true;
  go.textContent = "UNLOCKING...";
  try {
    await completeRound("Mr_Hush", 1);
    location.assign("/Mr_Hush/round1/index.html");
  } catch {
    go.disabled = false;
    go.textContent = "TRY AGAIN";
  }
});

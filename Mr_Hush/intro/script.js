import { protectRound } from "/shared/guard.js";

protectRound();
document.getElementById("go").addEventListener("click", () => {
  location.assign("/Mr_Hush/round1/index.html");
});

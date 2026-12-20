import { protectRound } from "/shared/guard.js";

protectRound(() => {
  const video = document.getElementById("story");
  const go = document.getElementById("go");
  const hint = document.getElementById("watch-hint");
  go.disabled = true;
  video.addEventListener("ended", () => {
    if (!go.disabled) return;
    // Only count playback in this tab. Seeking straight to the end skips footage.
    const played = video.played;
    let watched = 0;
    for (let i = 0; i < played.length; i++) {
      watched += played.end(i) - played.start(i);
    }
    if (watched >= video.duration - 0.5) {
      go.disabled = false;
      hint.hidden = true;
    } else {
      hint.textContent = "Watch the whole intro to start. Replay the video to catch any part you skipped.";
    }
  });
  go.addEventListener("click", () => {
    if (!go.disabled) location.assign("/Mr_Hush/round1/index.html");
  });
});

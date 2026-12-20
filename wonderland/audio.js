document.querySelectorAll("button[data-play]").forEach((button) => {
  const audio = document.getElementById(button.dataset.play);
  button.addEventListener("click", () => {
    audio?.play().catch(() => { button.title = "Audio unavailable"; });
  });
});

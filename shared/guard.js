import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { auth } from "/shared/firebase-config.js";
const login = "/login.html?redirect=" + encodeURIComponent(location.pathname);
const content = document.getElementById("round-content");
let viewer = null;
let refreshTimer;
let revision = 0;

function lock() {
  viewer = null;
  clearTimeout(refreshTimer);
  content.style.display = "none";
  content.querySelectorAll("video,audio").forEach(media => media.pause());
}

async function check(user) {
  const response = await fetch("/quest-access", {
    method: "POST",
    headers: { Authorization: "Bearer " + await user.getIdToken() },
  });
  if (!response.ok) throw new Error("Access unavailable");
  return response.json();
}

export function protectRound(ready) {
  let initialized = false;
  const timeout = setTimeout(() => location.replace(login + "&retry=1"), 20000);
  async function verify(user) {
    const current = ++revision;
    if (!user?.email || viewer !== user.uid) lock();
    if (!user?.email) return location.replace(login);
    try {
      if (!user.emailVerified) {
        await user.reload();
        if (current !== revision) return;
        if (!user.emailVerified) return location.replace(login + "&verify=1");
        await user.getIdToken(true);
      }
      const result = await check(user);
      if (current !== revision) return;
      if (result.redirect) {
        lock();
        return location.replace(result.redirect);
      }
      viewer = user.uid;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => verify(auth.currentUser), Math.min(result.remaining + 100, 45 * 60000));
      if (!initialized) {
        initialized = true;
        // The secure media cookie is set before fetching any protected resource.
        for (const video of content.querySelectorAll("video[data-src]")) {
          video.poster = video.dataset.poster;
          video.src = video.dataset.src;
        }
        ready?.();
      }
      content.style.display = "block";
    } catch {
      if (current === revision) {
        lock();
        location.replace(login + "&retry=1");
      }
    } finally {
      if (current === revision) clearTimeout(timeout);
    }
  }
  onAuthStateChanged(auth, verify);
  window.addEventListener("pagehide", () => { ++revision; lock(); });
  window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
}

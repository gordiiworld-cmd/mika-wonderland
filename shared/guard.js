import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { auth } from "/shared/firebase-config.js";
const login = "/login.html?redirect=" + encodeURIComponent(location.pathname);
const content = document.getElementById("round-content");
let access = null;
let refreshTimer;
let revision = 0;

function lock() {
  access = null;
  clearTimeout(refreshTimer);
  content.style.display = "none";
  content.querySelectorAll("video,audio").forEach(media => media.pause());
}

async function check(user, round, advance) {
  const response = await fetch("/quest-access", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
    body: JSON.stringify({ round, advance }),
  });
  if (!response.ok) throw new Error("Access unavailable");
  return response.json();
}

export function protectRound(quest, round, ready) {
  let initialized = false;
  const timeout = setTimeout(() => location.replace(login + "&retry=1"), 20000);
  async function verify(user) {
    const current = ++revision;
    if (!user?.email || access?.uid !== user.uid) lock();
    if (!user?.email) return location.replace(login);
    try {
      if (!user.emailVerified) {
        await user.reload();
        if (current !== revision) return;
        if (!user.emailVerified) return location.replace(login + "&verify=1");
        await user.getIdToken(true);
      }
      const result = await check(user, round, false);
      if (current !== revision) return;
      if (result.redirect) {
        lock();
        return location.replace(result.redirect);
      }
      access = { uid: user.uid, quest, round };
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

export async function completeRound(quest, next) {
  const grant = access;
  if (!grant || grant.quest !== quest || next !== grant.round + 1 ||
      auth.currentUser?.uid !== grant.uid) throw new Error("Round unavailable");
  const result = await check(auth.currentUser, grant.round, true);
  if (result.redirect || access?.uid !== grant.uid) throw new Error("Access changed");
}

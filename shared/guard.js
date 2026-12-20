import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { auth, db } from "/shared/firebase-config.js";

let activeUserEmail = null;
let activeQuestName = null;
let activePassIndex = -1;

export function protectRound(questName, requiredRound) {
  const currentPath = encodeURIComponent(window.location.pathname + window.location.search);

  // Safety net: never leave a customer stuck on a blank white screen if Firebase hangs
  const failSafeTimer = setTimeout(async () => {
    try { await signOut(auth); } catch (_) {}
    window.location.href = `/login.html?redirect=${currentPath}`;
  }, 8000);

  onAuthStateChanged(auth, async (user) => {
    try {
      if (!user || !user.email) {
        clearTimeout(failSafeTimer);
        window.location.href = `/login.html?redirect=${currentPath}`;
        return;
      }

      const email = user.email.toLowerCase();
      const userRef = doc(db, "paid_users", email);
      const snap = await getDoc(userRef);

      if (!snap.exists()) {
        clearTimeout(failSafeTimer);
        window.location.href = "/expired.html";
        return;
      }

      const data = snap.data();
      const passesKey = `${questName}_passes`;

      const passes = Array.isArray(data[passesKey]) ? [...data[passesKey]] : [];
      if (data[questName]) {
        passes.push({ ...data[questName], _isLegacy: true });
      }

      if (passes.length === 0) {
        clearTimeout(failSafeTimer);
        window.location.href = "/expired.html";
        return;
      }

      const now = Date.now();

      // 1. Check if ANY pass is currently active right now
      const activeIdx = passes.findIndex((p) => {
        const start = Date.parse(p.startsAt);
        const end = Date.parse(p.expiresAt);
        return now >= start && now <= end;
      });

      if (activeIdx !== -1) {
        const currentPass = passes[activeIdx];
        const unlocked = currentPass.unlockedRound || 0;

        if (requiredRound > unlocked) {
          clearTimeout(failSafeTimer);
          const targetFolder = unlocked === 0 ? "intro" : `round${unlocked}`;
          window.location.href = `/${questName}/${targetFolder}/index.html`;
          return;
        }

        activeUserEmail = email;
        activeQuestName = questName;
        activePassIndex = currentPass._isLegacy ? -1 : activeIdx;

        clearTimeout(failSafeTimer);
        const content = document.getElementById("round-content");
        if (content) content.style.display = "block";
        return;
      }

      // 2. Check for soonest upcoming pass
      const upcomingPasses = passes
        .filter((p) => now < Date.parse(p.startsAt))
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

      clearTimeout(failSafeTimer);
      if (upcomingPasses.length > 0) {
        window.location.href = `/waiting.html?start=${encodeURIComponent(upcomingPasses[0].startsAt)}`;
        return;
      }

      // 3. All passes expired
      window.location.href = "/expired.html";
    } catch (err) {
      console.error("Guard verification error:", err);
      clearTimeout(failSafeTimer);
      try { await signOut(auth); } catch (_) {}
      window.location.href = `/login.html?redirect=${currentPath}`;
    }
  });
}

export async function completeRound(questName, nextRoundNumber) {
  if (!activeUserEmail) return;
  const userRef = doc(db, "paid_users", activeUserEmail);

  if (activePassIndex === -1) {
    await updateDoc(userRef, {
      [`${questName}.unlockedRound`]: nextRoundNumber,
    });
  } else {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const passesKey = `${questName}_passes`;
    const passes = snap.data()[passesKey] || [];
    if (passes[activePassIndex] && (passes[activePassIndex].unlockedRound || 0) < nextRoundNumber) {
      passes[activePassIndex].unlockedRound = nextRoundNumber;
      await updateDoc(userRef, { [passesKey]: passes });
    }
  }
}
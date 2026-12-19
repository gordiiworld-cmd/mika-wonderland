import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "/shared/firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let activeUserEmail = null;
let activeQuestName = null;
let activePassIndex = -1; // -1 means legacy single object, >= 0 means index in *_passes array

export function protectRound(questName, requiredRound) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      const currentPath = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login.html?redirect=${currentPath}`;
      return;
    }

    const email = user.email.toLowerCase();
    const userRef = doc(db, "paid_users", email);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      window.location.href = "/expired.html";
      return;
    }

    const data = snap.data();
    const passesKey = `${questName}_passes`;

    // Combine multi-purchase passes with any legacy single-object purchase
    const passes = Array.isArray(data[passesKey]) ? [...data[passesKey]] : [];
    if (data[questName]) {
      passes.push({ ...data[questName], _isLegacy: true });
    }

    if (passes.length === 0) {
      window.location.href = "/expired.html";
      return;
    }

    const now = Date.now();

    // 1. Check if ANY pass is currently active right now
    let activeIdx = passes.findIndex((p) => {
      const start = Date.parse(p.startsAt);
      const end = Date.parse(p.expiresAt);
      return now >= start && now <= end;
    });

    if (activeIdx !== -1) {
      const currentPass = passes[activeIdx];
      const unlocked = currentPass.unlockedRound || 0;

      // Prevent skipping ahead to rounds they haven't unlocked yet
      if (requiredRound > unlocked) {
        const targetFolder = unlocked === 0 ? "intro" : `round${unlocked}`;
        window.location.href = `/${questName}/${targetFolder}/index.html`;
        return;
      }

      // Save state so completeRound() updates the exact active pass
      activeUserEmail = email;
      activeQuestName = questName;
      activePassIndex = currentPass._isLegacy ? -1 : activeIdx;

      // Unlock the page!
      const content = document.getElementById("round-content");
      if (content) content.style.display = "block";
      return;
    }

    // 2. No active pass right now — check for the soonest upcoming pass
    const upcomingPasses = passes
      .filter((p) => now < Date.parse(p.startsAt))
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

    if (upcomingPasses.length > 0) {
      window.location.href = `/waiting.html?start=${encodeURIComponent(upcomingPasses[0].startsAt)}`;
      return;
    }

    // 3. All passes have expired
    window.location.href = "/expired.html";
  });
}

export async function completeRound(questName, nextRoundNumber) {
  if (!activeUserEmail) return;
  const userRef = doc(db, "paid_users", activeUserEmail);

  if (activePassIndex === -1) {
    // Update legacy single-object record
    await updateDoc(userRef, {
      [`${questName}.unlockedRound`]: nextRoundNumber,
    });
  } else {
    // Update the specific pass inside *_passes array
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

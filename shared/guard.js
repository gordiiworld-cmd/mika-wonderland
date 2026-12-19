import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { auth, db } from "/shared/firebase-config.js";

// Call this on every quest page (0 = intro, 1 = round1, 2 = round2, etc.)
export function protectRound(productName, requiredRound) {
  onAuthStateChanged(auth, async (user) => {
    // 1. Not logged in -> send to login.html (and remember where they came from)
    if (!user) {
      const currentPath = encodeURIComponent(window.location.pathname);
      window.location.href = `/login.html?redirect=${currentPath}`;
      return;
    }

    // 2. Look up their purchase record in Firestore
    const userRef = doc(db, "paid_users", user.email.toLowerCase());
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists() || !userSnap.data()[productName]) {
      alert("No active purchase found for this quest on your account.");
      window.location.href = "/NEWSTORY/index.html";
      return;
    }

    const productData = userSnap.data()[productName];
    const now = new Date();
    const startDate = new Date(productData.startsAt);
    const expireDate = new Date(productData.expiresAt);

    // 3. Too early -> send to waiting room with their start date
    if (now < startDate) {
      window.location.href = `/waiting.html?start=${encodeURIComponent(productData.startsAt)}`;
      return;
    }

    // 4. Too late -> 3 days are over
    if (now >= expireDate) {
      window.location.href = "/expired.html";
      return;
    }

    // 5. Round check (0 is intro, 1 is round1, etc.)
    const currentRound = productData.unlockedRound ?? 0;
    if (currentRound < requiredRound) {
      const targetFolder = currentRound === 0 ? "intro" : `round${currentRound}`;
      window.location.href = `/${productName}/${targetFolder}/index.html`;
      return;
    }

    // 6. All checks passed! Reveal the hidden quest content
    const content = document.getElementById("round-content");
    if (content) content.style.display = "block";
  });
}

// Call this when the player beats a round to unlock the next one
export async function completeRound(productName, nextRoundNumber) {
  const user = auth.currentUser;
  if (!user) return;

  const userRef = doc(db, "paid_users", user.email.toLowerCase());
  await updateDoc(userRef, {
    [`${productName}.unlockedRound`]: nextRoundNumber
  });

  const nextFolder = nextRoundNumber === 0 ? "intro" : `round${nextRoundNumber}`;
  window.location.href = `/${productName}/${nextFolder}/index.html`;
}

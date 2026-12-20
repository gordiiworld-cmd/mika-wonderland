const { randomBytes, createHash } = require("node:crypto");
const { questEmail } = require("./email.js");

function active(pass, now) {
  return pass && Date.parse(pass.startsAt) <= now && now < Date.parse(pass.expiresAt);
}

// All grant decisions use the server clock and the verified Firebase identity.
function selectPass(data, round, now = Date.now()) {
  const passes = Array.isArray(data.Mr_Hush_passes) ? data.Mr_Hush_passes : [];
  const index = passes.findIndex(p => active(p, now));
  const pass = index < 0 ? data.Mr_Hush : passes[index];
  if (!active(pass, now)) {
    const future = [...passes, data.Mr_Hush].map(p => Date.parse(p?.startsAt)).filter(t => t > now);
    if (future.length) return { redirect: "/waiting.html?start=" + encodeURIComponent(new Date(Math.min(...future)).toISOString()) };
    return { redirect: "/expired.html" };
  }
  const unlocked = pass.unlockedRound || 0;
  if (round > unlocked) {
    return { redirect: "/Mr_Hush/" + (unlocked ? "round" + unlocked : "intro") + "/index.html" };
  }
  return { index, pass, unlocked };
}

function registerQuest(app, { db, auth, send }) {
  const sessions = new Map();
  const cookie = "__Host-newstory";
  const readCookie = req => req.headers.cookie?.split(/;\s*/).find(s => s.startsWith(cookie + "="))?.slice(cookie.length + 1);
  setInterval(() => {
    for (const [key, value] of sessions) if (value.until <= Date.now()) sessions.delete(key);
  }, 60000).unref();

  // Only Nginx's internal auth_request location can reach this listener.
  app.get("/internal-media", (req, res) => {
    const session = sessions.get(readCookie(req));
    const folder = /^\/Mr_Hush\/(intro|round[1-3])\//.exec(req.get("X-Original-URI") || "")?.[1];
    const round = folder === "intro" ? 0 : Number(folder?.slice(-1));
    res.sendStatus(session && session.until > Date.now() && round <= session.unlocked ? 204 : 403);
  });

  async function identify(req, res, next) {
    const token = req.get("authorization")?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!token) return res.sendStatus(401);
    try {
      const user = await auth.verifyIdToken(token, true);
      if (!user.email || user.firebase?.sign_in_provider !== "password") return res.sendStatus(403);
      req.user = user;
      next();
    } catch {
      return res.sendStatus(401);
    }
  }

  app.post("/quest-access", identify, async (req, res) => {
    if (!req.user.email_verified) return res.sendStatus(403);
    const { round, advance } = req.body || {};
    if (![0,1,2,3].includes(round) || typeof advance !== "boolean" || (advance && round === 3)) {
      return res.sendStatus(400);
    }
    const email = req.user.email.toLowerCase();
    if (email.includes("/")) return res.sendStatus(400);
    const ref = db.collection("paid_users").doc(email);
    const grant = advance ? await db.runTransaction(async tx => {
      const data = (await tx.get(ref)).data() || {};
      const result = selectPass(data, round);
      if (result.redirect || result.unlocked > round) return result;
      const next = round + 1;
      if (result.index < 0) {
        tx.update(ref, { "Mr_Hush.unlockedRound": next });
      } else {
        const passes = data.Mr_Hush_passes;
        passes[result.index] = { ...result.pass, unlockedRound: next };
        tx.update(ref, { Mr_Hush_passes: passes });
      }
      return { ...result, unlocked: next };
    }) : selectPass((await ref.get()).data() || {}, round);

    if (grant.redirect) return res.json({ redirect: grant.redirect });
    // Opaque media tickets stay in memory. Never send a Firebase token in a URL.
    const old = readCookie(req);
    const ticket = sessions.get(old)?.uid === req.user.uid ? old : randomBytes(32).toString("hex");
    const until = Math.min(Date.parse(grant.pass.expiresAt), Date.now() + 3600000);
    sessions.set(ticket, { uid: req.user.uid, unlocked: grant.unlocked, until });
    res.cookie(cookie, ticket, { secure: true, httpOnly: true, sameSite: "strict", path: "/", maxAge: until - Date.now() });
    res.json({ remaining: Math.max(0, Date.parse(grant.pass.expiresAt) - Date.now()) });
  });

  app.post("/quest-logout", (req, res) => {
    sessions.delete(readCookie(req));
    res.clearCookie(cookie, { secure: true, httpOnly: true, sameSite: "strict", path: "/" });
    res.sendStatus(204);
  });

  // Limit repeated requests across processes without exposing addresses in logs.
  async function reserveMail(email, kind) {
    const key = createHash("sha256").update(kind + ":" + email).digest("hex");
    const ref = db.collection("quest_mail_limits").doc(key);
    return db.runTransaction(async tx => {
      const { sent = [] } = (await tx.get(ref)).data() || {};
      const now = Date.now();
      const recent = sent.filter(t => t > now - 3600000);
      if (recent.length >= 5 || recent.some(t => t > now - 60000)) return false;
      tx.set(ref, { sent: [...recent, now] });
      return true;
    });
  }

  app.post("/quest-verify", identify, async (req, res) => {
    if (req.user.email_verified) return res.sendStatus(204);
    const email = req.user.email.toLowerCase();
    if (!await reserveMail(email, "verify")) return res.sendStatus(429);
    const link = await auth.generateEmailVerificationLink(email);
    await send(email, questEmail("verify", { email, link }));
    res.sendStatus(204);
  });

  app.post("/quest-reset", (req, res) => {
    const email = req.body?.email;
    if (typeof email !== "string" || email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(email)) {
      return res.sendStatus(400);
    }
    // Identical acknowledgement and timing for existing and unknown addresses.
    res.sendStatus(202);
    async function deliver() {
      const user = await auth.getUserByEmail(email);
      if (user.disabled || !user.email || !await reserveMail(user.email.toLowerCase(), "reset")) return;
      const link = await auth.generatePasswordResetLink(user.email);
      await send(user.email, questEmail("reset", { email: user.email, link }));
    }
    deliver().catch(error => {
      if (error.code !== "auth/user-not-found") console.error("Password reset delivery failed");
    });
  });
}
module.exports = { registerQuest, selectPass };

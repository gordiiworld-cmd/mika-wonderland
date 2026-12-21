const { randomBytes, createHash } = require("node:crypto");
const { questEmail } = require("./email.js");

function active(pass, now) {
  return pass && Date.parse(pass.startsAt) <= now && now < Date.parse(pass.expiresAt);
}

// All pages and media share one read-only entitlement for the entire pass.
function selectPass(data, now = Date.now()) {
  const passes = Array.isArray(data.Mr_Hush_passes) ? data.Mr_Hush_passes : [];
  const candidates = [...passes, data.Mr_Hush];
  const pass = candidates.find(p => active(p, now));
  if (pass) return { pass };
  const future = candidates.map(p => Date.parse(p?.startsAt)).filter(t => t > now);
  if (future.length) return { redirect: "/waiting.html?start=" + encodeURIComponent(new Date(Math.min(...future)).toISOString()) };
  return { redirect: "/expired.html" };
}

// Preparing the quest does not grant early access to the game.
function materialsUntil(data, now = Date.now()) {
  const passes = Array.isArray(data.Mr_Hush_passes) ? data.Mr_Hush_passes : [];
  return [...passes, data.Mr_Hush].reduce((latest, pass) => {
    const end = Date.parse(pass?.expiresAt);
    return Date.parse(pass?.startsAt) < end && end > now ? Math.max(latest, end) : latest;
  }, 0);
}

function registerQuest(app, { db, auth, send, purchaseFiles = [] }) {
  const sessions = new Map();
  const cookie = "__Host-newstory";
  const readCookie = req => req.headers.cookie?.split(/;\s*/).find(s => s.startsWith(cookie + "="))?.slice(cookie.length + 1);
  setInterval(() => {
    for (const [key, value] of sessions) if (value.until <= Date.now()) sessions.delete(key);
  }, 60000).unref();

  // Only Nginx's internal auth_request location can reach this listener.
  app.get("/internal-media", (req, res) => {
    const session = sessions.get(readCookie(req));
    const questPath = /^\/Mr_Hush\/(intro|round[1-3])\//.test(req.get("X-Original-URI") || "");
    res.sendStatus(questPath && session && session.until > Date.now() ? 204 : 403);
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
    const email = req.user.email.toLowerCase();
    if (email.includes("/")) return res.sendStatus(400);
    const ref = db.collection("paid_users").doc(email);
    const data = (await ref.get()).data() || {};
    if (req.body?.scope === "materials") {
      const until = materialsUntil(data);
      if (!until) return res.sendStatus(403);
      const files = purchaseFiles.map(file => ({
        id: file.filename === "PARENT GUIDE.pdf" ? "guide" : file.filename.slice(0, -4), file,
      }));
      if (req.body.file === undefined) {
        return res.json({ files: files.map(item => item.id), remaining: until - Date.now() });
      }
      const selected = files.find(item => item.id === req.body.file);
      if (!selected) return res.sendStatus(404);
      return res.set("X-Content-Type-Options", "nosniff").type("application/pdf").send(selected.file.content);
    }
    const grant = selectPass(data);
    if (grant.redirect) return res.json({ redirect: grant.redirect });
    // Opaque media tickets stay in memory. Never send a Firebase token in a URL.
    const old = readCookie(req);
    const ticket = sessions.get(old)?.uid === req.user.uid ? old : randomBytes(32).toString("hex");
    const until = Math.min(Date.parse(grant.pass.expiresAt), Date.now() + 3600000);
    sessions.set(ticket, { uid: req.user.uid, until });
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

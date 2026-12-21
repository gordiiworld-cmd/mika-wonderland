const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const source = path.dirname(fs.realpathSync(__filename));
const { registerQuest } = require(path.join(source, "quest.js"));
const { fulfill } = require(path.join(source, "orders.js"));
const { registerConversions } = require(path.join(source, "conversions.js"));

function createApp(services) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });
  app.post("/stripe-webhook", express.raw({ type: "application/json", limit: "256kb", inflate: false }), async (req, res) => {
    let event;
    try {
      event = services.verify(req.body, req.get("stripe-signature"));
    } catch {
      return res.status(400).send("Invalid webhook");
    }
    try {
      await fulfill(event, services);
      res.json({ received: true });
    } catch (error) {
      const messages = ["Invalid buyer", "Unknown checkout time zone", "Invalid checkout date", "Delivery pending"];
      const reason = messages.includes(error.message) ? error.message : (error.code || "fulfillment");
      console.error("Order needs retry or review", event.id, reason);
      res.sendStatus(500);
    }
  });

  app.use(express.json({ limit: "4kb", inflate: false }));
  registerQuest(app, services);
  registerConversions(app, services.db);
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = [400, 413, 415].includes(error.status) ? error.status : 500;
    if (status === 500) console.error("Quest request failed", req.path);
    res.sendStatus(status);
  });
  return app;
}

// Keep parent-only files outside the site, including the public Git checkout.
function readPurchaseFiles(directory) {
  if (!fs.existsSync(path.join(directory, "PARENT GUIDE.pdf"))) {
    console.warn("Parent Guide unavailable in the parent library");
    return [];
  }
  const names = ["PARENT GUIDE.pdf", "letter.pdf", "footprints.pdf", "single.pdf", "double.pdf"];
  return names.flatMap((filename, index) => {
    const file = path.join(directory, filename);
    if (index > 0 && !fs.existsSync(file)) return [];
    const content = fs.readFileSync(file);
    if (content.subarray(0, 5).toString() !== "%PDF-") throw Error("Invalid quest PDF");
    return [{ filename, content, contentType: "application/pdf" }];
  });
}

function production() {
  require("dotenv").config({ path: "/etc/newstory-secrets/.env", quiet: true });
  const { initializeApp, cert } = require("firebase-admin/app");
  const { getFirestore } = require("firebase-admin/firestore");
  const { getAuth } = require("firebase-admin/auth");
  const serviceAccount = require("/etc/newstory-secrets/firebase-admin.json");
  if (serviceAccount.project_id !== "newstory-quest") throw Error("Unexpected Firebase project");
  for (const key of ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "GMAIL_USER", "GMAIL_APP_PASSWORD"]) {
    if (!process.env[key]) throw Error("Missing " + key);
  }
  initializeApp({ credential: cert(serviceAccount) });
  const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
  const mailer = require("nodemailer").createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    disableFileAccess: true, disableUrlAccess: true,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000,
  });
  return {
    db: getFirestore(), auth: getAuth(),
    purchaseFiles: readPurchaseFiles("/var/www/newstory-webhook/parent-files"),
    verify: (body, signature) => stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET),
    send: (email, message) => mailer.sendMail({
      from: { name: "NEW STORY Quests", address: process.env.GMAIL_USER },
      to: { address: email }, ...message,
    }),
  };
}

if (require.main === module || process.env.pm_id !== undefined) {
  createApp(production()).listen(Number(process.env.NEWSTORY_PORT || 3000), "127.0.0.1");
}
module.exports = { createApp, readPurchaseFiles };

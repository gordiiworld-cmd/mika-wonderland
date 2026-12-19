require("dotenv").config({ path: "/etc/newstory-secrets/.env" });
const express = require("express");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");

// Load Firebase Admin service account stored outside Git
const serviceAccount = require("/etc/newstory-secrets/firebase-admin.json");
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

const app = express();

// Configure Gmail SMTP using Google App Password
const mailer = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

// Stripe requires the raw body to verify the webhook signature
app.post("/stripe-webhook", express.raw({ type: "application/json" }), async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const email = session.customer_details.email.toLowerCase();

    try {
      // 1. Idempotency check: prevent duplicate Stripe retries from resetting progress or resending emails
      const eventRef = db.collection("processed_stripe_events").doc(event.id);
      const existingEvent = await eventRef.get();
      if (existingEvent.exists) {
        console.log(`Duplicate Stripe event ${event.id} ignored.`);
        return res.json({ received: true });
      }

      // 2. Grab both custom fields by label (order-independent)
      const fields = session.custom_fields || [];
      const dateField = fields.find(f => f.label?.custom?.toLowerCase().includes("date"))?.text?.value?.trim();
      const tzField = fields.find(f => f.label?.custom?.toLowerCase().includes("time zone"))?.dropdown?.value || "";

      // 3. Extract UTC offset from either "UTC-05:00" or Stripe's slugified "utc0500" / "utc+0100"
      const offsetMatch = tzField.match(/UTC([+-]\d{2}:\d{2})/i) || tzField.match(/utc([+-]?)(\d{2})(\d{2})/i);
      let offset = "Z";
      if (offsetMatch) {
        if (offsetMatch.length === 2) {
          offset = offsetMatch[1];
        } else {
          const sign = offsetMatch[1] || "-";
          offset = `${sign}${offsetMatch[2]}:${offsetMatch[3]}`;
        }
      }

      // 4. Parse customer's chosen start date at 00:00:00 in their selected time zone
      const tempDate = dateField ? new Date(dateField) : new Date();
      const validDate = !isNaN(tempDate.getTime()) ? tempDate : new Date();
      const yyyy = validDate.getUTCFullYear();
      const mm = String(validDate.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(validDate.getUTCDate()).padStart(2, "0");

      const startLocal = new Date(`${yyyy}-${mm}-${dd}T00:00:00${offset}`);
      const startsAt = startLocal.toISOString();
      const expiresAt = new Date(startLocal.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString();

      // 5. Save 3-day access to Firestore
       await db.collection("paid_users").doc(email).set(
     {
       Mr_Hush_passes: FieldValue.arrayUnion({
         id: event.id,
         startsAt,
         expiresAt,
         unlockedRound: 0,
       }),
     },
     { merge: true }
   );

      // 6. Send welcome email with full quest URL
      await mailer.sendMail({
        from: `"NEWSTORY Quests" <${process.env.GMAIL_USER}>`,
        to: email,
        subject: "Your 3-Day Access to Mr. Hush Is Ready!",
        html: `
          <p>Thank you for purchasing <strong>Mr. Hush</strong>!</p>
          <p><strong>Your 3-Day Window:</strong><br>
          Starts: ${startsAt}<br>
          Expires: ${expiresAt}</p>
          <p><strong>How to Enter:</strong><br>
          1. Click here when your start date arrives: <a href="https://newstory.uplinkservers.com/Mr_Hush/intro/index.html">Enter Mr. Hush</a><br>
          2. Create your password (if it's your first time) or sign in using this exact email: <strong>${email}</strong></p>
        `,
      });

      // 7. Record event ID so retries are safely skipped
      await eventRef.set({
        email,
        processedAt: new Date().toISOString(),
      });

      console.log(`Success: Unlocked Mr_Hush and emailed ${email} (Event: ${event.id})`);
    } catch (err) {
      console.error("Error processing order:", err);
      return res.status(500).send("Internal Server Error");
    }
  }

  res.json({ received: true });
});

app.listen(3000, "127.0.0.1", () => {
  console.log("Webhook server listening on 127.0.0.1:3000");
});

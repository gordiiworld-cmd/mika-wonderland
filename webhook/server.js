require("dotenv").config({ path: "/etc/newstory-secrets/.env" });
const express = require("express");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");

// Load your Firebase Admin key stored safely on the container
const serviceAccount = require("/etc/newstory-secrets/firebase-admin.json");
initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();


const app = express();

// Configure Gmail SMTP using your 16-character Google App Password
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
    // Safely parse any date format the customer enters (falls back to today if invalid/blank)
    const rawDate = session.custom_fields?.[0]?.text?.value?.trim();
    const tempDate = rawDate ? new Date(rawDate) : new Date();
    const validDate = !isNaN(tempDate.getTime()) ? tempDate : new Date();

    const startsAt = new Date(Date.UTC(
      validDate.getUTCFullYear(),
      validDate.getUTCMonth(),
      validDate.getUTCDate()
    )).toISOString();

    const expiresAt = new Date(Date.parse(startsAt) + 3 * 24 * 60 * 60 * 1000).toISOString();


    try {
      // 1. Save 3-day access to Firestore
      await db.collection("paid_users").doc(email).set(
        {
          Mr_Hush: {
            startsAt,
            expiresAt,
            unlockedRound: 0,
          },
        },
        { merge: true }
      );

      // 2. Send confirmation email with link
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
          2. Sign in (or click "First Time? Set Password") using this exact email: <strong>${email}</strong></p>
        `,
      });

      console.log(`Success: Unlocked Mr_Hush and emailed ${email}`);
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

const { randomUUID } = require("node:crypto");

// Only called during fulfillment of a verified Mr. Hush payment.
// This link charges USD. Never infer an amount from the listed price.
function purchaseRecord(session) {
  if (!session.livemode || session.payment_status !== "paid" ||
      session.currency !== "usd" || !Number.isSafeInteger(session.amount_total) ||
      session.amount_total <= 0) return {};
  return { conversion: { eventID: randomUUID(), value: session.amount_total / 100, currency: "USD" } };
}

async function claimPurchase(db, id) {
  const ref = db.collection("processed_stripe_events").doc(id);
  return db.runTransaction(async tx => {
    const receipt = (await tx.get(ref)).data();
    if (!receipt) return null;
    if (receipt.status === "skipped" || !receipt.conversion || receipt.claimedAt) return false;
    tx.update(ref, { claimedAt: new Date().toISOString() });
    return receipt.conversion;
  });
}

function registerConversions(app, db) {
  app.post("/quest-conversion", async (req, res) => {
    const id = req.body?.session;
    if (typeof id !== "string" || !/^cs_live_[a-zA-Z0-9]{20,180}$/.test(id)) {
      return res.sendStatus(400);
    }
    const result = await claimPurchase(db, id);
    if (result === null) return res.sendStatus(202);
    if (!result) return res.sendStatus(204);
    res.json(result);
  });
}
module.exports = { registerConversions, purchaseRecord, claimPurchase };

const { randomUUID } = require("node:crypto");
const { questEmail } = require("./email.js");
const paymentLink = "plink_1UmkK0DDr2tVZ3WWDYNAqiIN";
// Stripe slugs discard the sign, and the displayed winter offsets change in summer.
const zones = new Map([
  ["easterntimeutc0500", "America/New_York"], ["centraltimeutc0600", "America/Chicago"],
  ["mountaintimeutc0700", "America/Denver"], ["pacifictimeutc0800", "America/Los_Angeles"],
  ["uklondonutc0000", "Europe/London"], ["centraleuropeutc0100", "Europe/Berlin"],
]);

// Convert a calendar midnight to UTC using that date's actual regional offset.
// These six regions change clocks away from midnight. Check the result explicitly.
function midnight(utcDay, timeZone) {
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", hourCycle: "h23",
  });
  let t = utcDay;
  for (let attempt = 0; attempt < 3; attempt++) {
    const v = Object.fromEntries(clock.formatToParts(t).map(part => [part.type, Number(part.value)]));
    const delta = utcDay - Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute);
    if (delta === 0) return new Date(t).toISOString();
    t += delta;
  }
  throw Error("Cannot resolve local midnight");
}

function orderFrom(session) {
  const email = session.customer_details?.email?.trim().toLowerCase();
  if (!email || email.length > 254 || !/^[^\s@,;<>/]+@[^\s@,;<>/]+$/.test(email)) throw Error("Invalid buyer");
  const fields = session.custom_fields || [];
  const date = fields.find(f => f.key === "queststartdateyyyymmdd")?.text?.value?.trim();
  const zone = fields.find(f => f.key === "yourtimezone")?.dropdown?.value;
  const timeZone = zones.get(zone);
  if (!timeZone || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      new Date(date + "T00:00:00Z").toISOString().slice(0, 10) !== date) throw Error("Invalid access window");
  const day = Date.parse(date + "T00:00:00Z");
  return {
    email, timeZone,
    startsAt: midnight(day, timeZone),
    expiresAt: midnight(day + 3 * 86400000, timeZone),
  };
}

async function fulfill(event, { db, send }) {
  if (!["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) return;
  const session = event.data.object;
  if (session.mode !== "payment" || session.payment_link !== paymentLink ||
      !["paid", "no_payment_required"].includes(session.payment_status)) return;
  const order = orderFrom(session);
  const { email, startsAt, expiresAt, timeZone } = order;
  const history = db.collection("processed_stripe_events");
  const old = history.doc(event.id);
  const ref = history.doc(session.id);
  const customer = db.collection("paid_users").doc(email);
  const claim = randomUUID();

  // Write the grant and checkout receipt atomically. A failed SMTP attempt can
  // retry without changing progress, even when Stripe issues a second event ID.
  const deliver = await db.runTransaction(async tx => {
    const [legacy, receipt] = await tx.getAll(old, ref);
    if (legacy.exists || receipt.data()?.mailedAt) return false;
    if (receipt.data()?.leaseUntil > Date.now()) throw Error("Delivery pending");
    if (!receipt.exists) {
      const passes = (await tx.get(customer)).data()?.Mr_Hush_passes || [];
      if (!passes.some(p => p.id === event.id || p.id === session.id)) {
        tx.set(customer, { Mr_Hush_passes: [...passes, { id: session.id, startsAt, expiresAt, timeZone, unlockedRound: 0 }] }, { merge: true });
      }
    }
    tx.set(ref, { eventId: event.id, claim, leaseUntil: Date.now() + 120000 }, { merge: true });
    return true;
  });
  if (!deliver) return;
  let mailed = false;
  try {
    await send(email, questEmail("purchase", order));
    mailed = true;
  } finally {
    await db.runTransaction(async tx => {
      if ((await tx.get(ref)).data()?.claim === claim) {
        tx.update(ref, { leaseUntil: 0, mailedAt: mailed ? new Date().toISOString() : null });
      }
    });
  }
}
module.exports = { fulfill, orderFrom };

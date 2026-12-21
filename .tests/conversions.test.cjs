const test = require("node:test");
const assert = require("node:assert/strict");
const { purchaseRecord, claimPurchase } = require("../webhook/conversions.js");

test("only live positive payments count, using Stripe's discounted total", () => {
  const paid = { livemode: true, payment_status: "paid", currency: "usd", amount_total: 1250 };
  assert.equal(purchaseRecord(paid).conversion.value, 12.5);
  for (const change of [{ amount_total: 0 }, { payment_status: "unpaid" }, { livemode: false }]) {
    assert.deepEqual(purchaseRecord({ ...paid, ...change }), {});
  }
});

test("waiting for a receipt and refreshing cannot create a second purchase", async () => {
  let receipt;
  const db = {
    collection: () => ({ doc: id => id }),
    runTransaction: work => work({
      get: async () => ({ data: () => receipt }),
      update: (ref, fields) => Object.assign(receipt, fields),
    }),
  };
  assert.equal(await claimPurchase(db, "example"), null);
  receipt = { conversion: { eventID: "order", currency: "USD", value: 12.5 } };
  assert.deepEqual(await claimPurchase(db, "example"), receipt.conversion);
  assert.equal(await claimPurchase(db, "example"), false);
});

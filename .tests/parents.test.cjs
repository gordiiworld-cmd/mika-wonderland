const test = require("node:test");
const assert = require("node:assert/strict");
const { registerQuest } = require("../webhook/quest.js");
const { purchaseEmail, questEmail } = require("../webhook/email.js");

test("materials access before play, expiry, and file selection", async () => {
  const routes = {};
  const bind = (key, ...handlers) => { routes[key] = handlers.at(-1); };
  let data = {};
  const db = { collection: () => ({ doc: () => ({ get: async () => ({ data: () => data }) }) }) };
  const guide = { filename: "PARENT GUIDE.pdf", content: Buffer.from("guide") };
  const purchaseFiles = [guide];
  registerQuest({ post: bind, get: bind }, { db, purchaseFiles });
  const req = { user: { email: "buyer@example.com", email_verified: true }, body: { scope: "materials" } };
  const res = {
    sendStatus: n => n, json: body => body, set() { return this; },
    type() { return this; }, send: buffer => buffer,
  };
  const check = () => routes["/quest-access"](req, res);
  const time = days => new Date(Date.now() + days * 86400000).toISOString();
  assert.equal(await check(), 403);
  data = { Mr_Hush: { startsAt: time(-5), expiresAt: time(-2) } };
  assert.equal(await check(), 403);
  data.Mr_Hush_passes = [{ startsAt: time(1), expiresAt: time(4) }];
  assert.deepEqual((await check()).files, ["guide"]);
  req.body.file = "guide";
  assert.equal(await check(), guide.content);
  req.user.email_verified = false;
  assert.equal(await check(), 403);
  req.user.email_verified = true;
  req.body.file = "printable";
  assert.equal(await check(), 404);
  purchaseFiles.push({ filename: "PRINTABLE.pdf", content: Buffer.from("kit") });
  assert.equal(await check(), purchaseFiles[1].content);
  req.body = {};
  assert.match((await check()).redirect, /^\/waiting/);
});

test("only purchase email contains both destinations, without attachments", () => {
  const order = { email: "buyer@example.com", startsAt: "2027-01-01", expiresAt: "2027-01-04", link: "https://example.com" };
  const msg = purchaseEmail(order);
  assert.equal(msg.attachments, undefined);
  for (const body of [msg.html, msg.text]) {
    assert.ok(body.includes("https://newstoryevent.com/parents.html"));
    assert.ok(body.includes("https://newstoryevent.com/Mr_Hush/intro/index.html"));
  }
  for (const type of ["verify", "reset"]) assert.ok(!questEmail(type, order).html.includes("parents.html"));
});

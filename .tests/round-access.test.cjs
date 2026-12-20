const test = require("node:test");
const assert = require("node:assert/strict");
const { registerQuest, selectPass } = require("../webhook/quest.js");

const now = Date.parse("2027-01-02T00:00:00Z");
const pass = { startsAt: "2027-01-01T00:00:00Z", expiresAt: "2027-01-04T00:00:00Z" };

test("new and legacy passes work regardless of previous progress", () => {
  for (const grant of [pass, ...[0, 1, 2, 3].map(unlockedRound => ({ ...pass, unlockedRound }))]) {
    for (const data of [{ Mr_Hush: grant }, { Mr_Hush_passes: [grant] }]) {
      assert.equal(selectPass(data, now).pass, grant);
    }
  }
});

test("quest stays unavailable outside the paid window", () => {
  const data = { Mr_Hush_passes: [pass] };
  assert.equal(selectPass({}, now).redirect, "/expired.html");
  assert.match(selectPass(data, Date.parse(pass.startsAt) - 1).redirect, /^\/waiting\.html/);
  assert.equal(selectPass(data, Date.parse(pass.startsAt)).pass, pass);
  assert.equal(selectPass(data, Date.parse(pass.expiresAt)).redirect, "/expired.html");
});

test("access is read-only and a single verified pass covers all quest media", async () => {
  const routes = {};
  const bind = (path, ...handlers) => { routes[path] = handlers.at(-1); };
  const grant = { startsAt: new Date(Date.now() - 60000).toISOString(),
    expiresAt: new Date(Date.now() + 60000).toISOString(), unlockedRound: 0 };
  const ref = { get: async () => ({ data: () => ({ Mr_Hush_passes: [Object.freeze(grant)] }) }) };
  registerQuest({ get: bind, post: bind }, { db: { collection: () => ({ doc: () => ref }) } });
  const req = { headers: {}, user: { uid: "test", email: "test@example.com", email_verified: false } };
  const res = {
    sendStatus(status) { this.status = status; },
    cookie: (name, value) => { req.headers.cookie = name + "=" + value; },
    json: result => assert.ok(result.remaining > 0 && !result.redirect),
    clearCookie() {},
  };
  const media = path => {
    res.status = undefined;
    routes["/internal-media"]({ headers: req.headers, get: () => path }, res);
    return res.status;
  };
  const access = routes["/quest-access"];
  await access(req, res);
  assert.equal(res.status, 403);
  assert.equal(media("/Mr_Hush/round3/script.js"), 403);
  req.user.email_verified = true;
  await access(req, res);
  for (const folder of ["round3", "round1", "intro", "round2"]) {
    assert.equal(media("/Mr_Hush/" + folder + "/assets/poster.png"), 204);
  }
  assert.equal(media("/Mr_Hush/round4/script.js"), 403);
  // Old tabs can still send the previous advance payload. It must never write.
  await access({ ...req, body: { round: 2, advance: true } }, res);
  routes["/quest-logout"](req, res);
  assert.equal(media("/Mr_Hush/round3/script.js"), 403);
});

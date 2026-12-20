const test = require("node:test");
const assert = require("node:assert/strict");
const { parseDay, todayIn } = require("../webhook/dates.js");
const { orderFrom } = require("../webhook/orders.js");

test("written dates and unambiguous numeric formats agree", () => {
  for (const input of [
    "December 19 2026", "19 december 2026", "  Dec. 19th, 2026 ",
    "19-Dec-2026", "2026-12-19", "2026/12/19", "19/12/2026", "12/19/2026",
    "19.12.2026", "20261219", "19 грудня 2026", "19 декабря 2026 г.",
    "19 décembre 2026", "19 de diciembre de 2026", "19. Dezember 2026",
  ]) assert.equal(parseDay(input), "2026-12-19", input);
  assert.equal(parseDay("2027-1-2"), "2027-01-02");
  assert.equal(parseDay("04/04/2027"), "2027-04-04");
  assert.equal(parseDay("Feb 29, 2028"), "2028-02-29");
});

test("do not guess at ambiguous or impossible legacy dates", () => {
  for (const input of ["02/03/2027", "01.12.2027", "03-04-27", "2027-02-29",
    "31 April 2027", "29/02/2027", "Tomorrow", "2027-13-01", "0/0/2027", "", null]) {
    assert.equal(parseDay(input), null, String(input));
  }
});

test("checkout time controls the local date and midnight", () => {
  const instant = Date.parse("2026-12-20T04:00:00Z");
  assert.equal(todayIn("America/Los_Angeles", instant), "2026-12-19");
  assert.equal(todayIn("Europe/Berlin", instant), "2026-12-20");
  for (const value of ["December 19 2026", "19 december 2026"]) {
    const order = orderFrom({customer_details:{email:"test@example.com"}, custom_fields:[
      {key:"yourtimezone", dropdown:{value:"pacifictimeutc0800"}},
      {key:"queststartdateyyyymmdd", text:{value}},
    ]});
    assert.equal(order.startsAt, "2026-12-19T08:00:00.000Z");
    assert.equal(order.expiresAt, "2026-12-22T08:00:00.000Z");
  }
});

test("calendar dates, bare links and expired selections respect the checkout zone", () => {
  const paidAt = Date.parse("2026-12-20T04:00:00Z");
  const session = {customer_details:{email:"test@example.com"}, custom_fields:[
    {key:"yourtimezone", dropdown:{value:"pacifictimeutc0800"}},
  ]};
  assert.equal(orderFrom(session,paidAt).startsAt,"2026-12-19T08:00:00.000Z");
  session.client_reference_id = "nsdate_2027-03-14";
  assert.equal(orderFrom(session,paidAt).startsAt,"2027-03-14T08:00:00.000Z");
  assert.equal(orderFrom(session,paidAt).expiresAt,"2027-03-17T07:00:00.000Z");
  session.client_reference_id = "nsdate_2026-12-18";
  assert.equal(orderFrom(session,paidAt).startsAt,"2026-12-19T08:00:00.000Z");
  session.client_reference_id = "nsdate_2027-02-29";
  assert.throws(() => orderFrom(session,paidAt));
});

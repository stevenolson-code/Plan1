/* Tests for the planning engine (js/plan.js). Run with: node --test */
const test = require("node:test");
const assert = require("node:assert/strict");
const { RULES, buildPlan, amortPayment, escapeHTML } = require("./load");

// A baseline person; each test changes only what it cares about
const base = {
  name: "Test", age: 23, status: "fulltime", stability: "steady",
  takeHome: 3000, spending: 2500, cash: 0, invested: 0,
  ccBal: 0, ccRate: 0, slBal: 0, slRate: 0, otherBal: 0, otherRate: 0,
  match: "no", matchPct: 0, salary: 0, goals: [],
};
const person = over => ({ ...base, ...over });
const JAN = 0, JUL = 6, DEC = 11;

test("snapshot numbers", () => {
  const p = buildPlan(person({ cash: 5000, invested: 1000, ccBal: 500, slBal: 2000 }), JAN);
  assert.equal(p.surplus, 500);
  assert.equal(p.snapshot.savingsRate, 500 / 3000);
  assert.equal(p.snapshot.cushionMonths, 2);
  assert.equal(p.snapshot.netWorth, 5000 + 1000 - 500 - 2000);
});

test("emergency fund is 3 months when steady, 6 when a student or income varies", () => {
  assert.equal(buildPlan(person({}), JAN).efMonths, 3);
  assert.equal(buildPlan(person({ status: "student" }), JAN).efMonths, 6);
  assert.equal(buildPlan(person({ stability: "variable" }), JAN).efMonths, 6);
  assert.equal(buildPlan(person({}), JAN).efTarget, 7500);
});

test("the waterfall fills the starter fund before anything else", () => {
  const p = buildPlan(person({ ccBal: 3000, ccRate: 24 }), JAN);
  assert.equal(p.firstMonth.starter, 500); // all $500 goes to the starter fund
  assert.equal(p.firstMonth.hi, 0);
  assert.equal(p.done.starter, 2);         // $1,000 reached in month 2
});

test("the whole surplus is accounted for every month", () => {
  const p = buildPlan(person({ cash: 1500, ccBal: 800, ccRate: 22, match: "yes", matchPct: 4, salary: 50000 }), JUL);
  const sum = Object.values(p.firstMonth).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - p.surplus) < 0.01, `allocated ${sum}, surplus ${p.surplus}`);
});

test("401(k) contributions are pre-tax: take-home cost is less than the contribution", () => {
  const p = buildPlan(person({ cash: 1000, match: "yes", matchPct: 6, salary: 60000 }), JAN);
  assert.equal(p.matchMonthly, 300);                              // 6% of $60k / 12
  assert.equal(p.matchCost, Math.round(300 * (1 - RULES.taxRate401k)));
  assert.equal(p.firstMonth.match, p.matchCost);
});

test("Roth IRA never goes over the yearly limit in any calendar year", () => {
  // Big surplus, nothing else to do: the Roth should fill to exactly the limit
  const p = buildPlan(person({ takeHome: 9000, spending: 2000, cash: 50000 }), JAN);
  assert.equal(Math.round(p.firstMonth.roth), Math.round(RULES.rothLimit / 12));
});

test("Roth IRA limit resets on January 1, not 12 months after you start", () => {
  // Starting in December: one month left this year, so up to the full remaining limit can go in
  const dec = buildPlan(person({ takeHome: 12000, spending: 2000, cash: 50000 }), DEC);
  assert.equal(Math.round(dec.firstMonth.roth), RULES.rothLimit);
  // Starting in July: 6 months left, so the limit is spread over those 6 months
  const jul = buildPlan(person({ takeHome: 12000, spending: 2000, cash: 50000 }), JUL);
  assert.equal(Math.round(jul.firstMonth.roth), Math.round(RULES.rothLimit / 6));
});

test("high-interest debt gets paid off, and the date makes sense", () => {
  // $1,000 already saved, $1,000 card at 0%: $500/mo clears it in 2 months
  const p = buildPlan(person({ cash: 1000, ccBal: 1000, ccRate: 0 }), JAN);
  assert.equal(p.done.hi, 2);
});

test("cheap student loans get minimum payments only; expensive ones get extra", () => {
  const cheap = buildPlan(person({ slBal: 20000, slRate: 4 }), JAN).steps.find(s => s.id === "sl");
  const pricey = buildPlan(person({ slBal: 20000, slRate: 7 }), JAN).steps.find(s => s.id === "sl");
  assert.equal(cheap.status, "ongoing");
  assert.equal(pricey.status, "todo");
});

test("no surplus means no fake dates", () => {
  const p = buildPlan(person({ takeHome: 2000, spending: 2500 }), JAN);
  assert.equal(p.surplus, 0);
  assert.equal(p.done.starter, null);
});

test("loan payment formula matches a known value", () => {
  // $10,000 at 6% over 120 months is about $111.02/mo
  assert.equal(amortPayment(10000, 6, 120).toFixed(2), "111.02");
  assert.equal(amortPayment(1200, 0, 12), 100);
});

test("escapeHTML turns HTML characters into plain text", () => {
  assert.equal(escapeHTML(`<img src=x onerror="hi">`), "&lt;img src=x onerror=&quot;hi&quot;&gt;");
  assert.equal(escapeHTML("Maya O'Neil & co"), "Maya O&#39;Neil &amp; co");
});

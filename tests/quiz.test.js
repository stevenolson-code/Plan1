/* Tests for the personality quiz scoring (js/quiz.js). Run with: node --test */
const test = require("node:test");
const assert = require("node:assert/strict");
const { QUESTIONS, PERSONAS, scoreQuiz } = require("./load");

test("every answer points to a real personality tag", () => {
  for (const q of QUESTIONS) for (const a of q.a)
    for (const k in (a.tags || {})) assert.ok(PERSONAS[k], `unknown tag ${k}`);
});

test("most cautious answers give the lowest risk profile", () => {
  // risk 0 on Q1-3, horizon "within 3 years"
  const r = scoreQuiz([0, 3, 0, 0, 0, 1, 0], 22);
  assert.equal(r.tolerance, 0);
  assert.equal(r.capacity, 0);
  assert.equal(r.level, 0);
});

test("profile never goes above risk capacity (ability beats willingness)", () => {
  // Max willingness, but needs the money within 3 years
  const r = scoreQuiz([3, 0, 3, 1, 2, 2, 0], 22);
  assert.equal(r.tolerance, 3);
  assert.equal(r.capacity, 0);
  assert.equal(r.level, 0);
});

test("max willingness and long horizon gives the top profile", () => {
  const r = scoreQuiz([3, 0, 3, 1, 3, 3, 3], 22);
  assert.equal(r.level, 3);
});

test("older users get their capacity nudged down", () => {
  assert.equal(scoreQuiz([2, 2, 2, 1, 3, 3, 3], 30).capacity, 3);
  assert.equal(scoreQuiz([2, 2, 2, 1, 3, 3, 3], 50).capacity, 2);
});

test("clear winner picks that personality", () => {
  // Avoider-heavy answers
  const r = scoreQuiz([2, 2, 1, 3, 1, 0, 2], 22);
  assert.equal(r.persona, "avoider");
});

test("ties go to the habit that most needs coaching, not to Steady Builder", () => {
  // Q1 "do nothing" steady+1, Q2 "put in a little" fomo+1, Q3 middle (none),
  // Q4 "only when I have to" avoider+1, Q5 "in control" steady+2,
  // Q6 "hot stock" fomo+2 → steady 3, fomo 3, avoider 1
  const r = scoreQuiz([2, 1, 1, 2, 3, 2, 2], 22);
  assert.equal(r.tags.steady, 3);
  assert.equal(r.tags.fomo, 3);
  assert.equal(r.persona, "fomo");
});

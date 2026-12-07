/* Tests for the personality quiz scoring (js/quiz.js). Run with: npm test */
const test = require("node:test");
const assert = require("node:assert/strict");
const { QUESTIONS, PERSONAS, scoreQuiz } = require("./load");

// Answer indexes, in question order:
// [risk: crash, behavior: crypto, risk: ranges, behavior: checking, behavior: feeling, risk: SCF, horizon]
const RISK = [0, 2, 5], BEHAVIOR = [1, 3, 4], HORIZON = 6;

// A financially solid person, so capacity isn't adjusted unless a test wants it
const solid = { cash: 10000, spending: 2000, ccBal: 0, otherBal: 0, otherRate: 0, stability: "steady" };

test("the quiz is 7 questions: 3 risk, 3 behavior, 1 horizon", () => {
  assert.equal(QUESTIONS.length, 7);
  assert.equal(JSON.stringify(QUESTIONS.map((q, i) => i).filter(i => QUESTIONS[i].kind === "risk")), JSON.stringify(RISK));
  assert.equal(JSON.stringify(QUESTIONS.map((q, i) => i).filter(i => QUESTIONS[i].kind === "behavior")), JSON.stringify(BEHAVIOR));
  assert.equal(QUESTIONS[HORIZON].kind, "horizon");
});

test("each question measures only one thing", () => {
  for (const q of QUESTIONS) for (const a of q.a) {
    const measures = ["risk", "tags", "capacity"].filter(k => a[k] !== undefined);
    assert.equal(measures.length, 1, `"${a.t}" measures ${measures.join(" + ")}`);
  }
});

test("behavior questions are fair: one answer per personality, equal points", () => {
  for (const i of BEHAVIOR) {
    const owners = QUESTIONS[i].a.map(a => Object.keys(a.tags)[0]).sort();
    assert.equal(JSON.stringify(owners), JSON.stringify(Object.keys(PERSONAS).sort()), QUESTIONS[i].q);
    for (const a of QUESTIONS[i].a) assert.equal(Object.values(a.tags)[0], 2);
  }
});

test("FOMO answers no longer raise risk tolerance", () => {
  const calm = scoreQuiz([1, 1, 1, 2, 3, 1, 3], 22, solid);   // steady habits
  const fomo = scoreQuiz([1, 0, 1, 0, 2, 1, 3], 22, solid);   // same risk answers, FOMO habits
  assert.equal(calm.tolerance, fomo.tolerance);
  assert.equal(fomo.persona, "fomo");
});

test("most cautious answers give the lowest risk profile", () => {
  const r = scoreQuiz([0, 2, 0, 1, 0, 0, 0], 22, solid);
  assert.equal(r.tolerance, 0);
  assert.equal(r.level, 0);
});

test("profile never goes above risk capacity (ability beats willingness)", () => {
  const r = scoreQuiz([3, 1, 3, 2, 3, 3, 0], 22, solid);
  assert.equal(r.tolerance, 3);
  assert.equal(r.capacity, 0);
  assert.equal(r.level, 0);
});

test("max willingness and long horizon with a cushion gives the top profile", () => {
  assert.equal(scoreQuiz([3, 1, 3, 2, 3, 3, 3], 22, solid).level, 3);
});

test("capacity uses what the form already knows, one level down at most", () => {
  const answers = [3, 1, 3, 2, 3, 3, 3];
  const shaky = { cash: 200, spending: 2000, ccBal: 3000, otherBal: 0, otherRate: 0, stability: "variable" };
  const r = scoreQuiz(answers, 22, shaky);
  assert.equal(r.capacity, 2);
  assert.equal(r.capacityReasons.length, 3);
  assert.equal(scoreQuiz(answers, 22, solid).capacityReasons.length, 0);
});

test("older users get their capacity nudged down", () => {
  assert.equal(scoreQuiz([2, 1, 2, 2, 3, 2, 3], 30, solid).capacity, 3);
  assert.equal(scoreQuiz([2, 1, 2, 2, 3, 2, 3], 50, solid).capacity, 2);
});

test("clear winner picks that personality", () => {
  assert.equal(scoreQuiz([2, 3, 1, 3, 1, 1, 2], 22, solid).persona, "avoider");
  assert.equal(scoreQuiz([2, 2, 1, 1, 0, 1, 2], 22, solid).persona, "worrier");
});

test("a 3-way tie goes to how you said you feel about money", () => {
  // crypto: steady, checking: fomo, feeling: worrier (anxious) -> tie at 2 points each
  const r = scoreQuiz([2, 1, 2, 0, 0, 2, 3], 22, solid);
  assert.equal(r.persona, "worrier");
});

test("with random answers, every personality comes up a fair share of the time", () => {
  const counts = { steady: 0, fomo: 0, worrier: 0, avoider: 0 };
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++)
    counts[scoreQuiz([1, a, 1, b, c, 1, 3], 22, solid).persona]++;
  for (const k in counts) assert.ok(counts[k] / 64 > 0.2 && counts[k] / 64 < 0.3, `${k}: ${counts[k]}/64`);
});

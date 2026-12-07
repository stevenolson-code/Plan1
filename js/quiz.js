/* ==========================================================================
   quiz.js — the money personality & risk questionnaire (v2).

   7 questions, and each one measures exactly ONE thing:
     3 RISK TOLERANCE questions  (willingness: how much risk you'll accept)
     3 BEHAVIOR questions        (which money personality you lean toward)
     1 TIME HORIZON question     (risk CAPACITY: how much risk you can afford)

   Why v2? In v1 some answers counted toward two things at once. "Jump into
   a hot crypto coin" raised your risk tolerance score, but that's FOMO, not
   tolerance, so it pushed Thrill Seekers into portfolios that were too
   aggressive. Now behavior and risk are scored separately.

   Fairness rule for the behavior questions: every question has exactly one
   answer for each of the four personalities, and every answer is worth the
   same 2 points. No personality can win just because it had more chances.

   Sources for the risk questions: the "market drop" and "range of outcomes"
   formats are common in advisor questionnaires and risk-tolerance research
   (e.g., Grable & Lytton, 1999). The "which statement describes you" question
   follows the Federal Reserve's Survey of Consumer Finances risk question.
   ========================================================================== */

const QUESTIONS = [
  { // RISK 1
    kind: "risk",
    q: "The stock market drops 25% in one month. Your $5,000 is now $3,750. What do you do?",
    a: [
      { t: "Sell everything before it gets worse", risk: 0 },
      { t: "Sell some so I can sleep at night",     risk: 1 },
      { t: "Do nothing and wait it out",            risk: 2 },
      { t: "Buy more. Stocks are on sale",          risk: 3 },
    ],
  },
  { // BEHAVIOR 1
    kind: "behavior",
    q: "A friend made 40% on a crypto coin last month and won't stop talking about it. You…",
    a: [
      { t: "Jump in now before I miss out",                     tags: { fomo: 2 } },
      { t: "Look into it, and only buy if it fits my plan",     tags: { steady: 2 } },
      { t: "Pass. Losing money would feel awful",               tags: { worrier: 2 } },
      { t: "Tune out. Money talk isn't really my thing",        tags: { avoider: 2 } },
    ],
  },
  { // RISK 2
    kind: "risk",
    q: "Which would you rather own for the next year?",
    a: [
      { t: "A guaranteed 4% gain",               risk: 0 },
      { t: "Somewhere between −5% and +12%",     risk: 1 },
      { t: "Somewhere between −15% and +25%",    risk: 2 },
      { t: "Somewhere between −30% and +45%",    risk: 3 },
    ],
  },
  { // BEHAVIOR 2
    kind: "behavior",
    q: "How often do you check your bank or investing apps?",
    a: [
      { t: "Several times a day, especially when markets move", tags: { fomo: 2 } },
      { t: "Every day. I get uneasy if I don't",                 tags: { worrier: 2 } },
      { t: "About once a week, as a routine",                    tags: { steady: 2 } },
      { t: "Only when I have to",                                tags: { avoider: 2 } },
    ],
  },
  { // BEHAVIOR 3 (also breaks ties: it's the most direct self-description)
    kind: "behavior", tiebreak: true,
    q: "When you think about money, you mostly feel…",
    a: [
      { t: "Anxious. It never feels like enough",        tags: { worrier: 2 } },
      { t: "Overwhelmed, so I avoid thinking about it",  tags: { avoider: 2 } },
      { t: "Excited. I like the thrill of growing it",   tags: { fomo: 2 } },
      { t: "In control. I have a system",                tags: { steady: 2 } },
    ],
  },
  { // RISK 3 (Survey of Consumer Finances style)
    kind: "risk",
    q: "Which statement best describes the risk you're willing to take with money you invest?",
    a: [
      { t: "I'm not willing to take any risk",                       risk: 0 },
      { t: "Average risk, for average returns",                      risk: 1 },
      { t: "Above-average risk, for above-average returns",          risk: 2 },
      { t: "Substantial risk, for the chance of substantial returns", risk: 3 },
    ],
  },
  { // CAPACITY
    kind: "horizon",
    q: "When will you need most of the money you invest?",
    a: [
      { t: "Within 3 years",        capacity: 0 },
      { t: "In 3 to 10 years",      capacity: 1 },
      { t: "In 10+ years",          capacity: 2 },
      { t: "Not until retirement",  capacity: 3 },
    ],
  },
];

// ---- Personality profiles -------------------------------------------------
// Each maps to a real, documented behavioral finance bias.
const PERSONAS = {
  steady: {
    name: "The Steady Builder",
    icon: "layers",
    bias: "Watch out for: overconfidence",
    summary: "You have a system and you stick to it. That's the single most valuable trait in investing, because most returns are lost to emotional decisions, not bad picks.",
    blindSpot: "Because things are working, it's easy to set it and forget it for too long. Your plan needs a check-up when your life changes.",
    habits: [
      "Raise your savings rate by 1% every time you get a raise",
      "Do a 30-minute money check-in every 3 months",
      "Rebalance once a year, not when the news is loud",
    ],
  },
  fomo: {
    name: "The Thrill Seeker",
    icon: "bolt",
    bias: "Watch out for: herd behavior & FOMO",
    summary: "You're excited by markets, which is a real asset: you'll actually engage with your money. The risk is chasing whatever is hot right after it has already gone up.",
    blindSpot: "Buying after big run-ups and selling after drops is how most people end up earning less than the funds they own.",
    habits: [
      "Keep a \"fun money\" account capped at 5% of investments for single stocks or crypto",
      "Use a 72-hour rule before any trade a friend or feed recommends",
      "Automate the other 95% into boring index funds",
    ],
  },
  worrier: {
    name: "The Cautious Guardian",
    icon: "shield",
    bias: "Watch out for: loss aversion",
    summary: "You protect what you have, and you're great at saving. But losses feel about twice as painful as equal gains feel good, which can keep too much of your money in cash.",
    blindSpot: "Over decades, inflation quietly shrinks cash. Being \"too safe\" is its own kind of risk.",
    habits: [
      "Build your emergency fund first so investing money never feels like rent money",
      "Check your investments quarterly, not daily",
      "Re-watch the crash replay in Step 4 whenever markets drop",
    ],
  },
  avoider: {
    name: "The Avoider",
    icon: "eyeoff",
    bias: "Watch out for: the ostrich effect",
    summary: "Money stresses you out, so you'd rather not look. That's extremely common, and the fix isn't more willpower. It's a system that works without you.",
    blindSpot: "Not looking at debt doesn't stop interest from growing, and small leaks add up quietly.",
    habits: [
      "Automate savings to move on payday, before you can spend it",
      "Turn on autopay for every bill and loan minimum",
      "Schedule one 15-minute \"money date\" a month, with a coffee",
    ],
  },
};

// ---- Scoring ------------------------------------------------------------------
// d = the discovery-form answers (optional). Used to adjust risk CAPACITY with
// facts we already know, instead of asking more questions.
function scoreQuiz(answers, age, d) {
  let riskPts = 0, riskMax = 0, capacity = 2;
  const tags = { steady: 0, fomo: 0, worrier: 0, avoider: 0 };

  QUESTIONS.forEach((question, i) => {
    const pick = question.a[answers[i]];
    if (!pick) return;
    if (pick.risk !== undefined) { riskPts += pick.risk; riskMax += 3; }
    if (pick.capacity !== undefined) capacity = pick.capacity;
    for (const k in (pick.tags || {})) tags[k] += pick.tags[k];
  });

  // Tolerance: the 3 risk answers averaged onto a 0–3 scale
  const tolerance = Math.round((riskPts / (riskMax || 1)) * 3);

  // Capacity starts from the time horizon, then real-life limits pull it down:
  const capacityReasons = [];
  if (age >= 45) capacityReasons.push("you're closer to needing the money");
  if (d) {
    if (d.spending > 0 && d.cash < d.spending) capacityReasons.push("you have less than a month of spending saved");
    if (d.ccBal > 0 || (d.otherBal > 0 && d.otherRate >= RULES.highInterest)) capacityReasons.push("you're carrying high-interest debt");
    if (d.stability === "variable") capacityReasons.push("your income varies month to month");
  }
  // One level down at most: these are reasons to be careful, not to avoid investing
  if (capacityReasons.length && capacity > 0) capacity -= 1;

  // Final profile: average of willingness and ability, but never above ability.
  // This mirrors how advisors resolve a mismatch between the two.
  const level = Math.min(capacity, Math.ceil((tolerance + capacity) / 2));

  // Personality = the tendency with the most points. With 3 behavior questions
  // a tie means all three answers pointed different ways. Then we go with the
  // "how do you feel about money" answer, the most direct self-description.
  const top = Math.max(...Object.values(tags));
  const tied = Object.keys(tags).filter(k => tags[k] === top);
  const FEELING_Q = QUESTIONS.findIndex(q => q.tiebreak);
  const feelingPick = QUESTIONS[FEELING_Q].a[answers[FEELING_Q]];
  const feelingTag = feelingPick ? Object.keys(feelingPick.tags)[0] : null;
  const TIE_ORDER = ["avoider", "fomo", "worrier", "steady"]; // only if that answer is missing
  const persona = tied.includes(feelingTag) ? feelingTag : TIE_ORDER.find(k => tied.includes(k));

  return { tolerance, capacity, level, persona, tags, capacityReasons };
}

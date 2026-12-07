/* ==========================================================================
   quiz.js — the money personality & risk questionnaire.

   Each answer can add points in two separate ways:
     risk:  willingness to take investment risk (0 = none, 3 = a lot)
     tags:  behavioral tendencies (steady, fomo, worrier, avoider)
   The horizon question measures risk CAPACITY (ability), not tolerance.
   Real advisors look at both: how much risk you can afford, and how much
   you can stomach without making emotional decisions.
   ========================================================================== */

const QUESTIONS = [
  {
    q: "The stock market drops 25% in one month. Your $5,000 is now $3,750. What do you do?",
    a: [
      { t: "Sell everything before it gets worse", risk: 0, tags: { worrier: 2 } },
      { t: "Sell some so I can sleep at night",     risk: 1, tags: { worrier: 1 } },
      { t: "Do nothing and wait it out",            risk: 2, tags: { steady: 1 } },
      { t: "Buy more. Stocks are on sale",          risk: 3, tags: { steady: 2 } },
    ],
  },
  {
    q: "A friend made 40% on a crypto coin last month and won't stop talking about it. You…",
    a: [
      { t: "Jump in now before I miss out",                 risk: 3, tags: { fomo: 3 } },
      { t: "Put in a little, just to be part of it",        risk: 2, tags: { fomo: 1 } },
      { t: "Ask how it works, then probably pass",          risk: 1, tags: { steady: 1 } },
      { t: "Ignore it. Way too risky for me",               risk: 0, tags: { worrier: 1 } },
    ],
  },
  {
    q: "Which would you rather own for the next year?",
    a: [
      { t: "A guaranteed 4% gain",                                     risk: 0, tags: { worrier: 1 } },
      { t: "Somewhere between −5% and +12%",                           risk: 1, tags: {} },
      { t: "Somewhere between −15% and +25%",                          risk: 2, tags: {} },
      { t: "Somewhere between −30% and +45%",                          risk: 3, tags: { fomo: 1 } },
    ],
  },
  {
    q: "How often do you check your bank account?",
    a: [
      { t: "Every day, sometimes more",          tags: { worrier: 1 } },
      { t: "About once a week",                  tags: { steady: 2 } },
      { t: "Only when I have to",                tags: { avoider: 1 } },
      { t: "Honestly, I'd rather not know",      tags: { avoider: 3 } },
    ],
  },
  {
    q: "When thinking about money, you mostly feel…",
    a: [
      { t: "Anxious. It never feels like enough",            tags: { worrier: 2 } },
      { t: "Overwhelmed, so I avoid thinking about it",      tags: { avoider: 2 } },
      { t: "Excited. I like the thrill of growing it",       tags: { fomo: 2 } },
      { t: "In control. I have a system",                    tags: { steady: 2 } },
    ],
  },
  {
    q: "You get a surprise $1,000. Where does it go?",
    a: [
      { t: "Spent before I really think about it",           tags: { avoider: 2 } },
      { t: "Straight into savings, untouched",               tags: { worrier: 1 } },
      { t: "Into a hot stock or crypto",                     tags: { fomo: 2 } },
      { t: "Split it: some fun, most saved or invested",     tags: { steady: 2 } },
    ],
  },
  {
    q: "When will you need most of the money you invest?",
    capacityQuestion: true,
    a: [
      { t: "Within 3 years",                capacity: 0 },
      { t: "In 3 to 10 years",              capacity: 1 },
      { t: "In 10+ years",                  capacity: 2 },
      { t: "Not until retirement",          capacity: 3 },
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

// ---- Scoring ----------------------------------------------------------------
// answers = array of answer indexes, one per question
function scoreQuiz(answers, age) {
  let riskPts = 0, riskMax = 0, capacity = 2;
  const tags = { steady: 0, fomo: 0, worrier: 0, avoider: 0 };

  QUESTIONS.forEach((question, i) => {
    const pick = question.a[answers[i]];
    if (!pick) return;
    if (pick.risk !== undefined) { riskPts += pick.risk; riskMax += 3; }
    if (pick.capacity !== undefined) capacity = pick.capacity;
    for (const k in (pick.tags || {})) tags[k] += pick.tags[k];
  });

  // Tolerance: 0–3 scale from the risk questions
  const tolerance = Math.round((riskPts / (riskMax || 1)) * 3);

  // Capacity: the horizon answer, nudged down if you're older
  if (age >= 45 && capacity > 1) capacity -= 1;

  // Final profile: average of willingness and ability, but never above ability.
  // This mirrors how advisors resolve a mismatch between the two.
  const level = Math.min(capacity, Math.ceil((tolerance + capacity) / 2));

  // Personality = the tendency with the most points.
  // Ties: pick the habit that most needs coaching, so we never hide a real
  // blind spot behind "you're doing great". Steady Builder only wins outright.
  const TIE_ORDER = ["avoider", "fomo", "worrier", "steady"];
  const top = Math.max(...Object.values(tags));
  const persona = TIE_ORDER.find(k => tags[k] === top);

  return { tolerance, capacity, level, persona, tags };
}

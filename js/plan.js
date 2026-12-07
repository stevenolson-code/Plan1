/* ==========================================================================
   plan.js — turns the discovery answers into a prioritized plan.

   The core idea is a "waterfall": every month, the money left over after
   spending flows to the first unfinished priority, and any extra spills into
   the next one. We simulate this month by month to estimate when each step
   gets done.
   ========================================================================== */

// startMonth: 0 = January ... 11 = December. Defaults to the current month; tests pass a fixed one.
function buildPlan(d, startMonth = new Date().getMonth()) {
  const surplus = Math.max(0, d.takeHome - d.spending);
  const efMonths = (d.stability === "variable" || d.status === "student")
    ? RULES.efMonthsVariable : RULES.efMonthsSteady;
  const efTarget = Math.round(efMonths * d.spending / 100) * 100;

  // Debt at or above the threshold is treated as "high interest"
  const hiDebts = [];
  if (d.ccBal > 0) hiDebts.push({ label: "credit card", bal: d.ccBal, rate: d.ccRate });
  if (d.otherBal > 0 && d.otherRate >= RULES.highInterest)
    hiDebts.push({ label: "other high-rate debt", bal: d.otherBal, rate: d.otherRate });
  const hiTotal = hiDebts.reduce((s, x) => s + x.bal, 0);

  const hasMatch = d.match === "yes" && d.salary > 0 && d.matchPct > 0;
  // What you contribute to earn the full match (assumes a dollar-for-dollar match)
  const matchMonthly = hasMatch ? Math.round(d.salary * d.matchPct / 100 / 12) : 0;
  // 401(k) money comes out of your paycheck BEFORE income tax, so your
  // take-home only drops by the contribution minus the tax you no longer pay.
  const matchCost = Math.round(matchMonthly * (1 - RULES.taxRate401k));
  const slExtra = d.slBal > 0 && d.slRate >= RULES.studentExtra;

  // ---- Month-by-month simulation ---------------------------------------
  let cash = d.cash;
  let hi = hiDebts.map(x => ({ ...x }));
  let sl = d.slBal;
  const slMin = sl > 0 ? amortPayment(sl, d.slRate, 120) : 0; // assumed inside "spending"
  let rothYear = 0;
  const done = { starter: null, hi: null, ef: null, sl: null };
  const firstMonth = { starter: 0, match: 0, hi: 0, ef: 0, roth: 0, sl: 0, invest: 0 };
  const steady = { roth: 0, invest: 0 };      // typical monthly amounts once debts are gone

  if (cash >= RULES.starterEmergency) done.starter = 0;
  if (hiTotal === 0) done.hi = 0;
  if (cash >= efTarget) done.ef = 0;
  if (sl <= 0) done.sl = 0;

  const MAX = 600;
  for (let m = 1; m <= MAX && surplus > 0; m++) {
    let money = surplus;
    const log = { starter: 0, match: 0, hi: 0, ef: 0, roth: 0, sl: 0, invest: 0 };
    // Which calendar month is this? (0 = January.) The Roth IRA limit is per
    // calendar year, so the running total resets every January.
    const calMonth = (startMonth + m - 1) % 12;
    if (calMonth === 0) rothYear = 0;

    // interest accrues on debts
    hi.forEach(x => { x.bal *= 1 + x.rate / 100 / 12; });
    if (sl > 0) sl = Math.max(0, sl * (1 + d.slRate / 100 / 12) - slMin);

    // 1. starter emergency fund
    if (cash < RULES.starterEmergency) {
      const put = Math.min(money, RULES.starterEmergency - cash);
      cash += put; money -= put; log.starter = put;
    }
    // 2. capture the full employer match
    if (hasMatch) {
      const put = Math.min(money, matchCost);
      money -= put; log.match = put;
    }
    // 3. high-interest debt, highest rate first (the "avalanche" method)
    hi.sort((a, b) => b.rate - a.rate);
    for (const x of hi) {
      const pay = Math.min(money, x.bal);
      x.bal -= pay; money -= pay; log.hi += pay;
    }
    // 4. full emergency fund
    if (cash < efTarget) {
      const put = Math.min(money, efTarget - cash);
      cash += put; money -= put; log.ef = put;
    }
    // 5. Roth IRA up to the yearly limit
    if (rothYear < RULES.rothLimit) {
      // Spread what's left of this year's limit evenly over the months left in the year
      const monthsLeft = 12 - calMonth;
      const put = Math.min(money, (RULES.rothLimit - rothYear) / monthsLeft);
      rothYear += put; money -= put; log.roth = put;
    }
    // 6. extra payments on higher-rate student loans
    if (slExtra && sl > 0) {
      const pay = Math.min(money, sl);
      sl -= pay; money -= pay; log.sl = pay;
    }
    // 7. everything else: invest more / save for big goals
    log.invest = money;

    if (m === 1) Object.assign(firstMonth, log);
    // first full month after the safety steps are finished = the "steady state"
    if (done.hi !== null && done.ef !== null && done.starter !== null && steady.roth === 0) {
      steady.roth = log.roth; steady.invest = log.invest;
    }
    const hiLeft = hi.reduce((s, x) => s + x.bal, 0);
    if (done.starter === null && cash >= RULES.starterEmergency) done.starter = m;
    if (done.hi === null && hiLeft < 1) done.hi = m;
    if (done.ef === null && cash >= efTarget) done.ef = m;
    if (done.sl === null && sl < 1) done.sl = m;
    if (done.starter !== null && done.hi !== null && done.ef !== null && done.sl !== null && m > 12) break;
  }

  // ---- Build the list of steps shown to the user -------------------------
  const steps = [];

  steps.push({
    id: "starter", icon: "shield", title: `Starter emergency fund: ${fmt$(RULES.starterEmergency)}`,
    why: "A small cushion so a flat tire or surprise bill doesn't go on a credit card.",
    when: done.starter, monthly: firstMonth.starter,
    status: d.cash >= RULES.starterEmergency ? "done" : "todo",
  });

  if (d.match === "yes" || d.match === "unsure") {
    steps.push({
      id: "match", icon: "percent",
      title: hasMatch ? `Get your full 401(k) match: contribute ${fmt$(matchMonthly)}/mo` : "Find out if your employer matches 401(k) savings",
      why: hasMatch
        ? `Your employer adds another ${fmt$(matchMonthly)} each month. That's an instant 100% return, better than any investment. Because it comes out before taxes, it only lowers your take-home by about ${fmt$(matchCost)}.`
        : "Ask HR or check your benefits portal. A match is free money, so it comes before almost everything else.",
      ongoing: true, monthly: firstMonth.match,
      status: hasMatch ? "ongoing" : "todo",
    });
  }

  if (hiTotal > 0) {
    steps.push({
      id: "hi", icon: "card",
      title: `Pay off high-interest debt: ${fmt$(hiTotal)}`,
      why: `At ${Math.max(...hiDebts.map(x => x.rate))}% interest, every dollar you pay off "earns" that rate, guaranteed. The stock market can't promise that. Highest rate first.`,
      when: done.hi, monthly: firstMonth.hi, status: "todo",
    });
  }

  steps.push({
    id: "ef", icon: "bank",
    title: `Full emergency fund: ${fmt$(efTarget)} (${efMonths} months of spending)`,
    why: efMonths === 6
      ? "Your income can change month to month, so a bigger cushion protects you. Keep it in a high-yield savings account."
      : "Enough to cover a job loss or big surprise. Keep it in a high-yield savings account, not in stocks.",
    when: done.ef, monthly: firstMonth.ef,
    status: d.cash >= efTarget ? "done" : "todo",
  });

  steps.push({
    id: "roth", icon: "leaf",
    title: `Open and fund a Roth IRA: up to ${fmt$(RULES.rothLimit)}/yr`,
    why: "You pay tax now, while your income (and tax rate) is low, and it grows tax-free for life. For people early in their careers, it's one of the best accounts there is.",
    ongoing: true, monthly: firstMonth.roth || steady.roth, startsAfter: Math.max(done.ef ?? 0, done.hi ?? 0),
    status: "todo",
  });

  if (d.slBal > 0) {
    steps.push({
      id: "sl", icon: "cap",
      title: slExtra ? `Pay down student loans faster: ${fmt$(d.slBal)}` : `Student loans: keep paying the minimum`,
      why: slExtra
        ? `At ${d.slRate}%, extra payments are a solid guaranteed return. Put leftover money here after your Roth IRA.`
        : `At ${d.slRate}%, your loans are cheap enough that investing extra money will likely grow faster than paying them off early.`,
      when: slExtra ? done.sl : null, monthly: firstMonth.sl, status: slExtra ? "todo" : "ongoing",
    });
  }

  const goalBits = [];
  if (d.goals.includes("home")) goalBits.push("a home down payment fund (high-yield savings if you'll buy within 5 years)");
  if (d.goals.includes("travel")) goalBits.push("a separate travel / big purchase fund");
  goalBits.push("raising your 401(k) toward 15% of income");
  steps.push({
    id: "invest", icon: "trend", title: "Invest more and fund your bigger goals",
    why: "Anything left goes to " + goalBits.join(", ") + ".",
    ongoing: true, monthly: firstMonth.invest || steady.invest, status: "todo",
  });

  // ---- Snapshot metrics ---------------------------------------------------
  const totalDebt = d.ccBal + d.slBal + d.otherBal;
  const snapshot = {
    surplus,
    savingsRate: d.takeHome > 0 ? surplus / d.takeHome : 0,
    cushionMonths: d.spending > 0 ? d.cash / d.spending : 0,
    netWorth: d.cash + d.invested - totalDebt,
    totalDebt, hiTotal,
  };

  return { steps, snapshot, firstMonth, efTarget, efMonths, surplus, matchMonthly, matchCost, done };
}

// Standard loan payment formula: P * r / (1 - (1+r)^-n)
function amortPayment(principal, annualRatePct, months) {
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  return principal * r / (1 - Math.pow(1 + r, -months));
}

// ---- Small formatting helpers (used everywhere) ----------------------------
function fmt$(n) {
  return (n < 0 ? "−$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US");
}
function fmtK(n) {
  if (Math.abs(n) >= 1e6) return "$" + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M";
  if (Math.abs(n) >= 1e4) return "$" + Math.round(n / 1000) + "K";
  return fmt$(n);
}
// Turn text the user typed into safe text before putting it inside HTML.
// Without this, a "name" like <img src=x onerror=alert(1)> would run as code.
function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function monthsFromNow(m) {
  const dt = new Date();
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + m);
  return dt.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

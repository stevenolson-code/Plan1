/* ==========================================================================
   app.js — the "conductor". It moves between steps, reads the form,
   runs the quiz, and paints the results onto the page.
   ========================================================================== */

const state = {
  step: 0,
  data: null,       // discovery answers
  answers: [],      // quiz answer indexes
  qIndex: 0,        // current quiz question
  result: null,     // quiz score
  plan: null,       // output of buildPlan()
  crash: "gfc",
  whatIf: { cut: 0, raise: 0 }, // what-if sliders on the plan page ($/month)
};

const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

// ---- Navigation -------------------------------------------------------------
function goTo(n) {
  // Guard rails: you can't see a plan before giving the inputs it needs
  if (n >= 2 && !state.data) n = 1;
  if (n >= 3 && !state.result) n = 2;

  state.step = n;
  $$(".step").forEach(s => s.classList.toggle("active", s.id === "step-" + n));
  $$(".stepper button").forEach(b => {
    const k = +b.dataset.goto;
    b.classList.toggle("current", k === n);
    b.classList.toggle("done", k < n);
  });
  document.body.classList.toggle("on-welcome", n === 0);

  if (n === 1) showFormPage(0);
  if (n === 2) renderQuestion();
  if (n === 3) renderPlan();
  if (n === 4) { renderCompounding(state); renderCrash(state, state.crash); }
  if (n === 5) renderOnePager();
  saveProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", e => {
  const t = e.target.closest("[data-goto]");
  if (!t) return;
  e.preventDefault();
  if (+t.dataset.goto === 2) { state.qIndex = 0; }
  goTo(+t.dataset.goto);
});

// ---- Step 1: discovery form -----------------------------------------------
const form = $("#discovery");

function readForm() {
  const f = new FormData(form);
  const num = k => Math.max(0, parseFloat(String(f.get(k) || "").replace(/,/g, "")) || 0);
  return {
    name: (f.get("name") || "").trim(),
    age: Math.round(num("age")),
    status: f.get("status"),
    stability: f.get("stability"),
    takeHome: num("takeHome"),
    spending: num("spending"),
    cash: num("cash"),
    invested: num("invested"),
    ccBal: num("ccBal"), ccRate: num("ccRate"),
    slBal: num("slBal"), slRate: num("slRate"),
    otherBal: num("otherBal"), otherRate: num("otherRate"),
    match: f.get("match"),
    matchPct: num("matchPct"),
    salary: num("salary"),
    goals: f.getAll("goals"),
  };
}

function updateFormHints() {
  const d = readForm();
  $$(".match-only").forEach(el => el.classList.toggle("show", d.match === "yes"));
  const note = $("#surplus-note");
  if (!d.takeHome || !d.spending) { note.textContent = ""; note.className = "inline-note"; return; }
  const left = d.takeHome - d.spending;
  note.className = "inline-note " + (left > 0 ? "good" : "bad");
  note.textContent = left > 0
    ? `You have ${fmt$(left)} a month to put to work. That's a ${Math.round(left / d.takeHome * 100)}% savings rate.`
    : `You're spending ${left === 0 ? "everything" : fmt$(-left) + " more than"} you bring in. Your plan will start there.`;
}
form.addEventListener("input", updateFormHints);

// The form is split into 4 short pages, one topic each. Long forms are where
// people quit, so showing a little at a time (with a progress bar) keeps them going.
const formPages = $$(".form-page");
let formPage = 0;

function showFormPage(i) {
  formPage = i;
  formPages.forEach((pg, k) => { pg.hidden = k !== i; });
  $("#fp-n").textContent = i + 1;
  $("#fp-name").textContent = formPages[i].dataset.name;
  $("#fp-bar").style.width = ((i + 1) / formPages.length * 100) + "%";
  $("#fp-next").textContent = i === formPages.length - 1 ? "Next: money personality" : "Next";
  $("#form-error").textContent = "";
}

// Which page each required field lives on, so an error can jump back to it
const pageOf = name => formPages.findIndex(pg => pg.querySelector(`[name="${name}"]`));

function checkFields(d, upToPage) {
  const checks = [
    ["age", !d.age || d.age < 15 || d.age > 70, "Please enter your age (15 to 70)."],
    ["takeHome", !d.takeHome, "Please enter your monthly take-home pay."],
    ["spending", !d.spending, "Please enter roughly what you spend each month."],
  ];
  return checks.find(([name, bad]) => bad && pageOf(name) <= upToPage);
}

$("#fp-back").addEventListener("click", () => {
  if (formPage > 0) showFormPage(formPage - 1);
  else goTo(0);
});

form.addEventListener("submit", e => {
  e.preventDefault();
  const d = readForm();
  const err = $("#form-error");
  const problem = checkFields(d, formPage);
  if (problem) {
    const [field, , msg] = problem;
    showFormPage(pageOf(field));
    return showErr(msg, field);
  }
  if (formPage < formPages.length - 1) {   // not the last page yet: just move on
    showFormPage(formPage + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  err.textContent = "";
  state.data = d;
  state.whatIf = { cut: 0, raise: 0 };
  state.qIndex = 0;
  goTo(2);

  function showErr(msg, field) {
    err.textContent = msg;
    form.elements[field].focus();
  }
});

// ---- Step 2: quiz ------------------------------------------------------------
function renderQuestion() {
  const i = state.qIndex;
  const q = QUESTIONS[i];
  $("#quiz-count").textContent = `Question ${i + 1} of ${QUESTIONS.length}`;
  $("#quiz-bar").style.width = ((i) / QUESTIONS.length * 100) + "%";
  $("#quiz-q").textContent = q.q;
  $("#quiz-answers").innerHTML = q.a.map((a, k) =>
    `<button class="answer ${state.answers[i] === k ? "picked" : ""}" data-k="${k}">
       <span class="letter">${"ABCD"[k]}</span>${a.t}</button>`).join("");
}

$("#quiz-answers").addEventListener("click", e => {
  const b = e.target.closest(".answer");
  if (!b) return;
  state.answers[state.qIndex] = +b.dataset.k;
  $$(".answer").forEach(x => x.classList.toggle("picked", x === b));
  setTimeout(() => {
    if (state.qIndex < QUESTIONS.length - 1) {
      state.qIndex++;
      renderQuestion();
    } else {
      $("#quiz-bar").style.width = "100%";
      state.result = scoreQuiz(state.answers, state.data.age, state.data);
      goTo(3);
    }
  }, 220);
});

$("#quiz-back").addEventListener("click", () => {
  if (state.qIndex > 0) { state.qIndex--; renderQuestion(); }
  else goTo(1);
});

// ---- Step 3: the plan ---------------------------------------------------------
const LEVEL_WORDS = ["low", "moderate", "high", "very high"];

// ---- What-if: the user's numbers with the slider changes applied -------------
// We never change state.data itself, so moving the sliders back to $0 always
// returns to exactly what the user typed in.
function withWhatIf(d) {
  const w = state.whatIf;
  return { ...d, spending: Math.max(0, d.spending - w.cut), takeHome: d.takeHome + w.raise };
}

function renderPlan() {
  const d = state.data, r = state.result;
  const persona = PERSONAS[r.persona], port = PORTFOLIOS[r.level];

  $("#plan-title").textContent = d.name ? `${d.name}'s plan` : "Your plan";
  $("#share-panel").hidden = true;

  // Personality card
  $("#persona-card").innerHTML = `
    <div class="persona-top">
      <span class="persona-emoji">${icon(persona.icon)}</span>
      <div>
        <p class="eyebrow">Your money personality</p>
        <h3>${persona.name}</h3>
        <span class="tag">${persona.bias}</span>
      </div>
    </div>
    <p>${persona.summary}</p>
    <p class="muted"><strong>Blind spot:</strong> ${persona.blindSpot}</p>
    <div class="habits"><p class="eyebrow">3 habits built for you</p>
      <ul>${persona.habits.map(h => `<li>${h}</li>`).join("")}</ul></div>`;

  renderPlanNumbers();

  // Risk meter + allocation
  $("#risk-meter").innerHTML = `
    <div class="meter">${PORTFOLIOS.map((x, i) => `<div class="seg-m ${i === r.level ? "on" : ""} ${i < r.level ? "fill" : ""}">${x.name}</div>`).join("")}</div>
    <p><strong>Your profile: ${port.name}.</strong> ${port.blurb}</p>
    <p class="muted">Advisors weigh two things. Your <strong>willingness</strong> to take risk (from the quiz) is <strong>${LEVEL_WORDS[r.tolerance]}</strong>. Your <strong>ability</strong> to take risk (your time horizon and financial cushion) is <strong>${LEVEL_WORDS[r.capacity]}</strong>. Your profile blends the two, but never goes beyond what your situation can handle.</p>
    ${r.capacityReasons && r.capacityReasons.length ? `<p class="muted small">We lowered your ability one level because ${r.capacityReasons.join(", and ")}. Finishing the first steps of your plan raises it again.</p>` : ""}`;
  renderAllocation(port);
  $("#alloc-list").innerHTML = Object.keys(port.mix).filter(k => port.mix[k] > 0).map(k =>
    `<div class="alloc-row"><span class="dot" style="background:${ASSET_INFO[k].color}"></span>
      <span class="pct-v">${port.mix[k]}%</span>
      <span><strong>${ASSET_INFO[k].label}</strong><br><small>${ASSET_INFO[k].example}</small></span></div>`).join("") +
    `<p class="tip"><strong>Want it even simpler?</strong> A single target-date index fund for the year you'll retire holds a similar mix and adjusts it for you over time.</p>`;

  // Default the compounding slider to what they'd put in a Roth
  const rothStep = state.plan.steps.find(x => x.id === "roth");
  const guess = Math.min(1500, Math.max(50, Math.round((rothStep.monthly || 200) / 25) * 25));
  $("#cmp-amount").value = guess;
}

// Everything on the plan page that depends on the dollar amounts. The what-if
// sliders call only this, so the rest of the page doesn't flicker.
function renderPlanNumbers() {
  const d = withWhatIf(state.data);
  state.plan = buildPlan(d);
  const p = state.plan;

  // Snapshot tiles
  const s = p.snapshot;
  const rateGoal = d.status === "student" ? 0.1 : 0.15;
  const tiles = [
    { k: "Left over each month", v: fmt$(s.surplus), lvl: s.surplus > 0 ? "good" : "bad",
      hint: s.surplus > 0 ? "This is the fuel for your plan" : "Step zero: free up some room" },
    { k: "Savings rate", v: Math.round(s.savingsRate * 100) + "%", lvl: s.savingsRate >= rateGoal ? "good" : s.savingsRate >= 0.05 ? "ok" : "bad",
      hint: `Goal: ${rateGoal * 100}% or more` },
    { k: "Emergency cushion", v: s.cushionMonths.toFixed(1) + " mo", lvl: s.cushionMonths >= p.efMonths ? "good" : s.cushionMonths >= 1 ? "ok" : "bad",
      hint: `Goal: ${p.efMonths} months of spending` },
    { k: "Net worth", v: fmt$(s.netWorth), lvl: s.netWorth >= 0 ? "good" : "ok",
      hint: s.netWorth < 0 ? "Normal with student loans. It's a starting line, not a grade" : "What you own minus what you owe" },
  ];
  $("#snapshot").innerHTML = tiles.map(t =>
    `<div class="stat ${t.lvl}"><span class="k">${t.k}</span><span class="v">${t.v}</span><span class="s">${t.hint}</span></div>`).join("");

  // This month's money
  const fm = p.firstMonth;
  const parts = [
    ["Starter emergency fund", fm.starter], ["401(k) for the match (take-home cost)", fm.match],
    ["High-interest debt", fm.hi], ["Emergency fund", fm.ef], ["Roth IRA", fm.roth],
    ["Extra on student loans", fm.sl], ["Investing & goals", fm.invest],
  ].filter(x => x[1] >= 1);
  $("#this-month").innerHTML = p.surplus > 0 ? `
    <p class="eyebrow">This month, your ${fmt$(p.surplus)} goes to</p>
    <div class="flow">${parts.map(([l, v]) => `<div class="flow-item" style="flex:${v}"><span class="v">${fmt$(v)}</span><span class="l">${l}</span></div>`).join("")}</div>` : `
    <p class="eyebrow">Step zero</p>
    <h4>Create some breathing room first</h4>
    <p>Right now nothing is left over at the end of the month, so the first goal is finding even $100. Try the 50/30/20 check: about 50% of take-home for needs, 30% for wants, 20% for savings and debt. List your subscriptions, and look at your 3 biggest spending categories. Then come back and rerun your plan.</p>`;

  // Priority list
  $("#priorities").innerHTML = p.steps.map(st => {
    let badge;
    if (st.status === "done") badge = `<span class="badge done">${icon("check")} Already done</span>`;
    else if (st.ongoing && st.id === "roth" && st.startsAfter > 0) badge = `<span class="badge">Starts ~${monthsFromNow(st.startsAfter)}</span>`;
    else if (st.ongoing && st.monthly >= 1) badge = `<span class="badge go">${fmt$(st.monthly)}/mo</span>`;
    else if (st.ongoing || st.status === "ongoing") badge = `<span class="badge">Ongoing</span>`;
    else if (st.when === 0) badge = `<span class="badge done">${icon("check")} Done</span>`;
    else if (st.when) badge = `<span class="badge go">Done by ${monthsFromNow(st.when)}</span>`;
    else badge = `<span class="badge">Later</span>`;
    return `<li class="prio ${st.status === "done" ? "is-done" : ""}">
      <span class="prio-icon">${icon(st.icon)}</span>
      <div class="prio-body"><div class="prio-head"><h4>${st.title}</h4>${badge}</div><p>${st.why}</p></div></li>`;
  }).join("");

  renderNextMove(d, p);
  renderWhatIf();
}

// The headline at the top of the plan: the ONE thing to do next, plus progress
// bars for the money goals (the pattern goal-tracking apps use: a target, how
// far along you are, and a finish date).
function renderNextMove(d, p) {
  const next = p.steps.find(st => st.status === "todo");
  const when = st => st.when > 0 ? monthsFromNow(st.when) : null;
  let headline;
  if (p.surplus <= 0) headline = `Your next move: <span>free up some room</span> in your budget`;
  else if (next && next.id === "starter") headline = `Starter emergency fund done by <span>${when(next) || "soon"}</span>`;
  else if (next && next.id === "hi") headline = `High-interest debt paid off by <span>${when(next) || "soon"}</span>`;
  else if (next && next.id === "ef") headline = `Emergency fund full by <span>${when(next) || "soon"}</span>`;
  else headline = `Your safety net is set. Next: <span>invest ${fmt$(p.steps.find(s => s.id === "roth").monthly || p.surplus)}/mo</span>`;

  const bar = (_icon, label, have, goal, text) => {
    const pct = goal > 0 ? Math.min(100, Math.round(have / goal * 100)) : 100;
    return `<div class="goal"><div class="goal-top"><span>${label}</span><b>${text}</b></div>
      <div class="goal-bar"><i style="width:${pct}%"></i></div></div>`;
  };
  const starterHave = Math.min(d.cash, RULES.starterEmergency);
  const bars = [
    bar("", "Starter fund", starterHave, RULES.starterEmergency, `${fmt$(starterHave)} / ${fmt$(RULES.starterEmergency)}`),
    p.snapshot.hiTotal > 0 ? bar("", "High-interest debt", 0, p.snapshot.hiTotal, `${fmt$(p.snapshot.hiTotal)} left`) : "",
    bar("", "Emergency fund", Math.min(d.cash, p.efTarget), p.efTarget, `${fmt$(Math.min(d.cash, p.efTarget))} / ${fmt$(p.efTarget)}`),
  ].join("");

  $("#next-move").innerHTML = `
    <p class="eyebrow">${d.name ? escapeHTML(d.name) + "'s" : "Your"} next move</p>
    <h3 class="nm-big">${headline}</h3>
    <div class="goals">${bars}</div>`;
}

function renderWhatIf() {
  const w = state.whatIf, extra = w.cut + w.raise;
  $("#wi-cut").value = w.cut; $("#wi-cut-out").textContent = fmt$(w.cut);
  $("#wi-raise").value = w.raise; $("#wi-raise-out").textContent = fmt$(w.raise);
  $("#wi-reset").hidden = extra === 0;
  $("#plan-page").classList.toggle("whatif-on", extra > 0);
  if (extra === 0) {
    $("#wi-result").innerHTML = `<p class="muted">Try it: even $50 a month can pull your dates in.</p>`;
    return;
  }
  // Compare finish dates against the plan with no changes
  const before = buildPlan(state.data).done, after = state.plan.done;
  const names = { starter: "Starter emergency fund", hi: "High-interest debt paid off", ef: "Full emergency fund", sl: "Student loans paid off" };
  // Only steps with a finish date we're actively speeding up (cheap student loans just get minimums)
  const active = k => state.plan.steps.some(st => st.id === k && st.status === "todo");
  const rows = Object.keys(names).filter(k => active(k) && (after[k] > 0 || before[k] > 0)).map(k => {
    const b = before[k], a = after[k];
    const saved = b && a ? b - a : null;
    const change = b === null && a ? `Now reachable` : saved > 0 ? `${saved} month${saved === 1 ? "" : "s"} sooner` : "Same date";
    return `<li><span>${names[k]}</span><span class="wi-when">${b ? monthsFromNow(b) : "Not yet"} → <strong>${a ? monthsFromNow(a) : "Not yet"}</strong></span><span class="wi-change ${saved > 0 || (b === null && a) ? "good" : ""}">${change}</span></li>`;
  });
  const port = PORTFOLIOS[state.result.level];
  const age = Math.min(64, Math.max(18, state.data.age));
  const grown = growthPath(age, extra, port.expectedReturn).final;
  $("#wi-result").innerHTML =
    (rows.length ? `<ul class="wi-list">${rows.join("")}</ul>` : "") +
    `<p class="wi-big">${fmt$(extra)} more a month is ${fmt$(extra * 12)} a year. Invested from age ${age} to 65 in your ${port.name} portfolio, that could grow to about <strong>${fmtK(grown)}</strong> (before inflation).</p>`;
}

["cut", "raise"].forEach(k => $("#wi-" + k).addEventListener("input", e => {
  state.whatIf[k] = +e.target.value;
  renderPlanNumbers();
  saveProgress();
}));
$("#wi-reset").addEventListener("click", () => {
  state.whatIf = { cut: 0, raise: 0 };
  renderPlanNumbers();
  saveProgress();
});

// ---- Step 4: market controls ---------------------------------------------------
$("#cmp-amount").addEventListener("input", () => { renderCompounding(state); saveProgress(); });
$$(".seg-btn").forEach(b => b.addEventListener("click", () => {
  state.crash = b.dataset.crash;
  $$(".seg-btn").forEach(x => x.classList.toggle("active", x === b));
  renderCrash(state, state.crash);
  saveProgress();
}));

// ---- Step 5: one-page plan -----------------------------------------------------
function renderOnePager() {
  const d = state.data, r = state.result, p = state.plan || buildPlan(withWhatIf(d));
  const persona = PERSONAS[r.persona], port = PORTFOLIOS[r.level];
  const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const monthly = +$("#cmp-amount").value || 200;
  const early = growthPath(22, monthly, port.expectedReturn), late = growthPath(32, monthly, port.expectedReturn);
  const crash = simulateCrash("gfc", port.mix);
  const cost = crash.yours[crash.yours.length - 1] - crash.panic[crash.panic.length - 1];

  const stepRows = p.steps.map((st, i) => {
    let when = "Ongoing";
    if (st.status === "done" || st.when === 0) when = "Done";
    else if (st.id === "roth" && st.startsAfter > 0) when = "From " + monthsFromNow(st.startsAfter);
    else if (st.ongoing && st.monthly >= 1) when = fmt$(st.monthly) + "/mo";
    else if (st.when) when = "By " + monthsFromNow(st.when);
    else if (!st.ongoing && st.status !== "ongoing") when = "Later";
    return `<tr><td class="n">${i + 1}</td><td>${st.title}</td><td class="w">${when}</td></tr>`;
  }).join("");

  $("#onepager").innerHTML = `
    <header class="op-head">
      <div>
        <p class="op-brand">FirstPlan</p>
        <h2>${d.name ? escapeHTML(d.name) + "'s" : "My"} first financial plan</h2>
      </div>
      <p class="op-date">${today}<br>Age ${d.age}</p>
    </header>
    ${state.whatIf.cut || state.whatIf.raise ? `<p class="op-whatif">This plan includes my what-if: ${[
      state.whatIf.cut ? `spending ${fmt$(state.whatIf.cut)} less` : "",
      state.whatIf.raise ? `earning ${fmt$(state.whatIf.raise)} more` : "",
    ].filter(Boolean).join(" and ")} each month.</p>` : ""}

    <div class="op-stats">
      <div><span>Left over / month</span><strong>${fmt$(p.snapshot.surplus)}</strong></div>
      <div><span>Savings rate</span><strong>${Math.round(p.snapshot.savingsRate * 100)}%</strong></div>
      <div><span>Emergency cushion</span><strong>${p.snapshot.cushionMonths.toFixed(1)} mo</strong></div>
      <div><span>Net worth</span><strong>${fmt$(p.snapshot.netWorth)}</strong></div>
    </div>

    <section>
      <h3>My priority order</h3>
      <table class="op-table">${stepRows}</table>
    </section>

    <div class="op-cols">
      <section>
        <h3>My money personality</h3>
        <p><strong>${persona.name}</strong> · ${persona.bias.replace("Watch out for: ", "watch for ")}</p>
        <ul>${persona.habits.map(h => `<li>${h}</li>`).join("")}</ul>
      </section>
      <section>
        <h3>My starter portfolio · ${port.name}</h3>
        <ul class="op-alloc">${Object.keys(port.mix).filter(k => port.mix[k] > 0).map(k =>
          `<li><span class="dot" style="background:${ASSET_INFO[k].color}"></span><strong>${port.mix[k]}%</strong> ${ASSET_INFO[k].label}</li>`).join("")}</ul>
        <p class="op-small">Or one target-date index fund. Invest automatically, every month.</p>
      </section>
    </div>

    <section class="op-remember">
      <h3>Remember</h3>
      <p><strong>Start early.</strong> ${fmt$(monthly)}/mo from 22 grows to about ${fmtK(early.final)} by 65, versus ${fmtK(late.final)} starting at 32.</p>
      <p><strong>Stay invested.</strong> In 2008, panic-selling ${fmt$(10000)} in this mix at the bottom cost about ${fmt$(cost)} by 2013.</p>
      <p><strong>Check in</strong> every 3 months, and rerun this plan after any raise, new job or big life change.</p>
    </section>

    <p class="op-disclaimer">Educational tool, not financial advice. Based on simplified rules of thumb and approximate historical data. Projections are estimates, not guarantees.</p>`;
}

$("#print-btn").addEventListener("click", () => window.print());
$("#share-btn").addEventListener("click", openSharePanel);

// ---- Demo mode: fill in an example person in one click ------------------------
$("#demo-btn").addEventListener("click", () => {
  const sample = {
    name: "Maya", age: 23, status: "fulltime", stability: "steady",
    takeHome: 3400, spending: 2650, cash: 1200, invested: 500,
    ccBal: 2400, ccRate: 24, slBal: 28000, slRate: 5.5, otherBal: 0, otherRate: 8,
    match: "yes", matchPct: 4, salary: 55000,
  };
  for (const k in sample) if (form.elements[k]) form.elements[k].value = sample[k];
  $$('input[name="goals"]').forEach(c => { c.checked = ["emergency", "debt", "home", "invest"].includes(c.value); });
  updateFormHints();
  state.data = readForm();
  state.whatIf = { cut: 0, raise: 0 };
  state.answers = [2, 0, 3, 0, 2, 2, 3]; // calm in a crash, but FOMO habits: a Thrill Seeker
  state.qIndex = 0;
  state.result = scoreQuiz(state.answers, state.data.age, state.data);
  goTo(3);
});

// ---- Saving progress on this device (localStorage) -----------------------------
// localStorage is a small key-value store built into every browser. Data put
// there stays on this device only (it is never sent to a server) and survives
// a page refresh. We save after every step so a refresh doesn't wipe the plan.
const SAVE_KEY = "firstplan:v1"; // keeps the old name on purpose, so plans saved before the rename still load

function saveProgress() {
  if (!state.data) return; // nothing worth saving yet
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      step: state.step, data: state.data, answers: state.answers,
      qIndex: state.qIndex, result: state.result, crash: state.crash, whatIf: state.whatIf,
      cmpAmount: $("#cmp-amount").value, savedAt: Date.now(),
    }));
  } catch (e) { /* private browsing or storage full: the app still works, it just won't remember */ }
}

function loadProgress() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); }
  catch (e) { return null; }
}

function clearProgress() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

// Put saved answers back into the form fields so step 1 looks filled in
function fillForm(d) {
  for (const k in d) {
    const el = form.elements[k];
    if (!el || k === "goals") continue;
    el.value = d[k];
  }
  $$('input[name="goals"]').forEach(c => { c.checked = (d.goals || []).includes(c.value); });
}

function restore(saved) {
  state.data = saved.data;
  state.answers = saved.answers || [];
  state.qIndex = Math.min(saved.qIndex || 0, QUESTIONS.length - 1);
  state.result = saved.result || null;
  state.crash = saved.crash || "gfc";
  state.whatIf = saved.whatIf || { cut: 0, raise: 0 };
  $$(".seg-btn").forEach(x => x.classList.toggle("active", x.dataset.crash === state.crash));
  fillForm(state.data);
  updateFormHints();
}

// Start on the welcome screen, offering to pick up where they left off
updateFormHints();
fillIcons();
showReferralBanner();
setupWaitlist();
setupFeedback();
const saved = loadProgress();
if (saved && saved.data) {
  restore(saved);
  $("#resume-box").hidden = false;
  $("#resume-title").textContent = saved.data.name ? `Welcome back, ${saved.data.name}!` : "Welcome back!";
  $("#resume-btn").addEventListener("click", () => {
    if (state.result) renderPlan();              // sets up the plan + suggested slider amount
    if (saved.cmpAmount) $("#cmp-amount").value = saved.cmpAmount; // then put their own amount back
    goTo(Math.max(1, saved.step || 1));
  });
  $("#clear-btn").addEventListener("click", () => {
    clearProgress();
    Object.assign(state, { data: null, answers: [], qIndex: 0, result: null, plan: null, crash: "gfc", whatIf: { cut: 0, raise: 0 } });
    form.reset();
    updateFormHints();
    $("#resume-box").hidden = true;
  });
}
goTo(0);


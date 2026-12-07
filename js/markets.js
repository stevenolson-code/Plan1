/* ==========================================================================
   markets.js — the two market history lessons, drawn with Chart.js.
   ========================================================================== */

const CHART_COLORS = { early: "#0f766e", late: "#94a3b8", you: "#0f172a", stocks: "#64748b", panic: "#b91c1c" };
let compoundChart = null, crashChart = null, allocChart = null;

// ---- Lesson 1: compounding ------------------------------------------------
// Future value of monthly contributions, grown at a fixed monthly rate.
function growthPath(startAge, monthly, annualReturn, endAge = 65) {
  const r = annualReturn / 12;
  let bal = 0, contributed = 0;
  const byAge = {};
  for (let age = 18; age <= endAge; age++) {
    byAge[age] = age < startAge ? null : bal;
    if (age >= startAge && age < endAge) {
      for (let m = 0; m < 12; m++) { bal = bal * (1 + r) + monthly; contributed += monthly; }
    }
  }
  byAge[endAge] = bal;
  return { byAge, final: bal, contributed };
}

function renderCompounding(state) {
  const monthly = +document.getElementById("cmp-amount").value;
  document.getElementById("cmp-amount-out").textContent = fmt$(monthly);
  const port = PORTFOLIOS[state.result.level];
  const ret = port.expectedReturn;

  const early = growthPath(22, monthly, ret);
  const late = growthPath(32, monthly, ret);
  const age = state.data.age;
  const showYou = age && age !== 22 && age !== 32 && age < 60;
  const you = showYou ? growthPath(Math.max(18, age), monthly, ret) : null;

  const ages = [];
  for (let a = 18; a <= 65; a++) ages.push(a);
  const datasets = [
    line("Start at 22", ages.map(a => early.byAge[a]), CHART_COLORS.early),
    line("Start at 32", ages.map(a => late.byAge[a]), CHART_COLORS.late),
  ];
  if (showYou) datasets.push(line(`You, starting now at ${age}`, ages.map(a => you.byAge[a]), CHART_COLORS.you, [6, 4]));

  if (compoundChart) {
    compoundChart.data.datasets = datasets;
    compoundChart.update();
  } else {
    compoundChart = new Chart(document.getElementById("compound-chart"), {
      type: "line",
      data: { labels: ages, datasets },
      options: chartOptions({ xTitle: "Age", tooltipTitle: items => "Age " + items[0].label }),
    });
  }

  const gap = early.final - late.final;
  const extraIn = early.contributed - late.contributed;
  document.getElementById("compound-callouts").innerHTML = `
    <div class="callout"><span class="k">Start at 22</span><span class="v" style="color:${CHART_COLORS.early}">${fmtK(early.final)}</span><span class="s">you put in ${fmtK(early.contributed)}</span></div>
    <div class="callout"><span class="k">Start at 32</span><span class="v" style="color:${CHART_COLORS.late}">${fmtK(late.final)}</span><span class="s">you put in ${fmtK(late.contributed)}</span></div>
    <div class="callout wide"><span class="k">The 10-year head start</span><span class="v">${fmtK(gap)} more</span><span class="s">from only ${fmtK(extraIn)} more in contributions. That's compounding: your earnings start earning too.</span></div>`;
  document.getElementById("compound-fine").textContent =
    `Assumes a ${(ret * 100).toFixed(1)}% average yearly return for ${/^[aeiou]/i.test(port.name) ? "an" : "a"} ${port.name.toLowerCase()} portfolio, compounded monthly, before inflation and taxes. Real returns vary a lot from year to year.`;
}

// ---- Lesson 2: crash replay -----------------------------------------------
function simulateCrash(crashKey, mix, start = 10000) {
  const c = CRASHES[crashKey];
  const pts = c.points;
  const s = (mix.us + mix.intl) / 100, b = mix.bonds / 100, k = mix.cash / 100;

  // locate the bottom of the market
  let bottom = 0;
  pts.forEach((p, i) => { if (p[1] < pts[bottom][1]) bottom = i; });

  const yours = [start], stocks = [start], panic = [start];
  for (let i = 1; i < pts.length; i++) {
    const frac = pts[i][3] ?? 1;
    const stockR = pts[i][1] / pts[i - 1][1] - 1 + DIVIDEND_YIELD_MONTHLY * frac;
    const bondR = pts[i][2] / 100;
    const cashR = CASH_YIELD_MONTHLY * frac;
    const mixR = s * stockR + b * bondR + k * cashR;

    yours.push(yours[i - 1] * (1 + mixR));
    stocks.push(stocks[i - 1] * (1 + stockR));
    // the panic seller sells at the bottom and sits in cash for a while
    const inCash = i > bottom && i <= bottom + c.panicDelay;
    panic.push(panic[i - 1] * (1 + (inCash ? cashR : mixR)));
  }

  const minIdx = yours.indexOf(Math.min(...yours));
  const drop = 1 - yours[minIdx] / start;
  const recoverIdx = yours.findIndex((v, i) => i > minIdx && v >= start);

  return {
    labels: pts.map(p => p[0]), yours, stocks, panic, bottom,
    sellLabel: pts[bottom][0], buyLabel: pts[Math.min(bottom + c.panicDelay, pts.length - 1)][0],
    drop, recoverLabel: recoverIdx > 0 ? pts[recoverIdx][0] : null,
  };
}

function renderCrash(state, crashKey) {
  const port = PORTFOLIOS[state.result.level];
  const sim = simulateCrash(crashKey, port.mix);
  const datasets = [
    line(`Your ${port.name.toLowerCase()} mix, stayed invested`, sim.yours, CHART_COLORS.early),
    line("100% stocks, stayed invested", sim.stocks, CHART_COLORS.stocks, [4, 4]),
    line("Your mix, panic-sold at the bottom", sim.panic, CHART_COLORS.panic),
  ];
  datasets.forEach(ds => { ds.pointRadius = 0; ds.tension = 0.15; });
  datasets[2].pointRadius = sim.panic.map((_, i) => (i === sim.bottom ? 6 : 0));
  datasets[2].pointBackgroundColor = CHART_COLORS.panic;

  if (crashChart) crashChart.destroy();
  crashChart = new Chart(document.getElementById("crash-chart"), {
    type: "line",
    data: { labels: sim.labels, datasets },
    options: chartOptions({ xTitle: "", maxTicks: 7 }),
  });

  const end = a => a[a.length - 1];
  const cost = end(sim.yours) - end(sim.panic);
  document.getElementById("crash-callouts").innerHTML = `
    <div class="callout"><span class="k">Worst drop, your mix</span><span class="v" style="color:${CHART_COLORS.panic}">−${Math.round(sim.drop * 100)}%</span><span class="s">${sim.recoverLabel ? "fully back by " + sim.recoverLabel : "still recovering at the end"}</span></div>
    <div class="callout"><span class="k">Stayed invested</span><span class="v" style="color:${CHART_COLORS.early}">${fmt$(end(sim.yours))}</span><span class="s">by ${end(sim.labels)}</span></div>
    <div class="callout"><span class="k">Panic-sold</span><span class="v" style="color:${CHART_COLORS.panic}">${fmt$(end(sim.panic))}</span><span class="s">sold ${sim.sellLabel}, bought back ${sim.buyLabel}</span></div>
    <div class="callout wide"><span class="k">The cost of panic</span><span class="v">${fmt$(cost)}</span><span class="s">The best days often come right after the worst ones. Selling at the bottom locks in the loss and misses the rebound.</span></div>`;
}

// ---- Allocation donut (used on the plan step) ------------------------------
function renderAllocation(port) {
  const keys = Object.keys(port.mix).filter(k => port.mix[k] > 0);
  const data = {
    labels: keys.map(k => ASSET_INFO[k].label),
    datasets: [{ data: keys.map(k => port.mix[k]), backgroundColor: keys.map(k => ASSET_INFO[k].color), borderWidth: 2, borderColor: "#fff" }],
  };
  if (allocChart) allocChart.destroy();
  allocChart = new Chart(document.getElementById("alloc-chart"), {
    type: "doughnut", data,
    options: { cutout: "62%", plugins: { legend: { display: false }, tooltip: { callbacks: { label: i => ` ${i.label}: ${i.raw}%` } } } },
  });
}

// ---- Shared chart helpers -------------------------------------------------
function line(label, data, color, dash) {
  return { label, data, borderColor: color, backgroundColor: color, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4, borderDash: dash || [], spanGaps: false, tension: 0.2 };
}

function chartOptions({ xTitle, tooltipTitle, maxTicks = 10 }) {
  return {
    responsive: true, maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { position: "bottom", labels: { boxWidth: 12, boxHeight: 12, usePointStyle: true, font: { family: "Inter", size: 12 } } },
      tooltip: { callbacks: { label: i => ` ${i.dataset.label}: ${fmt$(i.raw)}`, ...(tooltipTitle ? { title: tooltipTitle } : {}) } },
    },
    scales: {
      x: { title: { display: !!xTitle, text: xTitle }, grid: { display: false }, ticks: { maxTicksLimit: maxTicks, autoSkip: true, maxRotation: 0, font: { family: "Inter" } } },
      y: { ticks: { callback: v => fmtK(v), font: { family: "Inter" } }, grid: { color: "#f1f5f9" } },
    },
  };
}

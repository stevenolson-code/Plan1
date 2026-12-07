# FirstPlan

A 5-minute "first financial plan" for college students and young professionals. It walks a user through the same process a financial advisor uses (discovery, risk and behavior assessment, a prioritized plan, and coaching) and ends with a one-page plan they can save as a PDF.

> Educational tool, not financial advice.

## What it does

1. **Discovery.** Income, spending, savings, debts, employer 401(k) match and goals.
2. **Money personality quiz.** Seven questions, each measuring exactly one thing: 3 on risk *tolerance* (willingness), 3 on behavior, and 1 on time horizon for risk *capacity* (ability). Capacity also drops one level if the discovery form shows less than a month of savings, high-interest debt or variable income. Behavior questions give every personality exactly one answer, so none is favored. The result is one of four personalities, each tied to a real behavioral finance bias:
   - The Steady Builder → overconfidence
   - The Thrill Seeker → herd behavior / FOMO
   - The Cautious Guardian → loss aversion
   - The Avoider → the ostrich effect
3. **The plan.** A "waterfall" priority order: starter emergency fund → full 401(k) match → high-interest debt → full emergency fund → Roth IRA → higher-rate student loans → invest more. It simulates the user's monthly surplus month by month to estimate when each step is done.
4. **Starter portfolio.** One of four model portfolios (Conservative to Aggressive), chosen by blending tolerance and capacity, never exceeding capacity.
5. **Markets.** Two lessons with real(ish) history:
   - Starting at 22 vs 32: compounding chart with an adjustable monthly amount.
   - Crash replay: $10,000 in your portfolio through the 2008 Financial Crisis and 2020 COVID crash, compared with someone who panic-sold at the bottom.
6. **One-page plan** formatted for printing / Save as PDF.
7. **What-if sliders.** "Spend less" and "earn more" sliders on the plan page update every date live and show how many months sooner each goal lands.
8. **Shareable personality card.** A 1080×1350 image drawn on a `<canvas>` (only the personality type, never the user's numbers), shared through the phone's share sheet or downloaded. Its link carries `?ref=share&p=<type>`, so friends see "A friend got The Thrill Seeker" and visits from shares can be counted.

## How it's built

Deliberately simple: no framework, no server, no database.

| File | What it's responsible for |
| --- | --- |
| `index.html` | The structure: every screen of the app, one `<section>` per step |
| `styles.css` | All the visual design, the phone layout, and the print layout for the PDF |
| `js/data.js` | The "facts": model portfolios, planning rules (e.g. 2026 Roth limit), historical market data |
| `js/quiz.js` | Quiz questions, the four personalities, and the scoring logic |
| `js/plan.js` | The planning engine: the month-by-month waterfall simulation |
| `js/markets.js` | The compounding math, the crash simulation, and the charts |
| `js/config.js` | The Supabase address and public key for the waitlist and feedback |
| `js/launch.js` | The waitlist, the feedback form, and remembering which link brought the visitor |
| `js/share.js` | The shareable personality card and the friend-referral banner |
| `js/app.js` | The conductor: moves between steps, reads the form, renders results, saves progress |
| `vendor/chart.umd.js` | [Chart.js](https://www.chartjs.org/), an open-source charting library |

**Why plain HTML/CSS/JavaScript?** It's the foundation every web framework is built on, so every line is readable without extra tooling, and the site loads instantly.

**Why no server?** All the math runs in the user's browser. Nothing they type is sent or stored anywhere, which is the right default for personal financial data.

**Why a print stylesheet instead of a PDF library?** The browser's "Save as PDF" already produces a crisp document. A few lines of CSS (`@media print`) hide everything except the one-pager.

## Key formulas

- **Compound growth with monthly contributions:** each month, `balance = balance × (1 + r/12) + contribution`.
- **Loan payment:** `P × r / (1 − (1 + r)^−n)`, the standard amortization formula.
- **401(k) take-home cost:** contributions come out before income tax, so take-home drops by about `contribution × (1 − 15%)` (12% federal bracket plus a rough state rate).
- **Roth IRA pacing:** the yearly limit resets every January 1, and whatever is left of it is spread over the months left in the year.
- **Portfolio return in a month:** `stocks% × stock return + bonds% × bond return + cash% × cash return` (rebalanced monthly).

## Running it locally

Open `index.html` in a browser, or run `python3 -m http.server` in this folder and visit `http://localhost:8000`.

## Tests

The plan and quiz math have automated tests in `tests/`, using Node's built-in test runner (nothing to install). With [Node.js](https://nodejs.org/) installed, run `npm test`.

**Why test this?** The planning engine gives people dates and dollar amounts. Tests check things like "the whole surplus is accounted for every month" and "the Roth IRA never goes over the yearly limit", so a later change can't quietly break the math.

## Saving progress

Answers are saved in the browser's `localStorage` on the user's own device, so a refresh doesn't lose the plan. Nothing is sent to a server. "Clear my saved data" on the welcome screen deletes it.

## Waitlist and feedback (Supabase)

The waitlist ("Want a nudge in 3 months?") and the feedback button send data to a free [Supabase](https://supabase.com) database, straight from the browser with `fetch()`. There's no server of our own.

- **What's sent:** an email (waitlist), or a 1–5 rating and comment (feedback), plus the personality type and how the visitor found the site (`?ref=instagram` etc.). Never income, debt, savings or names.
- **Why the key in `js/config.js` is public:** it's Supabase's *publishable* key. Row Level Security rules let it only **insert** rows: it can't read, edit or delete anything, so no visitor can see who else signed up.
- **Reading results:** in the Supabase dashboard, Table Editor → `waitlist` / `feedback`, or run `select * from launch_stats;` in the SQL editor.
- **Tracking channels:** share links as `https://stevenolson-code.github.io/Plan1/?ref=instagram` (or `reddit`, `tiktok`, `club`...) and every sign-up records which link brought it.

## Data notes

Market data is rounded month-end S&P 500 levels (plus about 2% a year in dividends) and approximate U.S. aggregate bond returns. It's accurate enough to show the shape of a crash and recovery, not for precise backtesting. Expected returns used for projections (4.5% to 7.5% depending on the portfolio) are deliberately cautious.

---
Built by Steven Olson. Live site: https://stevenolson-code.github.io/Plan1/

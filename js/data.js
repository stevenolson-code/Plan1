/* ==========================================================================
   data.js — the "facts" the app relies on.
   Keeping numbers in one file makes them easy to check and update.
   ========================================================================== */

// ---- Portfolio models ------------------------------------------------------
// Four classic risk profiles. Young investors usually sit in the top two,
// because they have decades before they need the money.
// expectedReturn = a cautious long-run average used only for projections.
const PORTFOLIOS = [
  {
    key: "conservative",
    name: "Conservative",
    blurb: "Smaller swings, slower growth. Fits money you need within a few years.",
    mix: { us: 25, intl: 10, bonds: 50, cash: 15 },
    expectedReturn: 0.045,
  },
  {
    key: "moderate",
    name: "Moderate",
    blurb: "A classic 60/40 balance between growth and stability.",
    mix: { us: 40, intl: 20, bonds: 40, cash: 0 },
    expectedReturn: 0.06,
  },
  {
    key: "growth",
    name: "Growth",
    blurb: "Mostly stocks, with some bonds to soften the drops.",
    mix: { us: 55, intl: 25, bonds: 20, cash: 0 },
    expectedReturn: 0.07,
  },
  {
    key: "aggressive",
    name: "Aggressive",
    blurb: "Nearly all stocks. The biggest swings and the most long-run growth.",
    mix: { us: 65, intl: 30, bonds: 5, cash: 0 },
    expectedReturn: 0.075,
  },
];

const ASSET_INFO = {
  us:    { label: "U.S. stocks",          example: "Total U.S. stock market index fund", color: "#0f2a44" },
  intl:  { label: "International stocks", example: "Total international stock index fund", color: "#3a7ca5" },
  bonds: { label: "Bonds",                example: "Total U.S. bond market index fund",    color: "#34c38f" },
  cash:  { label: "Cash",                 example: "High-yield savings or money market",   color: "#f2a541" },
};

// ---- Planning rules of thumb (2026) -----------------------------------------
const RULES = {
  starterEmergency: 1000,   // small buffer before anything else
  rothLimit: 7500,          // 2026 IRA contribution limit (under age 50)
  highInterest: 8,          // debt at or above this APR is "pay it off first"
  studentExtra: 6,          // student loans at or above this rate get extra payments
  efMonthsSteady: 3,        // full emergency fund, steady income
  efMonthsVariable: 6,      // full emergency fund, variable income or student
  taxRate401k: 0.15,        // rough tax saved per $1 put in a 401(k): 12% federal bracket + ~3% state
};

// ---- Historical market data (approximate) ------------------------------------
// spx  = S&P 500 price level at that date (dividends are added separately)
// bond = U.S. aggregate bond market total return for that period, in %
// frac = how much of a month the period covers (for the partial-month points)
// Sources: rounded month-end values from public S&P 500 and Bloomberg U.S.
// Aggregate Bond Index history. Good enough to show the shape of a crash,
// not for precise backtesting.
const CRASHES = {
  gfc: {
    title: "2008 Financial Crisis",
    panicDelay: 6, // months after the bottom that a panic seller buys back in
    points: [
      ["Oct '07",1549,0.25],["Nov '07",1481,0.9],["Dec '07",1468,0.3],
      ["Jan '08",1379,1.7],["Feb '08",1331,0.1],["Mar '08",1323,0.3],["Apr '08",1386,-0.2],
      ["May '08",1400,-0.7],["Jun '08",1280,-0.1],["Jul '08",1267,-0.1],["Aug '08",1283,1.0],
      ["Sep '08",1166,-1.3],["Oct '08",969,-2.4],["Nov '08",896,3.3],["Dec '08",903,3.7],
      ["Jan '09",826,-0.9],["Feb '09",735,-0.4],["Mar '09",798,1.4],["Apr '09",873,0.5],
      ["May '09",919,0.7],["Jun '09",919,0.6],["Jul '09",987,1.6],["Aug '09",1021,1.0],
      ["Sep '09",1057,1.1],["Oct '09",1036,0.5],["Nov '09",1096,1.3],["Dec '09",1115,-1.6],
      ["Jan '10",1074,1.5],["Feb '10",1104,0.4],["Mar '10",1169,-0.1],["Apr '10",1187,1.0],
      ["May '10",1089,0.8],["Jun '10",1031,1.6],["Jul '10",1102,1.0],["Aug '10",1049,1.3],
      ["Sep '10",1141,0.1],["Oct '10",1183,0.4],["Nov '10",1181,-0.6],["Dec '10",1258,-1.1],
      ["Jan '11",1286,0.1],["Feb '11",1327,0.2],["Mar '11",1326,0.1],["Apr '11",1364,1.3],
      ["May '11",1345,1.3],["Jun '11",1321,-0.3],["Jul '11",1292,1.6],["Aug '11",1219,1.5],
      ["Sep '11",1131,0.7],["Oct '11",1253,0.1],["Nov '11",1247,-0.1],["Dec '11",1258,1.1],
      ["Jan '12",1312,0.9],["Feb '12",1366,0.0],["Mar '12",1408,-0.6],["Apr '12",1398,1.1],
      ["May '12",1310,0.9],["Jun '12",1362,0.0],["Jul '12",1379,1.4],["Aug '12",1407,0.1],
      ["Sep '12",1441,0.1],["Oct '12",1412,0.2],["Nov '12",1416,0.2],["Dec '12",1426,-0.1],
      ["Jan '13",1498,-0.7],["Feb '13",1515,0.5],["Mar '13",1569,0.1],
    ],
  },
  covid: {
    title: "2020 COVID Crash",
    panicDelay: 6,
    points: [
      ["Dec '19",3231,-0.1],["Jan '20",3226,1.9],["Feb 19 '20",3386,0.9,0.6],
      ["Mar 23 '20",2237,-1.4,1.1],["Mar '20",2585,0.6,0.3],["Apr '20",2912,1.8],
      ["May '20",3044,0.5],["Jun '20",3100,0.6],["Jul '20",3271,1.5],["Aug '20",3500,-0.8],
      ["Sep '20",3363,-0.1],["Oct '20",3270,-0.4],["Nov '20",3622,1.0],["Dec '20",3756,0.1],
      ["Jan '21",3714,-0.7],["Feb '21",3811,-1.4],["Mar '21",3973,-1.2],["Apr '21",4181,0.8],
      ["May '21",4204,0.3],["Jun '21",4298,0.7],
    ],
  },
};

const DIVIDEND_YIELD_MONTHLY = 0.0017; // about 2% a year
const CASH_YIELD_MONTHLY = 0.0005;     // cash earned almost nothing in these years

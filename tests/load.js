/* Loads the app's math files (no web page needed) so tests can call them.
   The browser loads these as plain <script> tags that share one global scope,
   so we do the same thing here with Node's built-in "vm" module. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const files = ["data.js", "quiz.js", "plan.js"];
const code = files.map(f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8")).join("\n");

module.exports = vm.runInNewContext(
  code + "\n;({ RULES, QUESTIONS, PERSONAS, PORTFOLIOS, buildPlan, scoreQuiz, amortPayment, escapeHTML, fmt$ })"
);

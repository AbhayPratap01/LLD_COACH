import { readFileSync } from "node:fs";

import { DEVELOPMENT_CASES } from "./benchmark/development.js";
import { HELD_OUT_CASES } from "./benchmark/heldOut.js";
import { evaluateDesign, findSpec, parseDesign, PROBLEM_SPECS } from "./index.js";

/**
 * npm run evaluate -- PL-03                       a benchmark case
 * npm run evaluate -- parking-lot design.json     your own design
 * Add --json for the machine-readable report.
 */
const args = process.argv.slice(2).filter((item) => item !== "--json");
const asJson = process.argv.includes("--json");
const [first = "", file] = args;

const known = [...DEVELOPMENT_CASES, ...HELD_OUT_CASES].find(({ id }) => id === first);
const problemId = known?.problemId ?? first;
const spec = findSpec(problemId);

if (!spec || (!known && !file)) {
  console.error("Usage: npm run evaluate -- <case id> | <problem> <design.json> [--json]");
  console.error(`Problems: ${PROBLEM_SPECS.map((item) => item.problemId).join(", ")}`);
  process.exit(2);
}

const parsed = parseDesign(known ? known.design : JSON.parse(readFileSync(file!, "utf8")));

if (!parsed.ok) {
  console.error("The design is not valid:");
  for (const { path, message } of parsed.issues) console.error(`  ${path}: ${message}`);
  process.exit(1);
}

const report = evaluateDesign(spec, parsed.design);

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`${spec.title}${known ? `: ${known.title}` : ""}`);
  console.log(`Verdict: ${report.verdict}, score: ${report.score ?? "none"}, rules decided: ${Math.round(report.coverage * 100)}%\n`);
  for (const { category, score, weight } of report.categories) {
    console.log(`  ${category.padEnd(18)}${String(score ?? "-").padStart(4)}   weight ${weight}`);
  }
  for (const finding of report.findings) {
    const doubt = finding.certainty === "possible" ? ", possible" : "";
    console.log(`\n[${finding.severity}${doubt}] ${finding.ruleId} not met: ${finding.title}`);
    console.log(`  ${finding.message}`);
    for (const line of finding.evidence) console.log(`  - ${line}`);
    console.log(`  Try: ${finding.suggestion}`);
  }
  if (report.findings.length === 0) console.log("\nNo findings.");
  if (report.reading.unrecognised.length > 0) {
    console.log(`\nNot recognised: ${report.reading.unrecognised.join(", ")}`);
  }
}

import { evaluateDesign, findSpec, parseDesign, type EvaluationReport } from "../index.js";
import type { Certainty } from "../core/spec.js";
import type { BenchmarkCase } from "./builder.js";

export interface CaseResult {
  id: string;
  problemId: string;
  title: string;
  report: EvaluationReport;
  /** Raised, and a reviewer agrees. */
  truePositives: string[];
  /** Raised, and a reviewer does not agree. */
  falsePositives: string[];
  /** Not raised, although a reviewer would. */
  missed: string[];
  /** Rules that stayed silent as they should. */
  trueNegatives: number;
}

export interface Metrics {
  designs: number;
  decisions: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  /** Of the findings raised, how many are right. */
  precision: number | null;
  /** 95% Wilson interval for precision. */
  precisionInterval: [number, number] | null;
  /** Of the real problems, how many were found. */
  recall: number | null;
  /** Of the checks that should stay silent, how many raised a finding. */
  falsePositiveRate: number | null;
  /** Of the designs, how many received at least one wrong finding. */
  designsWithFalsePositive: number;
}

export function runCase(item: BenchmarkCase): CaseResult {
  const spec = findSpec(item.problemId);
  if (!spec) throw new Error(`${item.id}: no spec for ${item.problemId}`);

  const ruleIds = new Set(spec.rules.map(({ id }) => id));
  const unknown = item.expected.filter((id) => !ruleIds.has(id));
  if (unknown.length > 0) throw new Error(`${item.id}: unknown rules ${unknown.join(", ")}`);

  const parsed = parseDesign(item.design);
  if (!parsed.ok) throw new Error(`${item.id}: ${JSON.stringify(parsed.issues)}`);

  const report = evaluateDesign(spec, parsed.design);
  const raised = report.findings.map(({ ruleId }) => ruleId);
  const truePositives = raised.filter((id) => item.expected.includes(id));
  const falsePositives = raised.filter((id) => !item.expected.includes(id));
  const missed = item.expected.filter((id) => !raised.includes(id));

  return {
    id: item.id,
    problemId: item.problemId,
    title: item.title,
    report,
    truePositives,
    falsePositives,
    missed,
    trueNegatives: spec.rules.length - truePositives.length - falsePositives.length - missed.length
  };
}

export function measure(results: CaseResult[]): Metrics {
  const sum = (pick: (result: CaseResult) => number) => results.reduce((total, item) => total + pick(item), 0);
  const tp = sum((item) => item.truePositives.length);
  const fp = sum((item) => item.falsePositives.length);
  const fn = sum((item) => item.missed.length);
  const tn = sum((item) => item.trueNegatives);
  const ratio = (part: number, whole: number) => (whole === 0 ? null : part / whole);

  return {
    designs: results.length,
    decisions: tp + fp + fn + tn,
    tp,
    fp,
    fn,
    tn,
    precision: ratio(tp, tp + fp),
    precisionInterval: tp + fp === 0 ? null : wilson(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    falsePositiveRate: ratio(fp, fp + tn),
    designsWithFalsePositive: results.filter((item) => item.falsePositives.length > 0).length
  };
}

/** Precision of the findings with one level of certainty. */
export function precisionFor(results: CaseResult[], certainty: Certainty): { right: number; raised: number } {
  const raised = results.flatMap((item) =>
    item.report.findings
      .filter((finding) => finding.certainty === certainty)
      .map((finding) => item.truePositives.includes(finding.ruleId))
  );
  return { right: raised.filter(Boolean).length, raised: raised.length };
}

/** With small samples, a plain percentage hides how uncertain it is. */
function wilson(hits: number, total: number): [number, number] {
  const z = 1.96;
  const p = hits / total;
  const scale = 1 + (z * z) / total;
  const centre = (p + (z * z) / (2 * total)) / scale;
  const margin = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / scale;
  return [Math.max(0, centre - margin), Math.min(1, centre + margin)];
}

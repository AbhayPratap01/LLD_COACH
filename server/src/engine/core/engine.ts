import { designSchema, type Design } from "./design.js";
import { DesignGraph } from "./graph.js";
import {
  CATEGORIES,
  type Category,
  type Certainty,
  type Outcome,
  type ProblemSpec,
  type Severity
} from "./spec.js";

/** Change this when a rule changes, so that stored results can be told apart. */
export const RULE_SET_VERSION = "1.0.0";

export type Verdict = "strong" | "acceptable" | "needs-work" | "insufficient-evidence";

export interface Finding {
  ruleId: string;
  category: Category;
  severity: Severity;
  certainty: Certainty;
  title: string;
  message: string;
  evidence: string[];
  suggestion: string;
  /** Specification items that the finding is about. */
  covers: string[];
}

export interface CategoryResult {
  category: Category;
  weight: number;
  /** 0 to 100, or null when no rule could decide. */
  score: number | null;
}

export interface EvaluationReport {
  ruleSetVersion: string;
  problemId: string;
  verdict: Verdict;
  score: number | null;
  /** Share of applicable rules that reached a decision, from 0 to 1. */
  coverage: number;
  categories: CategoryResult[];
  findings: Finding[];
  checks: { ruleId: string; status: Outcome["status"]; evidence: string[] }[];
  /** How the engine read the design, so that a wrong reading can be spotted. */
  reading: {
    components: { name: string; concept: string | null; capabilities: string[] }[];
    unrecognised: string[];
  };
}

export type ParseResult =
  | { ok: true; design: Design }
  | { ok: false; issues: { path: string; message: string }[] };

const SEVERITY_POINTS: Record<Severity, number> = { critical: 5, major: 3, minor: 1 };
const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, major: 1, minor: 2 };
const MIN_COVERAGE = 0.6;
const CRITICAL_CAP = 59;

export function parseDesign(input: unknown): ParseResult {
  const result = designSchema.safeParse(input);
  if (result.success) return { ok: true, design: result.data };
  return {
    ok: false,
    issues: result.error.issues.map(({ path, message }) => ({ path: path.join(".") || "design", message }))
  };
}

/** Pure: the same design and rule set always give the same report. */
export function evaluateDesign(spec: ProblemSpec, design: Design): EvaluationReport {
  const graph = new DesignGraph(design, spec.concepts, spec.capabilities);
  const results = spec.rules.map((rule) => ({ rule, outcome: rule.check(graph) }));

  const findings = results
    .flatMap(({ rule, outcome }): Finding[] => {
      if (outcome.status !== "failed") return [];
      const { id, category, severity, title, suggestion, covers } = rule;
      const { certainty, message, evidence } = outcome;
      return [{ ruleId: id, category, severity, certainty, title, message, evidence, suggestion, covers }];
    })
    .sort(
      (a, b) =>
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.ruleId.localeCompare(b.ruleId)
    );

  const categories = CATEGORIES.map((category): CategoryResult => {
    let earned = 0;
    let possible = 0;
    for (const { rule, outcome } of results) {
      if (rule.category !== category) continue;
      if (outcome.status !== "passed" && outcome.status !== "failed") continue;
      possible += SEVERITY_POINTS[rule.severity];
      if (outcome.status === "passed") earned += SEVERITY_POINTS[rule.severity];
    }
    return {
      category,
      weight: spec.rubric[category],
      score: possible > 0 ? Math.round((earned / possible) * 100) : null
    };
  });

  const applicable = results.filter(({ outcome }) => outcome.status !== "not-applicable");
  const decided = applicable.filter(({ outcome }) => outcome.status !== "inconclusive");
  const coverage = applicable.length === 0 ? 0 : decided.length / applicable.length;
  const hasCritical = findings.some(({ severity }) => severity === "critical");
  const score = coverage < MIN_COVERAGE ? null : overallScore(categories, hasCritical);

  const components = graph.components.map((component) => ({
    name: component.name,
    concept: graph.conceptOf(component) ?? null,
    capabilities: graph.capabilitiesOf(component)
  }));

  return {
    ruleSetVersion: RULE_SET_VERSION,
    problemId: spec.problemId,
    verdict: verdictFor(score, findings),
    score,
    coverage: Math.round(coverage * 100) / 100,
    categories,
    findings,
    checks: results.map(({ rule, outcome }) => ({
      ruleId: rule.id,
      status: outcome.status,
      evidence: outcome.evidence
    })),
    reading: {
      components,
      unrecognised: components
        .filter(
          ({ concept, capabilities }, i) =>
            !concept && capabilities.length === 0 && graph.components[i]!.kind !== "enum"
        )
        .map(({ name }) => name)
    }
  };
}

function overallScore(categories: CategoryResult[], hasCritical: boolean): number {
  const decided = categories.filter(({ score }) => score !== null);
  const weight = decided.reduce((sum, item) => sum + item.weight, 0);
  const total = decided.reduce((sum, item) => sum + item.weight * item.score!, 0);
  const score = weight === 0 ? 0 : Math.round(total / weight);
  // A design that can sell a seat twice must not pass because its classes are tidy.
  return hasCritical ? Math.min(score, CRITICAL_CAP) : score;
}

function verdictFor(score: number | null, findings: Finding[]): Verdict {
  if (score === null) return "insufficient-evidence";
  // An average can hide one serious fault, so "strong" also needs a clean list.
  if (score >= 85 && findings.every(({ severity }) => severity === "minor")) return "strong";
  if (score >= 60) return "acceptable";
  return "needs-work";
}

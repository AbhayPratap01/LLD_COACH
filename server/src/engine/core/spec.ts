import type { DesignGraph } from "./graph.js";

/** What a problem expects, and how each expectation is checked. */

export const CATEGORIES = [
  "requirements",
  "domain-model",
  "responsibilities",
  "coupling",
  "abstraction",
  "concurrency",
  "failure-handling",
  "extensibility"
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Severity = "critical" | "major" | "minor";

/** How sure the engine is that a failed check is a real problem. */
export type Certainty = "definite" | "possible";

export type Outcome =
  | { status: "passed"; evidence: string[] }
  | { status: "failed"; message: string; evidence: string[]; certainty: Certainty }
  /** The rule needs something that it could not find in the design, so it does not judge. */
  | { status: "inconclusive"; evidence: string[] }
  /** The rule has no meaning for this design. */
  | { status: "not-applicable"; evidence: string[] };

export interface RuleInfo {
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  /** Specification items that this rule checks. */
  covers: string[];
  suggestion: string;
}

export interface Rule extends RuleInfo {
  check(graph: DesignGraph): Outcome;
}

/** A thing in the domain, and the names that people give it. */
export interface Concept {
  id: string;
  label: string;
  names: string[];
}

/** Something the system does, and the method names that show it. See matchesMethod. */
export interface Capability {
  id: string;
  label: string;
  methods: string[];
}

export interface SpecItem {
  id: string;
  text: string;
  /** Why no rule checks this item. Required when no rule covers it. */
  notChecked?: string;
}

export interface Decision extends SpecItem {
  verdict: "valid" | "invalid";
  why: string;
}

export interface ProblemSpec {
  problemId: string;
  title: string;
  prefix: string;
  functional: SpecItem[];
  nonFunctional: SpecItem[];
  invariants: SpecItem[];
  decisions: Decision[];
  concurrency: SpecItem[];
  failures: SpecItem[];
  extensibility: SpecItem[];
  /** Weights add up to 100. They differ by problem because the hard part differs. */
  rubric: Record<Category, number>;
  rubricReason: string;
  concepts: Concept[];
  capabilities: Capability[];
  rules: Rule[];
}

import { describe, expect, it } from "vitest";

import { seedProblems } from "../../config/seedProblems.js";
import { DEVELOPMENT_CASES } from "../../engine/benchmark/development.js";
import { runCase } from "../../engine/benchmark/metrics.js";
import { CATEGORIES } from "../../engine/core/spec.js";
import { evaluateDesign, findSpec, parseDesign, PROBLEM_SPECS } from "../../engine/index.js";
import { InMemoryProblemRepository } from "../../repositories/InMemoryRepositories.js";
import { VIOLATIONS } from "./violations.js";

describe.each(PROBLEM_SPECS.map((spec) => [spec.title, spec] as const))("%s specification", (_title, spec) => {
  const { functional, nonFunctional, invariants, decisions, concurrency, failures, extensibility } = spec;
  const items = [...functional, ...nonFunctional, ...invariants, ...decisions, ...concurrency, ...failures, ...extensibility];
  const covered = new Set(spec.rules.flatMap(({ covers }) => covers));

  it("contains every requirement that the learner sees", async () => {
    const repository = new InMemoryProblemRepository();
    await seedProblems(repository);
    const problem = (await repository.findAll()).find(({ slug }) => slug === spec.problemId)!;
    const texts = functional.map(({ text }) => text);
    for (const requirement of problem.requirements) expect(texts).toContain(requirement);
  });

  it("checks every item, or says why it cannot", () => {
    for (const item of items) {
      const isValidDecision = "verdict" in item && item.verdict === "valid";
      const status = covered.has(item.id) ? "checked" : item.notChecked ? "explained" : isValidDecision ? "valid" : "forgotten";
      expect(`${item.id}: ${status}`).not.toContain("forgotten");
      expect(covered.has(item.id) && item.notChecked, `${item.id} is checked and marked as not checked`).toBeFalsy();
    }
  });

  it("has unique IDs, no dangling references and weights that add up to 100", () => {
    const ids = [...items, ...spec.rules].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of covered) expect(items.map((item) => item.id)).toContain(id);
    expect(CATEGORIES.reduce((sum, name) => sum + spec.rubric[name], 0)).toBe(100);
  });

  it("has at least one rule in each weighted category", () => {
    const used = new Set(spec.rules.map(({ category }) => category));
    for (const category of CATEGORIES) expect(used).toContain(category);
  });

  it("has an invalid design that triggers each rule", () => {
    const triggered = new Set([
      ...DEVELOPMENT_CASES.filter(({ problemId }) => problemId === spec.problemId).flatMap(
        (item) => runCase(item).truePositives
      ),
      ...VIOLATIONS.map(({ rule }) => rule)
    ]);
    expect(spec.rules.map(({ id }) => id).filter((id) => !triggered.has(id))).toEqual([]);
  });
});

describe("one fault at a time", () => {
  it.each(VIOLATIONS.map((item) => [item.rule, item] as const))("%s is raised", (rule, { problemId, design }) => {
    const parsed = parseDesign(design);
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
    const report = evaluateDesign(findSpec(problemId)!, parsed.design);
    expect(report.findings.map(({ ruleId }) => ruleId)).toContain(rule);
  });
});

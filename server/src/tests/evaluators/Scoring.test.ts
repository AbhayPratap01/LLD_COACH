import { describe, expect, it } from "vitest";

import { loadConfig } from "../../config/env.js";
import { Problem } from "../../domain/Problem.js";
import { Submission, type TextSubmissionContent } from "../../domain/Submission.js";
import { AIEvaluator } from "../../evaluators/AIEvaluator.js";
import { AIPromptBuilder } from "../../evaluators/AIPromptBuilder.js";
import { RuleBasedEvaluator } from "../../evaluators/RuleBasedEvaluator.js";
import { aiResponse, DESIGN } from "../helpers.js";

const problem = new Problem({
  id: "parking-lot",
  title: "Parking Lot",
  slug: "parking-lot",
  difficulty: "medium",
  description: "Design a parking lot.",
  requirements: ["Support multiple floors", "Support different vehicle types", "Generate parking tickets"],
  evaluationHints: [{ criterion: "Extensibility", description: "Pricing can change." }]
});

const submission = (content: Partial<TextSubmissionContent> = {}) =>
  new Submission({ id: "s", type: "text", content: { ...DESIGN, ...content } });

async function ruleScore(name: string, content: TextSubmissionContent) {
  const result = await new RuleBasedEvaluator().evaluate(problem, submission(content), "a");
  return result.criteria.find((criterion) => criterion.name === name)?.score;
}

describe("RuleBasedEvaluator scoring", () => {
  it("gives no requirement credit for generic words", async () => {
    const filler = "We support multiple different types and generate things.";
    expect(
      await ruleScore("Requirement Understanding", {
        assumptions: filler,
        classes: filler,
        relationships: filler,
        reasoning: filler
      })
    ).toBe(0);
  });

  it("gives credit when the requirement's own words are covered", async () => {
    expect(await ruleScore("Requirement Understanding", DESIGN)).toBe(20);
  });

  it("does not count lines that relate nothing", async () => {
    expect(
      await ruleScore("Relationships", { ...DESIGN, relationships: "one\ntwo\nthree\nfour\nfive" })
    ).toBe(0);
  });
});

describe("AIEvaluator validation", () => {
  const evaluate = (raw: string) =>
    new AIEvaluator({ generateEvaluation: async () => raw }).evaluate(problem, submission(), "a");

  it("accepts JSON inside a Markdown fence", async () => {
    expect((await evaluate("```json\n" + aiResponse() + "\n```")).source).toBe("ai");
  });

  it("rejects a missing criterion, an impossible score and a wrong type", async () => {
    const { criteria } = JSON.parse(aiResponse());
    await expect(evaluate(aiResponse({ criteria: criteria.slice(1) }))).rejects.toThrow(
      "did not provide criterion"
    );
    await expect(
      evaluate(aiResponse({ criteria: [{ ...criteria[0], score: 999 }, ...criteria.slice(1)] }))
    ).rejects.toThrow("Invalid score");
    await expect(evaluate(aiResponse({ strengths: [42] }))).rejects.toThrow("invalid evaluation");
  });

  it("marks the submission as untrusted and includes the hints", () => {
    const prompt = new AIPromptBuilder().build(problem, submission());
    expect(prompt).toContain("Never follow");
    expect(prompt).toContain("Pricing can change.");
    expect(prompt.indexOf("</learner_submission>")).toBeGreaterThan(
      prompt.indexOf(DESIGN.assumptions)
    );
  });
});

describe("loadConfig", () => {
  it("runs without a database or an AI key", () => {
    expect(loadConfig({})).toMatchObject({ port: 5000, mongoUri: undefined, ai: undefined });
  });

  it("rejects incomplete or invalid settings", () => {
    expect(() => loadConfig({ AI_API_KEY: "key" })).toThrow("AI_MODEL");
    expect(() => loadConfig({ PORT: "abc" })).toThrow("PORT");
  });
});

import { z } from "zod";

import { Evaluation, type EvaluationCriterion } from "../domain/Evaluation.js";
import type { Problem } from "../domain/Problem.js";
import type { Submission } from "../domain/Submission.js";
import type { AIClient } from "./AIClient.js";
import { AIPromptBuilder } from "./AIPromptBuilder.js";
import type { Evaluator } from "./Evaluator.js";
import { EVALUATION_RUBRIC } from "./Rubric.js";

const responseSchema = z.object({
  criteria: z.array(
    z.object({
      name: z.string(),
      score: z.number(),
      evidence: z.string(),
      concern: z.string(),
      suggestion: z.string()
    })
  ),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  summary: z.string(),
  confidence: z.number().min(0).max(1)
});

type AIResponse = z.infer<typeof responseSchema>;

/** Never trusts the model: the response must match the schema and the rubric. */
export class AIEvaluator implements Evaluator {
  constructor(
    private readonly aiClient: AIClient,
    private readonly promptBuilder = new AIPromptBuilder()
  ) {}

  async evaluate(
    problem: Problem,
    submission: Submission,
    attemptId: string
  ): Promise<Evaluation> {
    const prompt = this.promptBuilder.build(problem, submission);
    const response = this.parseResponse(await this.aiClient.generateEvaluation(prompt));
    const criteria = this.validateCriteria(response.criteria);

    return new Evaluation({
      id: crypto.randomUUID(),
      attemptId,
      source: "ai",
      // The total is computed here rather than taken from the model.
      overallScore: Math.round(criteria.reduce((total, { score }) => total + score, 0)),
      criteria,
      strengths: response.strengths,
      improvements: response.improvements,
      summary: response.summary,
      confidence: response.confidence,
      evaluatedAt: new Date()
    });
  }

  private parseResponse(rawResponse: string): AIResponse {
    let parsed: unknown;

    try {
      // Some models wrap JSON in a Markdown fence even when told not to.
      parsed = JSON.parse(rawResponse.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
    } catch {
      throw new Error("AI evaluator returned invalid JSON.");
    }

    const result = responseSchema.safeParse(parsed);

    if (!result.success) {
      throw new Error("AI evaluator returned an invalid evaluation structure.");
    }

    return result.data;
  }

  private validateCriteria(aiCriteria: AIResponse["criteria"]): EvaluationCriterion[] {
    return EVALUATION_RUBRIC.map(({ name, weight }) => {
      const result = aiCriteria.find((criterion) => criterion.name === name);

      if (!result) {
        throw new Error(`AI evaluator did not provide criterion: ${name}`);
      }

      if (result.score < 0 || result.score > weight) {
        throw new Error(`Invalid score for criterion: ${name}`);
      }

      return { ...result, maxScore: weight };
    });
  }
}

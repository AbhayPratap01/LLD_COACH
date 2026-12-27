import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { seedProblems } from "../config/seedProblems.js";
import { Attempt } from "../domain/Attempt.js";
import { Evaluation } from "../domain/Evaluation.js";
import { Submission } from "../domain/Submission.js";
import {
  InMemoryAttemptRepository,
  InMemoryEvaluationRepository,
  InMemoryProblemRepository
} from "../repositories/InMemoryRepositories.js";
import { MongoAttemptRepository } from "../repositories/MongoAttemptRepository.js";
import { MongoEvaluationRepository } from "../repositories/MongoEvaluationRepository.js";
import { MongoProblemRepository } from "../repositories/MongoProblemRepository.js";
import { DESIGN } from "./helpers.js";

// The MongoDB half runs in CI, or locally when TEST_MONGODB_URI is set.
const mongoUri = process.env.TEST_MONGODB_URI;

const stores = [
  {
    name: "in memory",
    skip: false,
    problems: new InMemoryProblemRepository(),
    attempts: new InMemoryAttemptRepository(),
    evaluations: new InMemoryEvaluationRepository()
  },
  {
    name: "MongoDB",
    skip: !mongoUri,
    problems: new MongoProblemRepository(),
    attempts: new MongoAttemptRepository(),
    evaluations: new MongoEvaluationRepository()
  }
];

beforeAll(async () => {
  if (mongoUri) await mongoose.connect(mongoUri);
});

afterAll(async () => {
  if (mongoUri) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

for (const { name, skip, problems, attempts, evaluations } of stores) {
  describe.skipIf(skip)(`Repositories (${name})`, () => {
    const newAttempt = (learnerId: string) =>
      new Attempt({ id: new Types.ObjectId().toString(), learnerId, problemId: "parking-lot" });

    it("seeds problems without duplicates and returns null for a bad ID", async () => {
      const count = await seedProblems(problems);
      await seedProblems(problems);

      expect(await problems.findAll()).toHaveLength(count);
      expect(await problems.findById("not-an-id")).toBeNull();
      expect(await attempts.findById("not-an-id")).toBeNull();
    });

    it("stores an attempt and lets it be claimed only once", async () => {
      const attempt = newAttempt("learner-a");
      attempt.attachSubmission(new Submission({ id: "s", type: "text", content: DESIGN }));
      attempt.submit();
      await attempts.save(attempt);

      const claims = await Promise.all([
        attempts.claimForEvaluation(attempt.id),
        attempts.claimForEvaluation(attempt.id)
      ]);
      const stored = await attempts.findById(attempt.id);

      expect(claims.sort()).toEqual([false, true]);
      expect(stored?.status).toBe("evaluating");
      expect(stored?.submission?.content).toEqual(DESIGN);
      expect(await attempts.findByLearnerId("learner-a")).toHaveLength(1);
    });

    it("stores an evaluation with its source", async () => {
      const attemptId = new Types.ObjectId().toString();
      await evaluations.save(
        new Evaluation({
          id: "e",
          attemptId,
          source: "ai",
          overallScore: 80,
          criteria: [
            { name: "Extensibility", score: 12, maxScore: 15, evidence: "E", concern: "", suggestion: "" }
          ],
          strengths: [],
          improvements: [],
          summary: "Good.",
          confidence: 0.8,
          evaluatedAt: new Date()
        })
      );

      const [found] = await evaluations.findByAttemptIds([attemptId, "other"]);
      expect(found).toMatchObject({ attemptId, source: "ai", overallScore: 80 });
      expect(found?.criteria[0]?.concern).toBe("");
    });
  });
}

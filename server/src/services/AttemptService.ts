import { Types } from "mongoose";
import { Attempt } from "../domain/Attempt.js";
import type { Evaluation } from "../domain/Evaluation.js";
import { Submission, type TextSubmissionContent } from "../domain/Submission.js";
import { ConflictError, NotFoundError } from "../errors.js";
import type { Evaluator } from "../evaluators/Evaluator.js";
import type { AttemptRepository } from "../repositories/AttemptRepository.js";
import type { EvaluationRepository } from "../repositories/EvaluationRepository.js";
import type { ProblemRepository } from "../repositories/ProblemRepository.js";

export interface AttemptWithEvaluation {
  attempt: Attempt;
  evaluation: Evaluation | null;
}

export class AttemptService {
  constructor(
    private readonly attemptRepository: AttemptRepository,
    private readonly problemRepository: ProblemRepository,
    private readonly evaluationRepository: EvaluationRepository,
    private readonly evaluator: Evaluator
  ) {}

  async createAttempt(learnerId: string, problemId: string): Promise<Attempt> {
    if (!(await this.problemRepository.findById(problemId))) {
      throw new NotFoundError("Problem not found.");
    }

    return this.attemptRepository.save(
      new Attempt({ id: new Types.ObjectId().toString(), learnerId, problemId })
    );
  }

  /** Another learner's attempt is reported as missing, so IDs reveal nothing. */
  async getAttempt(id: string, learnerId: string): Promise<Attempt> {
    const attempt = await this.attemptRepository.findById(id);

    if (!attempt || attempt.learnerId !== learnerId) {
      throw new NotFoundError("Attempt not found.");
    }

    return attempt;
  }

  async getHistory(learnerId: string): Promise<AttemptWithEvaluation[]> {
    const attempts = await this.attemptRepository.findByLearnerId(learnerId);
    const evaluations = await this.evaluationRepository.findByAttemptIds(
      attempts.map((attempt) => attempt.id)
    );
    const byAttempt = new Map(evaluations.map((item) => [item.attemptId, item]));

    return attempts.map((attempt) => ({
      attempt,
      evaluation: byAttempt.get(attempt.id) ?? null
    }));
  }

  async saveSubmission(
    id: string,
    learnerId: string,
    content: TextSubmissionContent
  ): Promise<Attempt> {
    const attempt = await this.getAttempt(id, learnerId);

    attempt.attachSubmission(
      new Submission({ id: new Types.ObjectId().toString(), type: "text", content })
    );

    return this.attemptRepository.save(attempt);
  }

  async submitAttempt(id: string, learnerId: string): Promise<Attempt> {
    const attempt = await this.getAttempt(id, learnerId);
    attempt.submit();
    return this.attemptRepository.save(attempt);
  }

  async evaluateAttempt(id: string, learnerId: string): Promise<Evaluation> {
    const attempt = await this.getAttempt(id, learnerId);
    attempt.startEvaluation();

    // Two requests can both pass the check above; only one can claim the attempt.
    if (!(await this.attemptRepository.claimForEvaluation(id))) {
      throw new ConflictError("Attempt is already being evaluated.");
    }

    try {
      const problem = await this.problemRepository.findById(attempt.problemId);

      if (!problem || !attempt.submission) {
        throw new NotFoundError("The attempt's problem or submission is missing.");
      }

      const evaluation = await this.evaluationRepository.save(
        await this.evaluator.evaluate(problem, attempt.submission, attempt.id)
      );

      attempt.completeEvaluation(evaluation);
      await this.attemptRepository.save(attempt);

      return evaluation;
    } catch (error) {
      if (attempt.status === "evaluating") {
        attempt.failEvaluation();
        await this.attemptRepository.save(attempt);
      }

      throw error;
    }
  }

  async getEvaluation(id: string, learnerId: string): Promise<Evaluation> {
    await this.getAttempt(id, learnerId);
    const evaluation = await this.evaluationRepository.findByAttemptId(id);

    if (!evaluation) {
      throw new NotFoundError("Evaluation not found.");
    }

    return evaluation;
  }
}

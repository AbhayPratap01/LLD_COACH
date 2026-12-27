import type { Evaluation } from "../domain/Evaluation.js";
import { Attempt } from "../domain/Attempt.js";
import type { Problem } from "../domain/Problem.js";
import type { AttemptRepository } from "./AttemptRepository.js";
import type { EvaluationRepository } from "./EvaluationRepository.js";
import type { ProblemRepository } from "./ProblemRepository.js";

/** Lets the app and its tests run without a database. Data is lost on restart. */
export class InMemoryProblemRepository implements ProblemRepository {
  private readonly problems = new Map<string, Problem>();

  async findAll(): Promise<Problem[]> {
    return [...this.problems.values()];
  }

  async findById(id: string): Promise<Problem | null> {
    return this.problems.get(id) ?? null;
  }

  async findBySlug(slug: string): Promise<Problem | null> {
    return [...this.problems.values()].find((problem) => problem.slug === slug) ?? null;
  }

  async save(problem: Problem): Promise<Problem> {
    this.problems.set(problem.id, problem);
    return problem;
  }
}

export class InMemoryAttemptRepository implements AttemptRepository {
  private readonly attempts = new Map<string, Attempt>();

  async findById(id: string): Promise<Attempt | null> {
    const attempt = this.attempts.get(id);
    return attempt ? this.copy(attempt) : null;
  }

  async findByLearnerId(learnerId: string): Promise<Attempt[]> {
    return [...this.attempts.values()]
      .filter((attempt) => attempt.learnerId === learnerId)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      .map((attempt) => this.copy(attempt));
  }

  async save(attempt: Attempt): Promise<Attempt> {
    this.attempts.set(attempt.id, this.copy(attempt));
    return attempt;
  }

  async claimForEvaluation(id: string): Promise<boolean> {
    const attempt = this.attempts.get(id);

    if (!attempt || (attempt.status !== "submitted" && attempt.status !== "failed")) {
      return false;
    }

    attempt.startEvaluation();
    return true;
  }

  async releaseInterrupted(): Promise<void> {
    // Nothing survives a restart, so nothing can be interrupted.
  }

  /** Callers get their own copy, as they would from a database. */
  private copy(attempt: Attempt): Attempt {
    return new Attempt({
      id: attempt.id,
      learnerId: attempt.learnerId,
      problemId: attempt.problemId,
      status: attempt.status,
      submission: attempt.submission,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt
    });
  }
}

export class InMemoryEvaluationRepository implements EvaluationRepository {
  private readonly evaluations = new Map<string, Evaluation>();

  async findByAttemptId(attemptId: string): Promise<Evaluation | null> {
    return this.evaluations.get(attemptId) ?? null;
  }

  async findByAttemptIds(attemptIds: string[]): Promise<Evaluation[]> {
    return attemptIds.flatMap((id) => this.evaluations.get(id) ?? []);
  }

  async save(evaluation: Evaluation): Promise<Evaluation> {
    this.evaluations.set(evaluation.attemptId, evaluation);
    return evaluation;
  }
}

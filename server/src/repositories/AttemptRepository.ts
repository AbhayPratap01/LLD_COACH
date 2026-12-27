import { Attempt } from "../domain/Attempt.js";

export interface AttemptRepository {
  findById(id: string): Promise<Attempt | null>;
  findByLearnerId(learnerId: string): Promise<Attempt[]>;
  save(attempt: Attempt): Promise<Attempt>;
  /** Atomically moves an attempt to "evaluating". False if another request got there first. */
  claimForEvaluation(id: string): Promise<boolean>;
  /** Makes attempts left in "evaluating" by a stopped server available for a retry. */
  releaseInterrupted(): Promise<void>;
}

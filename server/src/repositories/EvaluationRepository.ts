import { Evaluation } from "../domain/Evaluation.js";

export interface EvaluationRepository {
  findByAttemptId(attemptId: string): Promise<Evaluation | null>;
  findByAttemptIds(attemptIds: string[]): Promise<Evaluation[]>;
  save(evaluation: Evaluation): Promise<Evaluation>;
}

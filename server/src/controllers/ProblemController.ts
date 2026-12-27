import type { Request, Response } from "express";

import type { Problem } from "../domain/Problem.js";
import { NotFoundError } from "../errors.js";
import type { ProblemRepository } from "../repositories/ProblemRepository.js";

const DIFFICULTY_ORDER = { easy: 0, medium: 1, hard: 2 };

/** Evaluation hints would give the answer away, so they stay on the server. */
function toPublic({ evaluationHints: _hints, ...problem }: Problem) {
  return problem;
}

export class ProblemController {
  constructor(private readonly problemRepository: ProblemRepository) {}

  getAll = async (_req: Request, res: Response): Promise<void> => {
    const problems = await this.problemRepository.findAll();
    problems.sort(
      (a, b) =>
        DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty] ||
        a.title.localeCompare(b.title)
    );
    res.json({ success: true, data: problems.map(toPublic) });
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const problem = await this.problemRepository.findById(req.params.id);
    if (!problem) throw new NotFoundError("Problem not found.");
    res.json({ success: true, data: toPublic(problem) });
  };
}

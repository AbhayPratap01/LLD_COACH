import type { NextFunction, Request, Response } from "express";
import { ValidationError } from "../errors.js";

const LEARNER_ID = /^[A-Za-z0-9-]{16,64}$/;

/**
 * Identifies the learner by a random ID that the browser creates.
 * It keeps learners' attempts apart; it is not a login.
 */
export function requireLearner(req: Request, res: Response, next: NextFunction): void {
  const learnerId = req.get("X-Learner-Id");

  if (!learnerId || !LEARNER_ID.test(learnerId)) {
    throw new ValidationError("A valid X-Learner-Id header is required.");
  }

  res.locals.learnerId = learnerId;
  next();
}

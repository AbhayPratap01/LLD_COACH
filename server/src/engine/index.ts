import type { ProblemSpec } from "./core/spec.js";
import { movieTicketBooking } from "./problems/movieTicketBooking.js";
import { notificationService } from "./problems/notificationService.js";
import { parkingLot } from "./problems/parkingLot.js";
import { rateLimiter } from "./problems/rateLimiter.js";

export { evaluateDesign, parseDesign, RULE_SET_VERSION, type EvaluationReport } from "./core/engine.js";

/** To support a problem, write its spec and add it here. */
export const PROBLEM_SPECS: ProblemSpec[] = [
  parkingLot,
  movieTicketBooking,
  rateLimiter,
  notificationService
];

export const findSpec = (problemId: string): ProblemSpec | undefined =>
  PROBLEM_SPECS.find((spec) => spec.problemId === problemId);

import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import type { AttemptController } from "../controllers/AttemptController.js";
import { requireLearner } from "../middleware/learner.js";

export function createAttemptRoutes(controller: AttemptController): Router {
  const router = Router();

  // Evaluations can call a paid AI service, so they get a tighter limit.
  const evaluationLimit = rateLimit({
    windowMs: 60_000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Too many evaluations. Try again in a minute." }
  });

  router.use(requireLearner);
  router.get("/", controller.getHistory);
  router.post("/", controller.create);
  router.get("/:id", controller.getById);
  router.put("/:id/submission", controller.saveSubmission);
  router.post("/:id/submit", controller.submit);
  router.post("/:id/evaluate", evaluationLimit, controller.evaluate);
  router.get("/:id/evaluation", controller.getEvaluation);

  return router;
}

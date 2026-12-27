import type { Request, Response } from "express";
import { z } from "zod";

import { ValidationError } from "../errors.js";
import type { AttemptService } from "../services/AttemptService.js";

const MAX_FIELD_LENGTH = 8_000;
const field = z.string().max(MAX_FIELD_LENGTH);

const createSchema = z.object({ problemId: z.string().min(1).max(100) });
const submissionSchema = z.object({
  assumptions: field,
  classes: field,
  relationships: field,
  reasoning: field
});

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);

  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(`${issue?.path.join(".") || "body"}: ${issue?.message}`);
  }

  return result.data;
}

/** Translates HTTP to service calls. Errors go to the shared error handler. */
export class AttemptController {
  constructor(private readonly attemptService: AttemptService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const { problemId } = parse(createSchema, req.body);
    const data = await this.attemptService.createAttempt(res.locals.learnerId, problemId);
    res.status(201).json({ success: true, data });
  };

  getHistory = async (_req: Request, res: Response): Promise<void> => {
    const data = await this.attemptService.getHistory(res.locals.learnerId);
    res.json({ success: true, data });
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const data = await this.attemptService.getAttempt(req.params.id, res.locals.learnerId);
    res.json({ success: true, data });
  };

  saveSubmission = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const data = await this.attemptService.saveSubmission(
      req.params.id,
      res.locals.learnerId,
      parse(submissionSchema, req.body)
    );
    res.json({ success: true, data });
  };

  submit = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const data = await this.attemptService.submitAttempt(req.params.id, res.locals.learnerId);
    res.json({ success: true, data });
  };

  evaluate = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const data = await this.attemptService.evaluateAttempt(req.params.id, res.locals.learnerId);
    res.json({ success: true, data });
  };

  getEvaluation = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const data = await this.attemptService.getEvaluation(req.params.id, res.locals.learnerId);
    res.json({ success: true, data });
  };
}

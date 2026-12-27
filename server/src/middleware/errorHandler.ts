import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors.js";

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ success: false, message: "Route not found." });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }

  // Errors raised by express.json(): malformed or oversized bodies.
  const status = (error as { status?: unknown } | null)?.status;

  if (status === 400 || status === 413) {
    res.status(status).json({
      success: false,
      message: status === 413 ? "Request body is too large." : "Request body is not valid JSON."
    });
    return;
  }

  // Details stay in the server log and never reach the client.
  console.error(error);
  res.status(500).json({ success: false, message: "Something went wrong on the server." });
}

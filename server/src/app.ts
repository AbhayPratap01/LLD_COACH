import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express, { type Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";

import type { Container } from "./config/container.js";
import type { AppConfig } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createAttemptRoutes } from "./routes/attemptRoutes.js";
import { createProblemRoutes } from "./routes/problemRoutes.js";

const CLIENT_BUILD = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../client/dist"
);

export function createApp(
  container: Container,
  config: Pick<AppConfig, "clientOrigin" | "trustProxy">
): Express {
  const app = express();

  if (config.trustProxy) app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } }
    })
  );

  // The client is served from the same origin unless CLIENT_ORIGIN says otherwise.
  if (config.clientOrigin) app.use(cors({ origin: config.clientOrigin }));

  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message: "Too many requests. Try again in a minute." }
    })
  );
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ success: true, data: { status: "ok", ...container.info } });
  });
  app.use("/api/problems", createProblemRoutes(container.problemController));
  app.use("/api/attempts", createAttemptRoutes(container.attemptController));
  app.use("/api", notFoundHandler);

  if (existsSync(CLIENT_BUILD)) app.use(express.static(CLIENT_BUILD));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

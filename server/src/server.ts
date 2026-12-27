import "dotenv/config";
import mongoose from "mongoose";

import { createApp } from "./app.js";
import { createContainer } from "./config/container.js";
import { connectDatabase } from "./config/database.js";
import { loadConfig } from "./config/env.js";
import { seedProblems } from "./config/seedProblems.js";

async function startServer(): Promise<void> {
  const config = loadConfig();

  if (config.mongoUri) {
    await connectDatabase(config.mongoUri);
  } else {
    console.warn("MONGODB_URI is not set: attempts are kept in memory and lost on restart.");
  }

  const container = createContainer(config);
  await seedProblems(container.problemRepository);
  await container.attemptRepository.releaseInterrupted();

  const server = createApp(container, config).listen(config.port, (error) => {
    if (error) {
      console.error("Failed to start server:", error);
      process.exit(1);
    }

    console.log(
      `LLD Coach running on http://localhost:${config.port} ` +
        `(storage: ${container.info.storage}, evaluator: ${container.info.evaluator})`
    );
  });

  const shutdown = () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});

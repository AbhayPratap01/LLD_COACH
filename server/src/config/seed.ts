import "dotenv/config";
import mongoose from "mongoose";

import { MongoProblemRepository } from "../repositories/MongoProblemRepository.js";
import { connectDatabase } from "./database.js";
import { loadConfig } from "./env.js";
import { seedProblems } from "./seedProblems.js";

async function seed(): Promise<void> {
  const { mongoUri } = loadConfig();
  if (!mongoUri) throw new Error("MONGODB_URI is not defined.");

  await connectDatabase(mongoUri);
  const count = await seedProblems(new MongoProblemRepository());
  console.log(`Seeded ${count} problems.`);
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("Seeding failed:", error);
  process.exit(1);
});

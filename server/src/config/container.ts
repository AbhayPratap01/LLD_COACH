import { AttemptController } from "../controllers/AttemptController.js";
import { ProblemController } from "../controllers/ProblemController.js";
import type { AIClient } from "../evaluators/AIClient.js";
import { AIEvaluator } from "../evaluators/AIEvaluator.js";
import { ChatCompletionsClient } from "../evaluators/ChatCompletionsClient.js";
import { HybridEvaluator } from "../evaluators/HybridEvaluator.js";
import { RuleBasedEvaluator } from "../evaluators/RuleBasedEvaluator.js";
import {
  InMemoryAttemptRepository,
  InMemoryEvaluationRepository,
  InMemoryProblemRepository
} from "../repositories/InMemoryRepositories.js";
import { MongoAttemptRepository } from "../repositories/MongoAttemptRepository.js";
import { MongoEvaluationRepository } from "../repositories/MongoEvaluationRepository.js";
import { MongoProblemRepository } from "../repositories/MongoProblemRepository.js";
import { AttemptService } from "../services/AttemptService.js";
import type { AppConfig } from "./env.js";

/** The one place that decides which implementations the application uses. */
export function createContainer(
  config: Pick<AppConfig, "mongoUri" | "ai">,
  aiClient: AIClient | undefined = config.ai && new ChatCompletionsClient(config.ai)
) {
  const useMongo = Boolean(config.mongoUri);

  const problemRepository = useMongo
    ? new MongoProblemRepository()
    : new InMemoryProblemRepository();
  const attemptRepository = useMongo
    ? new MongoAttemptRepository()
    : new InMemoryAttemptRepository();
  const evaluationRepository = useMongo
    ? new MongoEvaluationRepository()
    : new InMemoryEvaluationRepository();

  // Without an AI key the hybrid evaluator is rule-based only.
  const evaluator = new HybridEvaluator(
    new RuleBasedEvaluator(),
    aiClient && new AIEvaluator(aiClient)
  );

  const attemptService = new AttemptService(
    attemptRepository,
    problemRepository,
    evaluationRepository,
    evaluator
  );

  return {
    problemRepository,
    attemptRepository,
    problemController: new ProblemController(problemRepository),
    attemptController: new AttemptController(attemptService),
    info: {
      storage: useMongo ? "mongodb" : "memory",
      evaluator: aiClient ? "ai-with-rules-fallback" : "rules"
    }
  };
}

export type Container = ReturnType<typeof createContainer>;

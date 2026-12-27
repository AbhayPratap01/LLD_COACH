export interface AIConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

export interface AppConfig {
  port: number;
  mongoUri?: string;
  clientOrigin?: string;
  trustProxy: boolean;
  ai?: AIConfig;
}

function positiveInteger(value: string | undefined, fallback: number, name: string): number {
  if (!value) return fallback;
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive whole number.`);
  }

  return parsed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  if (env.AI_API_KEY && !env.AI_MODEL) {
    throw new Error("AI_MODEL is required when AI_API_KEY is set.");
  }

  return {
    port: positiveInteger(env.PORT, 5000, "PORT"),
    mongoUri: env.MONGODB_URI || undefined,
    clientOrigin: env.CLIENT_ORIGIN || undefined,
    trustProxy: env.TRUST_PROXY === "true",
    ai:
      env.AI_API_KEY && env.AI_MODEL
        ? {
            apiKey: env.AI_API_KEY,
            baseUrl: (env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, ""),
            model: env.AI_MODEL,
            timeoutMs: positiveInteger(env.AI_TIMEOUT_MS, 30_000, "AI_TIMEOUT_MS")
          }
        : undefined
  };
}

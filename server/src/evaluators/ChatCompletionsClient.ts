import type { AIConfig } from "../config/env.js";
import type { AIClient } from "./AIClient.js";

interface ChatCompletion {
  choices?: { message?: { content?: unknown } }[];
}

/** Calls any provider that offers an OpenAI-compatible chat completions API. */
export class ChatCompletionsClient implements AIClient {
  constructor(private readonly config: AIConfig) {}

  async generateEvaluation(prompt: string): Promise<string> {
    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" }
      }),
      signal: AbortSignal.timeout(this.config.timeoutMs)
    });

    if (!response.ok) {
      throw new Error(`AI provider responded with status ${response.status}.`);
    }

    const completion = (await response.json()) as ChatCompletion;
    const content = completion.choices?.[0]?.message?.content;

    if (typeof content !== "string" || !content.trim()) {
      throw new Error("AI provider returned an empty response.");
    }

    return content;
  }
}

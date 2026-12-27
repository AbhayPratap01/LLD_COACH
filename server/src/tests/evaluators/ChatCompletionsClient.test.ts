import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import { ChatCompletionsClient } from "../../evaluators/ChatCompletionsClient.js";

let server: Server | undefined;

async function clientFor(
  handler: (req: IncomingMessage, res: ServerResponse) => void,
  timeoutMs = 1000
) {
  server = createServer(handler);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return new ChatCompletionsClient({
    apiKey: "test-key",
    baseUrl: `http://127.0.0.1:${port}/v1`,
    model: "test-model",
    timeoutMs
  });
}

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
});

describe("ChatCompletionsClient", () => {
  it("sends the prompt and returns the message content", async () => {
    let received: { url?: string; auth?: string; body?: any } = {};
    const client = await clientFor((req, res) => {
      let raw = "";
      req.on("data", (chunk) => (raw += chunk));
      req.on("end", () => {
        received = { url: req.url, auth: req.headers.authorization, body: JSON.parse(raw) };
        res.end(JSON.stringify({ choices: [{ message: { content: "{}" } }] }));
      });
    });

    expect(await client.generateEvaluation("Evaluate this")).toBe("{}");
    expect(received.url).toBe("/v1/chat/completions");
    expect(received.auth).toBe("Bearer test-key");
    expect(received.body.model).toBe("test-model");
    expect(received.body.messages[0].content).toBe("Evaluate this");
  });

  it("rejects an error status without exposing the key", async () => {
    const client = await clientFor((_req, res) => res.writeHead(401).end("bad key"));
    await expect(client.generateEvaluation("x")).rejects.toThrow(
      "AI provider responded with status 401."
    );
  });

  it("rejects an empty response", async () => {
    const client = await clientFor((_req, res) => res.end("{}"));
    await expect(client.generateEvaluation("x")).rejects.toThrow("empty response");
  });

  it("gives up when the provider is too slow", async () => {
    const client = await clientFor(() => {}, 50);
    await expect(client.generateEvaluation("x")).rejects.toThrow(/timeout/i);
  });
});

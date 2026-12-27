import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { createContainer } from "../config/container.js";
import { seedProblems } from "../config/seedProblems.js";
import { DEVELOPMENT_CASES } from "../engine/benchmark/development.js";
import type { AIClient } from "../evaluators/AIClient.js";
import { aiResponse, DESIGN, LEARNER, OTHER_LEARNER } from "./helpers.js";

async function setup(aiClient?: AIClient) {
  const container = createContainer({}, aiClient);
  await seedProblems(container.problemRepository);
  const app = createApp(container, { trustProxy: false });

  const as = (learner: string) => ({
    get: (url: string) => request(app).get(url).set("X-Learner-Id", learner),
    post: (url: string, body?: object) =>
      request(app).post(url).set("X-Learner-Id", learner).send(body),
    put: (url: string, body: object) =>
      request(app).put(url).set("X-Learner-Id", learner).send(body)
  });

  return { app, container, me: as(LEARNER), other: as(OTHER_LEARNER) };
}

type Context = Awaited<ReturnType<typeof setup>>;

async function submitted({ me }: Context): Promise<string> {
  const { body } = await me.post("/api/attempts", { problemId: "parking-lot" });
  const url = `/api/attempts/${body.data.id}`;
  await me.put(`${url}/submission`, DESIGN).expect(200);
  await me.post(`${url}/submit`).expect(200);
  return url;
}

describe("API", () => {
  let context: Context;

  beforeEach(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    context = await setup();
  });

  it("lists problems from easy to hard without the evaluation hints", async () => {
    const { body } = await request(context.app).get("/api/problems").expect(200);

    expect(body.data).toHaveLength(8);
    expect(body.data[0].difficulty).toBe("easy");
    expect(body.data.at(-1).difficulty).toBe("hard");
    expect(body.data[0]).not.toHaveProperty("evaluationHints");
  });

  it("runs an attempt from draft to a stored evaluation", async () => {
    const url = await submitted(context);
    const evaluated = await context.me.post(`${url}/evaluate`).expect(200);
    const stored = await context.me.get(`${url}/evaluation`).expect(200);
    const history = await context.me.get("/api/attempts").expect(200);

    expect(evaluated.body.data.source).toBe("rules");
    expect(stored.body.data.overallScore).toBe(evaluated.body.data.overallScore);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0].attempt.status).toBe("completed");
    expect(history.body.data[0].evaluation.id).toBe(stored.body.data.id);
  });

  it("returns a draft's status and text so that it can be resumed", async () => {
    const { body } = await context.me.post("/api/attempts", { problemId: "splitwise" });
    const draft = { ...DESIGN, reasoning: "" };
    await context.me.put(`/api/attempts/${body.data.id}/submission`, draft).expect(200);
    const saved = await context.me.get(`/api/attempts/${body.data.id}`).expect(200);

    expect(saved.body.data).toMatchObject({ status: "draft", submission: draft });
    expect(Object.keys(saved.body.data).some((key) => key.startsWith("_"))).toBe(false);
  });

  it("uses the AI evaluator when a client is configured", async () => {
    context = await setup({ generateEvaluation: async () => aiResponse() });
    const url = await submitted(context);
    const { body } = await context.me.post(`${url}/evaluate`).expect(200);

    expect(body.data).toMatchObject({ source: "ai", overallScore: 93 });
  });

  it("falls back to rules when the AI fails", async () => {
    context = await setup({
      generateEvaluation: async () => {
        throw new Error("provider down");
      }
    });
    const url = await submitted(context);
    const { body } = await context.me.post(`${url}/evaluate`).expect(200);

    expect(body.data.source).toBe("rules");
  });

  it("evaluates once when two requests arrive together", async () => {
    context = await setup({
      generateEvaluation: () =>
        new Promise((resolve) => setTimeout(() => resolve(aiResponse()), 50))
    });
    const url = await submitted(context);
    const responses = await Promise.all([
      context.me.post(`${url}/evaluate`),
      context.me.post(`${url}/evaluate`)
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
  });

  it("hides an attempt from other learners on every route", async () => {
    const url = await submitted(context);
    await context.me.post(`${url}/evaluate`).expect(200);

    await context.other.get(url).expect(404);
    await context.other.get(`${url}/evaluation`).expect(404);
    await context.other.put(`${url}/submission`, DESIGN).expect(404);
    await context.other.post(`${url}/submit`).expect(404);
    await context.other.post(`${url}/evaluate`).expect(404);
    expect((await context.other.get("/api/attempts")).body.data).toEqual([]);
  });

  it("rejects bad input with a clear status", async () => {
    await request(context.app).get("/api/attempts").expect(400);
    await context.me.post("/api/attempts", {}).expect(400);
    await context.me.post("/api/attempts", { problemId: { $ne: null } }).expect(400);
    await context.me.post("/api/attempts", { problemId: "missing" }).expect(404);
    await context.me.get("/api/attempts/not-an-id").expect(404);
    await context.me.get("/api/unknown").expect(404);
    await request(context.app)
      .post("/api/attempts")
      .set("X-Learner-Id", LEARNER)
      .set("Content-Type", "application/json")
      .send("{broken")
      .expect(400);

    const { body } = await context.me.post("/api/attempts", { problemId: "splitwise" });
    const url = `/api/attempts/${body.data.id}`;
    await context.me
      .put(`${url}/submission`, { ...DESIGN, classes: "x".repeat(8001) })
      .expect(400);
    await context.me.post(`${url}/submit`).expect(409);
  });

  it("locks an attempt once it is submitted", async () => {
    const url = await submitted(context);
    await context.me.put(`${url}/submission`, DESIGN).expect(409);
    await context.me.post(`${url}/submit`).expect(409);
  });

  it("allows a retry after a failure and hides the internal error", async () => {
    const url = await submitted(context);
    const problems = vi
      .spyOn(context.container.problemRepository, "findById")
      .mockRejectedValueOnce(new Error("secret database detail"));

    const failed = await context.me.post(`${url}/evaluate`).expect(500);
    expect(JSON.stringify(failed.body)).not.toContain("secret");
    expect((await context.me.get(url)).body.data.status).toBe("failed");

    problems.mockRestore();
    await context.me.post(`${url}/evaluate`).expect(200);
  });

  it("limits how often evaluations can be requested", async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await context.me.post("/api/attempts/none/evaluate")).status);
    }

    expect(statuses.slice(0, 10).every((status) => status === 404)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it("evaluates a structured design without storing it", async () => {
    const problems = (await request(context.app).get("/api/problems")).body.data as { id: string; slug: string }[];
    const idOf = (slug: string) => problems.find((problem) => problem.slug === slug)!.id;
    const evaluate = (slug: string, body: object) =>
      request(context.app).post(`/api/problems/${idOf(slug)}/design-evaluations`).send(body);
    const { design } = DEVELOPMENT_CASES.find(({ id }) => id === "PL-06")!;

    const good = await evaluate("parking-lot", design);
    expect(good.status).toBe(200);
    expect(good.body.data).toMatchObject({ problemId: "parking-lot", verdict: "needs-work", score: 59 });
    expect(good.body.data.findings.map(({ ruleId }: { ruleId: string }) => ruleId)).toEqual(["PL-K1", "PL-R6"]);

    const bad = await evaluate("parking-lot", { ...design, components: [] });
    expect(bad.status).toBe(400);
    expect(bad.body.issues.length).toBeGreaterThan(0);

    expect((await evaluate("splitwise", design)).status).toBe(404);
  });
});

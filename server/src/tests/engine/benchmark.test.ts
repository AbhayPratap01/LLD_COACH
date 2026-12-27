import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { DEVELOPMENT_CASES } from "../../engine/benchmark/development.js";
import { HELD_OUT_CASES } from "../../engine/benchmark/heldOut.js";
import { measure, runCase } from "../../engine/benchmark/metrics.js";
import { generatedFiles } from "../../engine/benchmark/report.js";

describe("development designs", () => {
  it.each(DEVELOPMENT_CASES.map((item) => [item.id, item.title, item] as const))("%s: %s", (_id, _title, item) => {
    const { falsePositives, missed } = runCase(item);
    expect({ falsePositives, missed }).toEqual({ falsePositives: [], missed: [] });
  });
});

describe("held-out designs", () => {
  it("keeps the recorded result, so that any change in behaviour is seen", () => {
    const { tp, fp, fn, tn } = measure(HELD_OUT_CASES.map(runCase));
    expect({ tp, fp, fn, tn }).toEqual({ tp: 46, fp: 9, fn: 4, tn: 184 });
  });
});

describe("generated documentation", () => {
  it.each(Object.entries(generatedFiles()))("%s is up to date", (name, content) => {
    const file = new URL(`../../../../docs/evaluation-engine/${name}`, import.meta.url);
    expect(readFileSync(file, "utf8")).toBe(content);
  });
});

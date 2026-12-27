import { describe, expect, it } from "vitest";

import { cls, design, ext, guard, iface, plan, rel, vary } from "../../engine/benchmark/builder.js";
import { DEVELOPMENT_CASES } from "../../engine/benchmark/development.js";
import type { DesignInput } from "../../engine/core/design.js";
import { endsWithPhrase, matchesMethod, toWords } from "../../engine/core/words.js";
import { evaluateDesign, findSpec, parseDesign } from "../../engine/index.js";

const evaluate = (problemId: string, input: DesignInput) => {
  const parsed = parseDesign(input);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
  return evaluateDesign(findSpec(problemId)!, parsed.design);
};
const raised = (problemId: string, input: DesignInput) =>
  evaluate(problemId, input).findings.map(({ ruleId }) => ruleId);
const golden = (id: string) => DEVELOPMENT_CASES.find((item) => item.id === id)!.design;

describe("reading names", () => {
  it("splits names into singular words", () => {
    expect(toWords("ParkingSpots")).toEqual(["parking", "spot"]);
    expect(toWords("SMSChannel")).toEqual(["sms", "channel"]);
    expect(toWords("retry_policies")).toEqual(["retry", "policy"]);
    expect(toWords("SeatStatus")).toEqual(["seat", "status"]);
  });

  it("uses the last noun, so an allocator of spots is not a spot", () => {
    expect(endsWithPhrase("ParkingSpot", ["spot"])).toBe(1);
    expect(endsWithPhrase("SpotAllocator", ["spot"])).toBe(0);
    expect(endsWithPhrase("ITicketImpl", ["ticket"])).toBe(1);
    expect(endsWithPhrase("ShowSeat", ["seat", "show seat"])).toBe(2);
  });

  it("reads a method together with its component", () => {
    const fee = "calculate|compute fee|price";
    expect(matchesMethod(fee, "calculate", "FeeStrategy")).toBe(true);
    expect(matchesMethod(fee, "calculateFee", "Vehicle")).toBe(true);
    expect(matchesMethod(fee, "getFee", "Ticket")).toBe(false);
    expect(matchesMethod("pay", "getPayDate", "Salary")).toBe(false);
  });
});

describe("submission format", () => {
  const issues = (input: unknown) => {
    const parsed = parseDesign(input);
    return parsed.ok ? [] : parsed.issues.map(({ path }) => path);
  };

  it("rejects references to things that do not exist", () => {
    const base = golden("PL-01");
    expect(issues({ ...base, relations: [{ from: "ParkingLot", to: "Ghost", type: "uses" }] })).toEqual(["relations.0.to"]);
    expect(issues({ ...base, concurrency: [guard("ParkingLot.fly", "mutex")] })).toEqual(["concurrency.0.protects"]);
    expect(issues({ ...base, components: [cls("A", "", "run() > B")], relations: [], concurrency: [] })).toEqual([
      "components.0.methods.0.delegatesTo"
    ]);
  });

  it("rejects duplicates, unknown fields, unknown values and empty input", () => {
    const base = golden("PL-01");
    expect(issues({ ...base, components: [cls("A"), cls("A")], relations: [], concurrency: [] })).toEqual(["components.1.name"]);
    expect(issues({ ...base, score: 100 })).toHaveLength(1);
    expect(issues({ ...base, concurrency: [{ protects: "ParkingSpot", mechanism: "hope" }] })).toEqual(["concurrency.0.mechanism"]);
    expect(issues({})).not.toEqual([]);
    expect(issues(null)).toEqual(["design"]);
  });
});

describe("evaluation", () => {
  it.each(["PL-01", "MB-01", "RL-01", "NS-01"])("gives the same report whatever the order of %s", (id) => {
    const { problemId, design: input } = DEVELOPMENT_CASES.find((item) => item.id === id)!;
    const reversed = {
      ...input,
      components: [...input.components].reverse(),
      relations: [...input.relations!].reverse(),
      failures: [...input.failures!].reverse()
    };
    const { score, verdict, findings } = evaluate(problemId, reversed);
    expect({ score, verdict, findings }).toEqual({ score: 100, verdict: "strong", findings: [] });
    expect(evaluate(problemId, input)).toEqual(evaluate(problemId, input));
  });

  it("explains a finding with evidence from the design", () => {
    const report = evaluate("parking-lot", golden("PL-04"));
    expect(report.findings.find(({ ruleId }) => ruleId === "PL-S1")).toEqual({
      ruleId: "PL-S1",
      category: "responsibilities",
      severity: "major",
      certainty: "definite",
      title: "Records do not calculate prices",
      message: "Vehicle does work that belongs elsewhere.",
      evidence: ["Vehicle.calculateFee()"],
      suggestion: "Move the calculation to a pricing component and pass the ticket to it.",
      covers: ["PL-D4"]
    });
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });

  it("does not let tidy classes hide a critical fault", () => {
    const report = evaluate("movie-ticket-booking", golden("MB-03"));
    expect(report.findings.map(({ ruleId }) => ruleId)).toEqual(["MB-M2"]);
    expect(report).toMatchObject({ score: 59, verdict: "needs-work" });
  });

  it("does not call a design strong while it has a major finding", () => {
    const report = evaluate("rate-limiter", golden("RL-06"));
    expect(report.score).toBeGreaterThan(85);
    expect(report.verdict).toBe("acceptable");
  });

  it("gives no score when it recognises too little", () => {
    const report = evaluate("movie-ticket-booking", design({ deployment: "single-process", components: [cls("Foo"), cls("Bar")] }));
    expect(report.findings.length).toBeGreaterThan(0);
    // A design without any known part must never look good.
    expect(report.verdict === "insufficient-evidence" || report.score! < 30).toBe(true);
  });

  it("marks an absence as possible when a name was not recognised", () => {
    const base = vary(golden("PL-01"), { remove: ["ParkingTicket"] });
    const certainty = (input: DesignInput) =>
      evaluate("parking-lot", input).findings.find(({ ruleId }) => ruleId === "PL-R4")?.certainty;
    expect(certainty(base)).toBe("definite");
    expect(certainty(vary(base, { put: [cls("Voucher", "enteredAt")] }))).toBe("possible");
  });

  it("does not hang on inheritance cycles or very large designs", () => {
    const cyclic = vary(golden("PL-01"), { relate: "ParkingSpot extends Vehicle\nVehicle extends ParkingSpot" });
    expect(raised("parking-lot", cyclic)).toContain("PL-A1");

    const names = Array.from({ length: 60 }, (_, i) => `SpotManager${String.fromCharCode(65 + (i % 26))}${i}`);
    const huge = design({
      deployment: "single-process",
      components: names.map((name) => cls(name, names.filter((item) => item !== name).slice(0, 40).map((item, i) => `f${i}: ${item}`).join(","), Array.from({ length: 40 }, (_, i) => `assignSpot${i}()`).join(",")))
    });
    const started = performance.now();
    evaluate("parking-lot", huge);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe("rules that are easy to get wrong", () => {
  it("accepts a facade that forwards, and rejects one that does the work", () => {
    const lot = (method: string) =>
      vary(golden("PL-01"), { put: [cls("ParkingTicket", "vehicle: Vehicle", method)] });
    expect(raised("parking-lot", lot("calculateFee() > FeeStrategy"))).toEqual([]);
    expect(raised("parking-lot", lot("calculateFee()"))).toEqual(["PL-S1"]);
  });

  it("judges a lock by where the design runs", () => {
    const booking = (deployment: DesignInput["deployment"]) =>
      vary(golden("MB-01"), { deployment, concurrency: [guard("ShowSeat", "per-key-lock")] });
    expect(raised("movie-ticket-booking", booking("single-process"))).toEqual([]);
    expect(raised("movie-ticket-booking", booking("multi-instance"))).toEqual(["MB-K1"]);
  });

  it("does not accuse when a lock protects something that it cannot identify", () => {
    const unclear = vary(golden("RL-01"), { put: [cls("Ledger")], concurrency: [guard("Ledger", "per-key-lock")] });
    const report = evaluate("rate-limiter", unclear);
    expect(report.findings.map(({ ruleId }) => ruleId)).not.toContain("RL-K1");
    expect(report.checks.find(({ ruleId }) => ruleId === "RL-K1")?.status).toBe("inconclusive");
  });

  it("treats a lock in a client's own bucket as a lock per client", () => {
    const locked = (target: string) => vary(golden("RL-01"), { concurrency: [guard(target, "mutex")] });
    expect(raised("rate-limiter", locked("ClientState"))).toEqual([]);
    expect(raised("rate-limiter", locked("RateLimiter"))).toEqual(["RL-K2"]);
  });

  it("lets start-up code create an implementation, but not depend on it", () => {
    const using = (type: string) =>
      vary(golden("NS-01"), { put: [cls("NotificationModule")], relate: `NotificationModule ${type} EmailChannel` });
    expect(raised("notification-service", using("creates"))).toEqual([]);
    expect(raised("notification-service", using("uses"))).toEqual(["NS-C2"]);
  });

  it("accepts a class that only wraps an external system, but not a limiter that needs one", () => {
    const withBroker = vary(golden("NS-01"), {
      put: [ext("Kafka"), cls("KafkaPublisher", "", "publish(message)")],
      relate: "KafkaPublisher uses Kafka"
    });
    expect(raised("notification-service", withBroker)).toEqual([]);

    const redis = vary(golden("RL-01"), {
      put: [ext("Redis"), cls("RedisStore")],
      relate: "RedisStore uses Redis\nRateLimiter uses RedisStore"
    });
    expect(raised("rate-limiter", redis)).toEqual(["RL-C1"]);
  });

  it("flags an interface in front of plain data, but not one with two forms", () => {
    const withTicket = (...forms: string[]) =>
      vary(golden("PL-01"), {
        put: [iface("ParkingTicket"), ...forms.map((name) => cls(name))],
        relate: forms.map((name) => `${name} implements ParkingTicket`).join("\n")
      });
    expect(raised("parking-lot", withTicket("PaperTicket"))).toEqual(["PL-A2"]);
    expect(raised("parking-lot", withTicket("PaperTicket", "MobileTicket"))).toEqual([]);
  });

  it("does not require deduplication from a design that never retries", () => {
    const report = evaluate(
      "notification-service",
      vary(golden("NS-03"), { remove: ["RetryPolicy"], failures: [plan("dependency-failure", "Provider down", "fallback")] })
    );
    expect(report.checks.find(({ ruleId }) => ruleId === "NS-F3")?.status).toBe("not-applicable");
  });

  it("keeps relations and parents apart", () => {
    const extended = design({
      deployment: "single-process",
      components: [cls("ParkingLot"), cls("ParkingFloor")],
      relations: rel("ParkingFloor extends ParkingLot")
    });
    expect(raised("parking-lot", extended)).toContain("PL-A1");
    expect(raised("parking-lot", { ...extended, relations: rel("ParkingLot owns ParkingFloor") })).not.toContain("PL-A1");
  });
});

import { z } from "zod";

/**
 * The structured submission. Learners name things in their own words, and choose
 * from fixed lists where free text would be too ambiguous to check: relation types,
 * locking mechanisms, and kinds of failure with their strategies.
 */

export const COMPONENT_KINDS = ["class", "abstract", "interface", "enum", "external"] as const;
export const RELATION_TYPES = ["owns", "uses", "creates", "implements", "extends"] as const;

export const MECHANISMS = [
  "none",
  "concurrent-collection",
  "mutex",
  "per-key-lock",
  "in-memory-atomic",
  "single-consumer",
  "transaction",
  "serializable-transaction",
  "row-lock",
  "conditional-update",
  "optimistic-version",
  "unique-constraint",
  "distributed-lock"
] as const;

export const STRATEGIES = [
  "ignore",
  "reject-with-error",
  "retry-immediately",
  "retry-with-backoff",
  "fallback",
  "use-safe-default",
  "expire-and-release",
  "compensate",
  "idempotency-key",
  "queue-for-later",
  "dead-letter",
  "manual-override",
  "fail-open",
  "fail-closed"
] as const;

/**
 * What went wrong, in general terms. A first version matched the free text instead, and half of
 * its wrong findings on unseen designs came from that. The list is the same for every problem.
 */
export const FAILURE_KINDS = [
  "capacity-exhausted",
  "dependency-failure",
  "retries-exhausted",
  "invalid-input",
  "missing-data",
  "duplicate-event",
  "late-event",
  "abandoned",
  "unused-state",
  "clock-change",
  "other"
] as const;

export type FailureKind = (typeof FAILURE_KINDS)[number];
export type Mechanism = (typeof MECHANISMS)[number];
export type Strategy = (typeof STRATEGIES)[number];

const name = z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]{0,79}$/, "must be an identifier");
const sentence = z.string().trim().min(1).max(300);

const componentSchema = z.strictObject({
  name,
  kind: z.enum(COMPONENT_KINDS).default("class"),
  responsibility: z.string().trim().max(300).optional(),
  fields: z
    .array(z.strictObject({ name, type: z.string().trim().max(120).default("") }))
    .max(40)
    .default([]),
  methods: z
    .array(
      z.strictObject({
        name,
        params: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
        /** The component that does the work, when this method only forwards the call. */
        delegatesTo: name.optional()
      })
    )
    .max(40)
    .default([])
});

export const designSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    /** Decides whether locks inside one process are enough. */
    deployment: z.enum(["single-process", "multi-instance"]),
    assumptions: z.array(sentence).max(30).default([]),
    components: z.array(componentSchema).min(1).max(60),
    relations: z
      .array(z.strictObject({ from: name, to: name, type: z.enum(RELATION_TYPES) }))
      .max(200)
      .default([]),
    concurrency: z
      .array(
        z.strictObject({
          /** "Component" or "Component.method". */
          protects: z.string().trim().min(1).max(161),
          mechanism: z.enum(MECHANISMS)
        })
      )
      .max(30)
      .default([]),
    failures: z
      .array(
        z.strictObject({
          kind: z.enum(FAILURE_KINDS),
          when: sentence,
          strategies: z.array(z.enum(STRATEGIES)).min(1).max(5)
        })
      )
      .max(40)
      .default([])
  })
  .superRefine((design, context) => {
    const report = (path: (string | number)[], message: string) =>
      context.addIssue({ code: "custom", path, message });
    const components = new Map<string, (typeof design.components)[number]>();

    design.components.forEach((component, i) => {
      if (components.has(component.name)) {
        report(["components", i, "name"], `"${component.name}" is defined twice`);
      }
      components.set(component.name, component);
    });

    design.components.forEach((component, i) =>
      component.methods.forEach(({ delegatesTo }, j) => {
        if (delegatesTo && !components.has(delegatesTo)) {
          report(["components", i, "methods", j, "delegatesTo"], `"${delegatesTo}" is not a component`);
        }
        if (delegatesTo === component.name) {
          report(["components", i, "methods", j, "delegatesTo"], "a method cannot delegate to its own component");
        }
      })
    );

    design.relations.forEach(({ from, to }, i) => {
      if (!components.has(from)) report(["relations", i, "from"], `"${from}" is not a component`);
      if (!components.has(to)) report(["relations", i, "to"], `"${to}" is not a component`);
      if (from === to) report(["relations", i], "a component cannot relate to itself");
    });

    design.concurrency.forEach(({ protects }, i) => {
      const [owner = "", method, ...rest] = protects.split(".");
      const component = components.get(owner);
      const known =
        component &&
        rest.length === 0 &&
        (method === undefined || component.methods.some((item) => item.name === method));
      if (!known) report(["concurrency", i, "protects"], `"${protects}" is not a component or a method`);
    });
  });

export type Design = z.output<typeof designSchema>;
export type DesignInput = z.input<typeof designSchema>;
export type Component = Design["components"][number];
export type Method = Component["methods"][number];

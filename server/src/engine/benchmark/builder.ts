import type { DesignInput, FailureKind, Mechanism, Strategy } from "../core/design.js";

/** Short notation, so that a benchmark design can be read at a glance. */

type ComponentInput = DesignInput["components"][number];
type RelationInput = NonNullable<DesignInput["relations"]>[number];

export interface BenchmarkCase {
  id: string;
  problemId: string;
  title: string;
  design: DesignInput;
  /** Rules that a reviewer would raise. Everything else must stay silent. */
  expected: string[];
}

/** Splits at commas, except inside "(a, b)" and "Map<A, B>". */
function split(text: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const [i, char] of [...text].entries()) {
    if (char === "(" || char === "<") depth += 1;
    // The ">" in "park() > SpotAllocator" follows a space and closes nothing.
    if (char === ")" || (char === ">" && text[i - 1] !== " ")) depth -= 1;
    if (char === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

function component(
  kind: ComponentInput["kind"],
  name: string,
  fields: string,
  methods: string
): ComponentInput {
  return {
    name,
    kind,
    fields: split(fields).map((field) => {
      const [fieldName = "", type = ""] = field.split(":").map((part) => part.trim());
      return { name: fieldName, type };
    }),
    // "park(vehicle) > SpotAllocator" is a method that forwards the call.
    methods: split(methods).map((method) => {
      const [signature = "", delegatesTo] = method.split(">").map((part) => part.trim());
      const [methodName = "", params = ""] = signature.replace(")", "").split("(");
      return { name: methodName, params: split(params), ...(delegatesTo ? { delegatesTo } : {}) };
    })
  };
}

export const cls = (name: string, fields = "", methods = "") => component("class", name, fields, methods);
export const iface = (name: string, methods = "") => component("interface", name, "", methods);
export const abs = (name: string, fields = "", methods = "") => component("abstract", name, fields, methods);
export const ext = (name: string) => component("external", name, "", "");

/** "ParkingLot owns ParkingFloor", one per line. */
export const rel = (lines: string): RelationInput[] =>
  lines
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [from, type, to] = line.split(/\s+/);
      return { from, type, to } as RelationInput;
    });

export const guard = (protects: string, mechanism: Mechanism) => ({ protects, mechanism });
export const plan = (kind: FailureKind, when: string, ...strategies: Strategy[]) => ({ kind, when, strategies });

export function design(parts: Omit<DesignInput, "schemaVersion">): DesignInput {
  return { schemaVersion: 1, ...parts };
}

interface Changes {
  deployment?: DesignInput["deployment"];
  /** Names of components to take out, with everything that refers to them. */
  remove?: string[];
  /** Components to add. One with an existing name replaces it. */
  put?: ComponentInput[];
  relate?: string;
  unrelate?: string;
  concurrency?: DesignInput["concurrency"];
  failures?: DesignInput["failures"];
}

/** A copy of a design with a few deliberate changes. */
export function vary(base: DesignInput, changes: Changes): DesignInput {
  const gone = new Set(changes.remove ?? []);
  const replaced = new Set((changes.put ?? []).map(({ name }) => name));
  const cut = new Set(rel(changes.unrelate ?? "").map((item) => JSON.stringify([item.from, item.type, item.to])));

  return {
    ...base,
    deployment: changes.deployment ?? base.deployment,
    components: [
      ...base.components
        .filter(({ name }) => !gone.has(name) && !replaced.has(name))
        .map((item) => ({
          ...item,
          methods: item.methods?.filter(({ delegatesTo }) => !delegatesTo || !gone.has(delegatesTo))
        })),
      ...(changes.put ?? [])
    ],
    relations: [
      ...(base.relations ?? []).filter(
        ({ from, type, to }) => !gone.has(from) && !gone.has(to) && !cut.has(JSON.stringify([from, type, to]))
      ),
      ...rel(changes.relate ?? "")
    ],
    concurrency:
      changes.concurrency ?? (base.concurrency ?? []).filter(({ protects }) => !gone.has(protects.split(".")[0]!)),
    failures: changes.failures ?? base.failures
  };
}

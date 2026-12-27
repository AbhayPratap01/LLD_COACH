import type { Component, FailureKind, Mechanism, Strategy } from "./design.js";
import { isAbstract, type DesignGraph } from "./graph.js";
import type { Certainty, Outcome, Rule, RuleInfo } from "./spec.js";
import { matchesPattern, toWords } from "./words.js";

/**
 * Building blocks for rules. Each one knows how to check a kind of claim. What to check, and
 * why it matters, always comes from the problem.
 */

type Info = Omit<RuleInfo, "category">;

export const passed = (...evidence: string[]): Outcome => ({ status: "passed", evidence });
export const inconclusive = (...evidence: string[]): Outcome => ({ status: "inconclusive", evidence });
export const notApplicable = (...evidence: string[]): Outcome => ({ status: "not-applicable", evidence });
export const failed = (
  message: string,
  evidence: string[] = [],
  certainty: Certainty = "definite"
): Outcome => ({ status: "failed", message, evidence, certainty });

const names = (components: Component[]) => components.map(({ name }) => name);
const call = (component: Component, method: { name: string }) => `${component.name}.${method.name}()`;

/** "Not found" is weaker than "found and wrong" when the design has names we did not recognise. */
function certaintyOfAbsence(graph: DesignGraph): Certainty {
  return graph.components.some((component) => !graph.recognises(component)) ? "possible" : "definite";
}

export function custom(info: RuleInfo, check: (graph: DesignGraph) => Outcome): Rule {
  return { ...info, check };
}

/** The design must contain at least one of these things. */
export function needsConcept(info: Info, category: RuleInfo["category"], ...concepts: string[]): Rule {
  return custom({ ...info, category }, (graph) => {
    const found = graph.withConcept(...concepts);
    return found.length > 0
      ? passed(...names(found))
      : failed(`Nothing in the design stands for ${graph.label(concepts[0]!)}.`, [], certaintyOfAbsence(graph));
  });
}

/** Some component must do this. */
export function needsCapability(info: Info, ...capabilities: string[]): Rule {
  return custom({ ...info, category: "requirements" }, (graph) => {
    const found = graph.providers(...capabilities);
    return found.length > 0
      ? passed(...found.map(({ component, method }) => call(component, method)))
      : failed(`No method was found that can ${graph.label(capabilities[0]!)}.`, [], certaintyOfAbsence(graph));
  });
}

/** These concepts must not do this work themselves. Forwarding the call is allowed. */
export function keepsOut(info: Info, options: { of: string[]; work: string[] }): Rule {
  return custom({ ...info, category: "responsibilities" }, (graph) => {
    const holders = graph.withConcept(...options.of);
    if (holders.length === 0) return inconclusive("The components that this rule is about were not found.");

    const wrong = graph
      .providers(...options.work)
      .filter(({ component, delegated }) => !delegated && holders.includes(component));

    return wrong.length === 0
      ? passed(...names(holders))
      : failed(
          `${[...new Set(wrong.map(({ component }) => component.name))].join(", ")} does work that belongs elsewhere.`,
          wrong.map(({ component, method }) => call(component, method))
        );
  });
}

/** No component may do the work of more than `max` areas itself. */
export function limitsAreas(info: Info, options: { areas: Record<string, string[]>; max: number }): Rule {
  return custom({ ...info, category: "responsibilities" }, (graph) => {
    const crowded: string[] = [];
    let anyWork = false;

    for (const component of graph.components) {
      const areas = Object.entries(options.areas).flatMap(([area, capabilities]) => {
        const own = graph
          .providers(...capabilities)
          .filter((provider) => provider.component === component && !provider.delegated);
        return own.length > 0 ? [`${area} (${own[0]!.method.name})`] : [];
      });
      anyWork ||= areas.length > 0;
      if (areas.length > options.max) crowded.push(`${component.name}: ${areas.join(", ")}`);
    }

    if (crowded.length > 0) {
      return failed("One component does the work of several, so unrelated changes meet in one place.", crowded);
    }
    return anyWork ? passed() : inconclusive("No methods were recognised.");
  });
}

/** One group of concepts must not depend on another. */
export function forbidsDependency(info: Info, options: { from: string[]; to: string[] }): Rule {
  return custom({ ...info, category: "coupling" }, (graph) => {
    const sources = graph.withConcept(...options.from);
    if (sources.length === 0) return inconclusive("The components that this rule is about were not found.");

    const targets = graph.withConcept(...options.to);
    const wrong = graph.dependencies.filter(({ from, to }) => sources.includes(from) && targets.includes(to));

    return wrong.length === 0
      ? passed(...names(sources))
      : failed(
          "A dependency points the wrong way.",
          wrong.map(({ via }) => via)
        );
  });
}

/** Where an abstraction exists for this work, users must depend on it and not on one implementation. */
export function usesAbstraction(info: Info, ...capabilities: string[]): Rule {
  return custom({ ...info, category: "coupling" }, (graph) => {
    const concrete = [...new Set(graph.providers(...capabilities).map(({ component }) => component))]
      .flatMap((component) => (isAbstract(component) ? graph.childrenOf(component) : [component]))
      .filter((component) => !isAbstract(component) && graph.ancestorsOf(component).some(isAbstract));

    if (concrete.length === 0) return notApplicable("There is no abstraction to bypass.");

    const wrong = graph.dependencies.filter(({ from, to, creates }) => {
      // Creating an implementation is the job of a factory or of the start-up code.
      if (creates || !concrete.includes(to)) return false;
      const abstraction = graph.abstractionOf(to);
      return !graph.ancestorsOf(from).includes(abstraction!);
    });

    return wrong.length === 0
      ? passed()
      : failed(
          "A component depends on one implementation although an abstraction exists.",
          wrong.map(({ via, to }) => `${via} (instead of ${graph.abstractionOf(to)!.name})`)
        );
  });
}

/**
 * An external system must be reached through an adapter. A class such as KafkaPublisher, which is
 * named after the system and depends on nothing else, counts as one unless `strict` is set.
 */
export function wrapsExternals(info: Info, options: { strict?: boolean } = {}): Rule {
  return custom({ ...info, category: "coupling" }, (graph) => {
    const links = graph.dependencies.filter(({ to }) => to.kind === "external");
    if (links.length === 0) return notApplicable("The design names no external system.");

    const isWrapper = (from: Component, to: Component) =>
      !options.strict &&
      toWords(to.name).some((word) => toWords(from.name).includes(word)) &&
      graph.dependencies.every((item) => item.from !== from || item.to === to);
    const wrong = links.filter(
      ({ from, to }) => !graph.ancestorsOf(from).some(isAbstract) && !isWrapper(from, to)
    );
    return wrong.length === 0
      ? passed(...links.map(({ via }) => via))
      : failed(
          "A component calls an external system directly.",
          wrong.map(({ via }) => via)
        );
  });
}

/** Different concepts must not inherit from each other: a floor is part of a lot, not a kind of lot. */
export function forbidsInheritanceAcross(info: Info, ...concepts: string[]): Rule {
  return custom({ ...info, category: "abstraction" }, (graph) => {
    const candidates = graph.withConcept(...concepts);
    if (candidates.length === 0) return inconclusive("No known domain components were found.");

    const wrong = candidates.flatMap((component) =>
      graph
        .parentsOf(component, "extends")
        .filter((parent) => {
          const concept = graph.conceptOf(parent);
          return concept !== undefined && concepts.includes(concept) && concept !== graph.conceptOf(component);
        })
        .map((parent) => `${component.name} extends ${parent.name}`)
    );

    return wrong.length === 0
      ? passed()
      : failed("Inheritance connects two things that are not the same kind of thing.", wrong);
  });
}

/** Plain data needs no interface with a single implementation. */
export function forbidsSpeculativeInterface(info: Info, ...concepts: string[]): Rule {
  return custom({ ...info, category: "abstraction" }, (graph) => {
    const candidates = graph.withConcept(...concepts);
    if (candidates.length === 0) return inconclusive("No known domain components were found.");

    const wrong = candidates.filter(
      (component) => component.kind === "interface" && graph.childrenOf(component).length <= 1
    );

    return wrong.length === 0
      ? passed()
      : failed(
          "An interface stands in front of plain data that has one form.",
          wrong.map((component) => `${component.name} has ${graph.childrenOf(component).length} implementation(s)`)
        );
  });
}

/** This behaviour must sit behind a replaceable type, or be driven by data. */
export function needsVariationPoint(
  info: Info,
  options: { work: string[]; concepts?: string[]; dataDriven?: string[] }
): Rule {
  return custom({ ...info, category: "extensibility" }, (graph) => {
    const table = graph.components.filter((component) =>
      (options.dataDriven ?? []).some((pattern) => matchesPattern(pattern, toWords(component.name)))
    );
    if (table.length > 0) return passed(`${names(table).join(", ")} makes this a matter of data.`);

    const family = graph
      .withConcept(...(options.concepts ?? []))
      .filter((component) => isAbstract(component) && graph.childrenOf(component).length > 0);
    if (family.length > 0) return passed(...names(family));

    const providers = graph.providers(...options.work);
    if (providers.length === 0) return inconclusive("The behaviour itself was not found.");

    const replaceable = providers.filter(({ component }) => graph.abstractionOf(component));
    return replaceable.length > 0
      ? passed(...new Set(replaceable.map(({ component }) => graph.abstractionOf(component)!.name)))
      : failed(
          "This behaviour is fixed in a concrete class, so a new variant means editing it.",
          providers.map(({ component, method }) => call(component, method))
        );
  });
}

const PROCESS_LOCAL: Mechanism[] = [
  "concurrent-collection",
  "mutex",
  "per-key-lock",
  "in-memory-atomic"
];

/** A shared resource needs a mechanism that really protects it where the design runs. */
export function needsGuard(
  info: Info,
  options: {
    concepts?: string[];
    work?: string[];
    accepts: Mechanism[];
    /** Mechanisms that look right and are not, with the reason. */
    traps: Partial<Record<Mechanism, string>>;
  }
): Rule {
  return custom({ ...info, category: "concurrency" }, (graph) => {
    const { accepts, traps } = options;
    const controls = guardsFor(graph, options);

    if (controls.length === 0) {
      // A lock on something we cannot identify may well be the right one, so do not accuse.
      const unclear = graph.design.concurrency.filter(({ protects }) =>
        graph.components.some((item) => item.name === protects.split(".")[0] && !graph.recognises(item))
      );
      return unclear.length > 0
        ? inconclusive(...unclear.map(({ protects }) => `${protects} is protected, but its role is not clear.`))
        : failed("Nothing protects this from two callers at once.");
    }

    const problems = controls.map(({ protects, mechanism }) => {
      if (graph.design.deployment === "multi-instance" && PROCESS_LOCAL.includes(mechanism)) {
        return `${protects}: ${mechanism} works inside one process, but the design runs as several.`;
      }
      if (accepts.includes(mechanism)) return "";
      return `${protects}: ${traps[mechanism] ?? `${mechanism} does not protect this.`}`;
    });

    return problems.includes("")
      ? passed(...controls.map(({ protects, mechanism }) => `${protects}: ${mechanism}`))
      : failed("The chosen protection does not hold.", problems);
  });
}

/** Declared controls that protect one of these concepts, or a component that does this work. */
export function guardsFor(graph: DesignGraph, target: { concepts?: string[]; work?: string[] }) {
  const providers = graph.providers(...(target.work ?? []));
  const components = new Set([
    ...graph.withConcept(...(target.concepts ?? [])),
    ...providers.map(({ component }) => component)
  ]);
  return graph.design.concurrency.filter(({ protects }) =>
    [...components].some(({ name }) => name === protects.split(".")[0])
  );
}

export function failuresOf(graph: DesignGraph, ...kinds: FailureKind[]) {
  return graph.design.failures.filter(({ kind }) => kinds.includes(kind));
}

/** The design must say what happens in this situation, and the answer must make sense for it. */
export function needsFailurePlan(
  info: Info,
  options: {
    kinds: FailureKind[];
    accepts: Strategy[];
    traps?: Partial<Record<Strategy, string>>;
    /** Other parts of a design that already deal with this. */
    orElse?: (graph: DesignGraph) => string | undefined;
  }
): Rule {
  return custom({ ...info, category: "failure-handling" }, (graph) => {
    const elsewhere = options.orElse?.(graph);
    if (elsewhere) return passed(elsewhere);

    const plans = failuresOf(graph, ...options.kinds);
    if (plans.length === 0) {
      return failed("The design does not say what happens in this situation.");
    }

    const good = plans.filter(({ strategies }) => strategies.some((item) => options.accepts.includes(item)));
    return good.length > 0
      ? passed(...good.map(({ when, strategies }) => `${when}: ${strategies.join(", ")}`))
      : failed(
          "The chosen strategy does not deal with this situation.",
          plans.map(({ when, strategies }) => {
            const reasons = strategies.map((item) => options.traps?.[item]).filter(Boolean);
            return `${when}: ${strategies.join(", ")}${reasons.length > 0 ? `. ${reasons.join(" ")}` : ""}`;
          })
        );
  });
}

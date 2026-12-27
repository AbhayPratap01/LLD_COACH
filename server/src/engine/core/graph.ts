import type { Component, Design, Method } from "./design.js";
import type { Capability, Concept } from "./spec.js";
import { endsWithPhrase, matchesMethod, toWords } from "./words.js";

export interface Dependency {
  from: Component;
  to: Component;
  /** Where the submission says so, for evidence. */
  via: string;
  creates: boolean;
}

export interface Provider {
  component: Component;
  method: Method;
  /** True when the method hands the work to another component. */
  delegated: boolean;
}

/**
 * A submission, indexed for questions that rules ask. It resolves the learner's names to
 * the problem's concepts and capabilities once, so every rule sees the same reading.
 */
export class DesignGraph {
  readonly dependencies: Dependency[] = [];
  private readonly byName: Map<string, Component>;
  private readonly parents = new Map<string, { component: Component; type: "implements" | "extends" }[]>();
  private readonly conceptByComponent = new Map<string, string>();
  private readonly providersByCapability = new Map<string, Provider[]>();
  private readonly capabilitiesByComponent = new Map<string, string[]>();

  constructor(
    readonly design: Design,
    private readonly concepts: Concept[],
    private readonly capabilities: Capability[]
  ) {
    this.byName = new Map(design.components.map((component) => [component.name, component]));
    this.indexRelations();
    this.resolveConcepts();
    this.resolveCapabilities();
  }

  get components(): Component[] {
    return this.design.components;
  }

  label(id: string): string {
    return [...this.concepts, ...this.capabilities].find((item) => item.id === id)?.label ?? id;
  }

  conceptOf(component: Component): string | undefined {
    return this.conceptByComponent.get(component.name);
  }

  /** Components that stand for any of these concepts. */
  withConcept(...ids: string[]): Component[] {
    return this.components.filter((component) => ids.includes(this.conceptOf(component) ?? ""));
  }

  providers(...ids: string[]): Provider[] {
    return ids.flatMap((id) => this.providersByCapability.get(id) ?? []);
  }

  capabilitiesOf(component: Component): string[] {
    return this.capabilitiesByComponent.get(component.name) ?? [];
  }

  /** False when neither the name nor a method says what the component is for. */
  recognises(component: Component): boolean {
    return (
      component.kind === "enum" ||
      component.kind === "external" ||
      this.conceptOf(component) !== undefined ||
      this.capabilitiesOf(component).length > 0
    );
  }

  parentsOf(component: Component, type?: "implements" | "extends"): Component[] {
    return (this.parents.get(component.name) ?? [])
      .filter((parent) => !type || parent.type === type)
      .map((parent) => parent.component);
  }

  /** Everything above a component. Safe when a design contains an inheritance cycle. */
  ancestorsOf(component: Component): Component[] {
    const found = new Set<Component>();
    const queue = this.parentsOf(component);
    for (let next = queue.shift(); next; next = queue.shift()) {
      if (found.has(next)) continue;
      found.add(next);
      queue.push(...this.parentsOf(next));
    }
    return [...found];
  }

  childrenOf(component: Component): Component[] {
    return this.components.filter((other) => this.parentsOf(other).includes(component));
  }

  /** The replaceable type that a component is or sits behind. */
  abstractionOf(component: Component): Component | undefined {
    return [component, ...this.ancestorsOf(component)].find(isAbstract);
  }

  private indexRelations(): void {
    for (const { from, to, type } of this.design.relations) {
      const source = this.byName.get(from)!;
      const target = this.byName.get(to)!;

      if (type === "implements" || type === "extends") {
        this.parents.set(from, [...(this.parents.get(from) ?? []), { component: target, type }]);
      } else {
        this.addDependency(source, target, `${from} ${type} ${to}`, type === "creates");
      }
    }

    // A field type or a delegated call is a dependency even when no relation line repeats it.
    for (const component of this.components) {
      for (const field of component.fields) {
        for (const typeName of field.type.split(/[^A-Za-z0-9_]+/)) {
          const target = this.byName.get(typeName);
          if (target && target !== component && target.kind !== "enum") {
            this.addDependency(component, target, `${component.name}.${field.name}: ${field.type}`, false);
          }
        }
      }
      for (const method of component.methods) {
        if (method.delegatesTo) {
          this.addDependency(
            component,
            this.byName.get(method.delegatesTo)!,
            `${component.name}.${method.name}() delegates to ${method.delegatesTo}`,
            false
          );
        }
      }
    }
  }

  private addDependency(from: Component, to: Component, via: string, creates: boolean): void {
    const existing = this.dependencies.find((item) => item.from === from && item.to === to);
    if (!existing) this.dependencies.push({ from, to, via, creates });
    // Creating something and also using it is more than creating it.
    else if (existing.creates && !creates) Object.assign(existing, { via, creates });
  }

  private resolveConcepts(): void {
    for (const component of this.components) {
      if (component.kind === "enum") continue;

      let best = { id: "", length: 0 };
      for (const { id, names } of this.concepts) {
        const length = endsWithPhrase(component.name, names);
        if (length > best.length) best = { id, length };
      }
      if (best.length > 0) this.conceptByComponent.set(component.name, best.id);
    }

    // A Sedan is a Vehicle when the design says that it extends Vehicle.
    for (const component of this.components) {
      if (this.conceptOf(component)) continue;
      const inherited = this.ancestorsOf(component).map((item) => this.conceptOf(item)).find(Boolean);
      if (inherited) this.conceptByComponent.set(component.name, inherited);
    }
  }

  private resolveCapabilities(): void {
    for (const { id, methods } of this.capabilities) {
      const found = this.components.flatMap((component) =>
        component.methods
          .filter((method) => methods.some((item) => matchesMethod(item, method.name, component.name)))
          .map((method) => ({ component, method, delegated: false }))
      );

      // A facade often repeats a method without saying that it forwards the call. If it
      // depends on another provider of the same capability, assume that it does.
      const owners = new Set(found.map(({ component }) => component));
      const facades = new Set(
        this.dependencies
          .filter(
            ({ from, to, creates }) =>
              !creates && owners.has(from) && [to, ...this.ancestorsOf(to)].some((item) => item !== from && owners.has(item))
          )
          .map(({ from }) => from)
      );
      for (const provider of found) {
        provider.delegated = Boolean(provider.method.delegatesTo) || facades.has(provider.component);
      }

      this.providersByCapability.set(id, found);
      for (const { name } of owners) {
        this.capabilitiesByComponent.set(name, [...(this.capabilitiesByComponent.get(name) ?? []), id]);
      }
    }
  }
}

export const isAbstract = ({ kind }: Component): boolean => kind === "interface" || kind === "abstract";

/** Words in the names and types of a component's fields. */
export function fieldWords(component: Component): string[] {
  return component.fields.flatMap((field) => [...toWords(field.name), ...toWords(field.type)]);
}

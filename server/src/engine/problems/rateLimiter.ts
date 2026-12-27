import {
  custom,
  failed,
  forbidsDependency,
  forbidsSpeculativeInterface,
  guardsFor,
  keepsOut,
  needsCapability,
  needsConcept,
  needsFailurePlan,
  needsGuard,
  needsVariationPoint,
  notApplicable,
  passed,
  usesAbstraction,
  wrapsExternals
} from "../core/checks.js";
import { fieldWords } from "../core/graph.js";
import type { ProblemSpec } from "../core/spec.js";
import { toWords } from "../core/words.js";

const IDENTITY = ["client", "key", "user", "caller", "id", "tenant", "ip"];
const KEYED = ["map", "dictionary", "dict", "cache", "hashmap", "table"];

export const rateLimiter: ProblemSpec = {
  problemId: "rate-limiter",
  title: "Rate Limiter",
  prefix: "RL",

  functional: [
    { id: "RL-FR1", text: "Limit requests per client" },
    { id: "RL-FR2", text: "Configure limits per client" },
    { id: "RL-FR3", text: "Support token bucket and sliding window algorithms" },
    { id: "RL-FR4", text: "Reject requests over the limit" },
    { id: "RL-FR5", text: "Stay correct under concurrent requests" }
  ],
  nonFunctional: [
    { id: "RL-NFR1", text: "One busy client does not slow the others down" },
    { id: "RL-NFR2", text: "Memory does not grow with every client ever seen" },
    { id: "RL-NFR3", text: "Time-based behaviour can be tested without waiting" },
    { id: "RL-NFR4", text: "The limiter runs inside the process and needs no network call" }
  ],
  invariants: [
    { id: "RL-INV1", text: "A client never gets more than its limit, also when requests arrive together" },
    { id: "RL-INV2", text: "One client's requests never use another client's allowance" },
    {
      id: "RL-INV3",
      text: "A bucket never holds more tokens than its capacity",
      notChecked: "This is a property of the refill arithmetic, so it belongs in unit tests of the code."
    }
  ],
  decisions: [
    { id: "RL-D1", verdict: "valid", text: "Algorithms behind one interface", why: "The caller asks one question, and each algorithm answers it in its own way." },
    { id: "RL-D2", verdict: "valid", text: "A lock per client, or an atomic update of the client's state", why: "Unrelated clients do not wait for each other." },
    { id: "RL-D3", verdict: "valid", text: "Time passed in, as a clock or as an argument", why: "Tests can move time forward at once." },
    { id: "RL-D4", verdict: "invalid", text: "A ConcurrentHashMap as the only protection", why: "Reading the count and writing it back are two calls. Another thread fits between them." },
    { id: "RL-D5", verdict: "invalid", text: "One lock around the whole limiter", why: "It is correct, but every client waits in one queue." },
    { id: "RL-D6", verdict: "invalid", text: "A limiter tied to Redis", why: "The problem asks for an in-process limiter, and each decision would now need the network." },
    { id: "RL-D7", verdict: "invalid", text: "A rule object that makes the decision", why: "Configuration would then hold changing state." }
  ],
  concurrency: [
    { id: "RL-CS1", text: "Two requests from one client compete for the last token" },
    {
      id: "RL-CS2",
      text: "The first two requests of a new client both create its state",
      notChecked: "The format names what is protected, not how state is created."
    }
  ],
  failures: [
    { id: "RL-FS1", text: "Clients that never return leave state behind" },
    { id: "RL-FS2", text: "A client has no configured limit" },
    { id: "RL-FS3", text: "The system clock moves backwards" }
  ],
  extensibility: [{ id: "RL-EX1", text: "Add an algorithm, such as leaky bucket, without editing the caller" }],

  rubric: {
    requirements: 25,
    "domain-model": 10,
    responsibilities: 5,
    coupling: 10,
    abstraction: 5,
    concurrency: 25,
    "failure-handling": 10,
    extensibility: 10
  },
  rubricReason:
    "The class model is small. Correct counting under concurrent requests is the hard part, so it weighs as much as the requirements.",

  concepts: [
    { id: "limiter", label: "the limiter", names: ["limiter", "throttler", "throttle", "limiter service", "throttling service"] },
    { id: "algorithm", label: "a limiting algorithm", names: ["algorithm", "token bucket", "sliding window", "fixed window", "leaky bucket", "sliding window log", "sliding window counter", "limit strategy", "limiting strategy", "limiter strategy", "limiting policy", "throttle policy", "throttling policy", "bucket policy", "window policy"] },
    { id: "rule", label: "a limit rule", names: ["rule", "policy", "quota", "limit", "limit config", "rate config", "client config", "plan"] },
    { id: "state", label: "a client's state", names: ["bucket", "state", "counter", "window", "request log", "client usage", "client data", "client record", "usage"] },
    { id: "clock", label: "a clock", names: ["clock", "ticker", "time source", "time provider"] },
    { id: "store", label: "a state store", names: ["store", "state repository", "bucket registry", "bucket repository"] },
    { id: "client", label: "a client", names: ["client", "client id", "client key"] }
  ],
  capabilities: [
    { id: "decide", label: "decide whether a request is allowed", methods: ["allow", "permit", "try acquire|consume|take", "is|should|can|check allow|allowed|limited|permit|permitted|limit", "acquire|consume|evaluate|admit|check request|token|permit|limit"] },
    { id: "configure", label: "find a client's limit", methods: ["get|find|resolve|load|lookup|for|set|update|configure|register rule|policy|limit|quota|config|plan"] },
    { id: "evict", label: "remove old state", methods: ["evict", "cleanup", "purge", "prune", "sweep", "clean|remove|expire|delete idle|stale|old|expired|inactive|up|bucket|state|client"] }
  ],

  rules: [
    needsCapability(
      { id: "RL-R1", severity: "critical", title: "A request gets a decision", covers: ["RL-FR4"], suggestion: "Add one method, such as allow(clientId), that returns the decision." },
      "decide"
    ),
    custom(
      { id: "RL-R2", category: "requirements", severity: "critical", title: "State is kept per client", covers: ["RL-FR1", "RL-INV2"], suggestion: "Keep one bucket or window for each client, for example in a map from client ID to state." },
      (graph) => {
        const stores = graph.withConcept("store");
        const keyed = graph.components.filter((component) => fieldWords(component).some((word) => KEYED.includes(word)));
        const owned = graph
          .withConcept("state", "algorithm")
          .filter((component) => fieldWords(component).some((word) => word === "client" || word === "key"));
        // allow(clientId) says who is asking, wherever the state is kept.
        const asked = graph
          .providers("decide")
          .filter(({ method }) => method.params.some((item) => toWords(item).some((word) => IDENTITY.includes(word))))
          .map(({ component }) => component);
        const found = [...new Set([...stores, ...keyed, ...owned, ...asked])];
        if (found.length > 0) return passed(...found.map(({ name }) => name));

        return failed(
          "Nothing links the state to a client, so all clients would share one allowance.",
          graph.withConcept("state", "algorithm", "limiter").map(({ name }) => name),
          "possible"
        );
      }
    ),
    custom(
      { id: "RL-R3", category: "requirements", severity: "major", title: "Limits can differ by client", covers: ["RL-FR2"], suggestion: "Add a rule with a limit and a period, and a component that finds the rule for a client." },
      (graph) => {
        const found = [
          ...graph.withConcept("rule").map(({ name }) => name),
          ...graph.providers("configure").map(({ component, method }) => `${component.name}.${method.name}()`)
        ];
        return found.length > 0 ? passed(...found) : failed("The design has no place for a client's limit.");
      }
    ),
    custom(
      { id: "RL-R4", category: "requirements", severity: "major", title: "Both algorithms exist", covers: ["RL-FR3"], suggestion: "Add token bucket and sliding window as two implementations. A fixed window is a different algorithm." },
      (graph) => {
        const has = (word: string) =>
          graph.components.flatMap(({ name, kind, methods }) => {
            if (kind === "enum") return [];
            if (toWords(name).includes(word)) return [name];
            return methods.filter((method) => toWords(method.name).includes(word)).map((method) => `${name}.${method.name}()`);
          });
        const token = has("token");
        const sliding = has("sliding");
        const missing = [...(token.length === 0 ? ["token bucket"] : []), ...(sliding.length === 0 ? ["sliding window"] : [])];
        return missing.length === 0
          ? passed(...token, ...sliding)
          : failed(`Missing: ${missing.join(" and ")}.`, has("window"));
      }
    ),
    needsConcept(
      { id: "RL-M1", severity: "major", title: "The algorithm is a part of its own", covers: ["RL-FR3", "RL-D1"], suggestion: "Separate the algorithm from the code that handles requests." },
      "domain-model",
      "algorithm", "limiter"
    ),
    custom(
      { id: "RL-M2", category: "domain-model", severity: "major", title: "Time can be controlled in tests", covers: ["RL-NFR3", "RL-D3"], suggestion: "Pass in a clock, or pass the current time to the decision method." },
      (graph) => {
        const clocks = graph.withConcept("clock");
        const argument = graph.components.flatMap((component) =>
          component.methods
            .filter(({ params }) => params.some((item) => toWords(item).some((word) => ["now", "time", "timestamp", "clock"].includes(word))))
            .map((method) => `${component.name}.${method.name}()`)
        );
        const found = [...clocks.map(({ name }) => name), ...argument];
        return found.length > 0
          ? passed(...found)
          : failed("Nothing supplies the time, so a test of a one-minute window would have to wait a minute.");
      }
    ),
    keepsOut(
      { id: "RL-S1", severity: "major", title: "Configuration does not make decisions", covers: ["RL-D7"], suggestion: "Keep the rule as plain values, and let the algorithm use them." },
      { of: ["rule", "client", "clock"], work: ["decide"] }
    ),
    wrapsExternals(
      { id: "RL-C1", severity: "major", title: "The limiter needs no network", covers: ["RL-NFR4", "RL-D6"], suggestion: "Keep state in memory. If several instances must share it later, put the store behind an interface." },
      { strict: true }
    ),
    usesAbstraction(
      { id: "RL-C2", severity: "major", title: "Algorithms are used through their abstraction", covers: ["RL-EX1"], suggestion: "Depend on the interface, and let a factory choose the algorithm." },
      "decide"
    ),
    forbidsDependency(
      { id: "RL-C3", severity: "major", title: "Rules and clocks know nothing about the limiter", covers: [], suggestion: "Point the dependency the other way." },
      { from: ["rule", "clock", "client"], to: ["limiter", "algorithm", "store"] }
    ),
    forbidsSpeculativeInterface(
      { id: "RL-A1", severity: "minor", title: "Plain data has no needless interface", covers: [], suggestion: "Use the class directly until a second form really exists." },
      "rule", "state", "client"
    ),
    needsGuard(
      { id: "RL-K1", severity: "critical", title: "Check and update are one step", covers: ["RL-FR5", "RL-INV1", "RL-CS1", "RL-D4"], suggestion: "Lock the client's state while you read and change it, or use one atomic update." },
      {
        concepts: ["limiter", "algorithm", "state", "store"],
        work: ["decide"],
        accepts: ["mutex", "per-key-lock", "in-memory-atomic", "single-consumer", "conditional-update", "optimistic-version", "serializable-transaction", "row-lock", "distributed-lock"],
        traps: {
          none: "two requests can both use the last token.",
          "concurrent-collection": "the map is safe, but reading the count and writing it back are still two steps."
        }
      }
    ),
    custom(
      { id: "RL-K2", category: "concurrency", severity: "minor", title: "Clients do not wait for each other", covers: ["RL-NFR1", "RL-D2", "RL-D5"], suggestion: "Use one lock per client instead of one for the whole limiter." },
      (graph) => {
        const controls = guardsFor(graph, { concepts: ["limiter", "algorithm", "store", "state"], work: ["decide"] });
        const mutexes = controls.filter(({ mechanism }) => mechanism === "mutex");
        if (mutexes.length === 0) return notApplicable("The design uses no single lock.");
        // A lock inside a client's own bucket is already a lock per client.
        const shared = mutexes.filter(({ protects }) => {
          const owner = graph.components.find(({ name }) => name === protects.split(".")[0])!;
          return graph.conceptOf(owner) !== "state";
        });
        return shared.length === 0
          ? passed(...mutexes.map(({ protects }) => `${protects}: one lock per client's state`))
          : failed("One lock serves every client.", shared.map(({ protects }) => `${protects}: mutex`));
      }
    ),
    needsFailurePlan(
      { id: "RL-F1", severity: "major", title: "State of idle clients is removed", covers: ["RL-NFR2", "RL-FS1"], suggestion: "Remove state that has not been used for longer than the window." },
      {
        kinds: ["unused-state"],
        accepts: ["expire-and-release"],
        orElse: (graph) => {
          const evictor = graph.providers("evict")[0];
          return evictor && `${evictor.component.name}.${evictor.method.name}()`;
        }
      }
    ),
    needsFailurePlan(
      { id: "RL-F2", severity: "minor", title: "A client without a rule is handled", covers: ["RL-FS2"], suggestion: "Apply a default limit, and say so." },
      { kinds: ["missing-data"], accepts: ["use-safe-default", "fallback", "fail-closed", "fail-open", "reject-with-error"] }
    ),
    needsFailurePlan(
      { id: "RL-F3", severity: "minor", title: "A clock that moves backwards is handled", covers: ["RL-FS3"], suggestion: "Use a monotonic clock, or treat negative elapsed time as zero." },
      { kinds: ["clock-change"], accepts: ["use-safe-default", "fallback"] }
    ),
    needsVariationPoint(
      { id: "RL-E1", severity: "major", title: "Algorithms can be added", covers: ["RL-EX1", "RL-D1"], suggestion: "Give all algorithms one interface." },
      { work: ["decide"], concepts: ["algorithm"] }
    )
  ]
};


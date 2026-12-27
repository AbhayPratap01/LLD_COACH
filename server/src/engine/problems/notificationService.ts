import {
  custom,
  failed,
  failuresOf,
  forbidsDependency,
  forbidsSpeculativeInterface,
  guardsFor,
  keepsOut,
  limitsAreas,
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
import { fieldWords, type DesignGraph } from "../core/graph.js";
import type { ProblemSpec } from "../core/spec.js";
import { toWords } from "../core/words.js";

const CHANNELS: Record<string, string[]> = {
  email: ["email", "mail"],
  SMS: ["sms", "text"],
  push: ["push"]
};

const CHOICE = ["preferred", "preference", "enabled", "subscribed", "muted", "opt"];

const channelOf = (name: string) =>
  Object.keys(CHANNELS).find((channel) => CHANNELS[channel]!.some((word) => toWords(name).includes(word)));

/** Repeating a message is safe when the design can tell that it was already sent. */
function deduplication(graph: DesignGraph): string[] {
  return [
    ...graph.design.failures
      .filter(({ strategies }) => strategies.includes("idempotency-key"))
      .map(({ when }) => `${when}: idempotency-key`),
    ...graph.providers("dedupe").map(({ component, method }) => `${component.name}.${method.name}()`),
    ...guardsFor(graph, { concepts: ["notification", "delivery"], work: ["dedupe"] })
      .filter(({ mechanism }) => mechanism === "unique-constraint")
      .map(({ protects }) => `${protects}: unique-constraint`)
  ];
}

export const notificationService: ProblemSpec = {
  problemId: "notification-service",
  title: "Notification Service",
  prefix: "NS",

  functional: [
    { id: "NS-FR1", text: "Send email, SMS and push notifications" },
    { id: "NS-FR2", text: "Respect user channel preferences" },
    { id: "NS-FR3", text: "Use message templates" },
    { id: "NS-FR4", text: "Retry failed deliveries" },
    { id: "NS-FR5", text: "Avoid duplicate notifications" },
    { id: "NS-FR6", text: "Add new channels easily" }
  ],
  nonFunctional: [
    { id: "NS-NFR1", text: "A slow provider does not block the application that sends the notification" },
    { id: "NS-NFR2", text: "Support can find out what happened to a message" },
    {
      id: "NS-NFR3",
      text: "Urgent messages overtake bulk messages",
      notChecked: "Priority is one of several valid answers, and the problem statement does not require it."
    }
  ],
  invariants: [
    { id: "NS-INV1", text: "One request reaches a user at most once per channel, as far as the service can tell" },
    { id: "NS-INV2", text: "A channel that the user turned off is never used" },
    { id: "NS-INV3", text: "Every accepted message ends as delivered or as a visible failure" }
  ],
  decisions: [
    { id: "NS-D1", verdict: "valid", text: "One channel interface with an implementation per channel", why: "A new channel is a new class, and nothing else changes." },
    { id: "NS-D2", verdict: "valid", text: "A queue between accepting and delivering", why: "The caller does not wait for a provider, and messages survive a restart." },
    { id: "NS-D3", verdict: "valid", text: "At-least-once delivery with deduplication", why: "Exactly-once delivery to an outside provider cannot be guaranteed." },
    { id: "NS-D4", verdict: "invalid", text: "EmailNotification, SmsNotification and PushNotification as subclasses", why: "It mixes what to say with how to send it. One message on two channels becomes two objects." },
    { id: "NS-D5", verdict: "invalid", text: "A notification that sends itself", why: "The message would depend on providers and credentials." },
    { id: "NS-D6", verdict: "invalid", text: "Retries without deduplication", why: "A timeout does not mean that the message was not sent." },
    { id: "NS-D7", verdict: "invalid", text: "Channels that check preferences", why: "Each new channel would have to repeat the check, and one will forget." }
  ],
  concurrency: [{ id: "NS-CS1", text: "Two workers pick up the same message" }],
  failures: [
    { id: "NS-FS1", text: "A provider is down or slow" },
    { id: "NS-FS2", text: "Every retry has failed" },
    { id: "NS-FS3", text: "The address is invalid, so retrying cannot help" }
  ],
  extensibility: [{ id: "NS-EX1", text: "Add WhatsApp without editing the sending flow" }],

  rubric: {
    requirements: 20,
    "domain-model": 5,
    responsibilities: 15,
    coupling: 15,
    abstraction: 5,
    concurrency: 5,
    "failure-handling": 25,
    extensibility: 10
  },
  rubricReason:
    "Sending is easy; recovering is not. Failure handling carries the most weight, followed by keeping channels independent.",

  concepts: [
    { id: "notification", label: "a notification", names: ["notification", "message", "alert", "notification request", "notification job", "notification event"] },
    { id: "channel", label: "a channel", names: ["channel", "sender", "notifier", "notification channel", "channel handler"] },
    { id: "recipient", label: "a recipient", names: ["user", "recipient", "subscriber"] },
    { id: "preference", label: "user preferences", names: ["preference", "notification setting", "user setting", "subscription", "opt out", "preference store", "preference repository"] },
    { id: "template", label: "a template", names: ["template"] },
    { id: "queue", label: "a queue", names: ["queue", "broker", "message bus", "event bus", "outbox"] },
    { id: "delivery", label: "a delivery record", names: ["delivery", "delivery attempt", "delivery log", "delivery record", "delivery status", "notification log", "notification record"] }
  ],
  capabilities: [
    { id: "send", label: "send a notification", methods: ["send", "deliver", "send|deliver|dispatch notification|message|email|sms|push"] },
    { id: "enqueue", label: "queue a message", methods: ["enqueue", "publish", "queue|schedule|submit notification|message|delivery|job"] },
    { id: "render", label: "fill in a template", methods: ["render", "render|format|fill|compose|build template|message|body|content"] },
    { id: "preference", label: "check a preference", methods: ["is|can|has|get|find|check|filter|resolve preference|opted|subscribed|muted|enabled|setting"] },
    { id: "dedupe", label: "recognise a duplicate", methods: ["dedupe", "deduplicate", "is|has|check|already|mark|find|contain|exist duplicate|sent|processed|seen|idempotency|handled"] },
    { id: "retry", label: "retry a delivery", methods: ["retry", "reschedule", "should|schedule|next retry|backoff|attempt"] },
    { id: "track", label: "record what happened", methods: ["record|save|log|update|track|mark|get status|delivery|attempt|result|failed|delivered"] }
  ],

  rules: [
    custom(
      { id: "NS-R1", category: "requirements", severity: "critical", title: "Email, SMS and push are supported", covers: ["NS-FR1"], suggestion: "Add one implementation of the channel for each of them." },
      (graph) => {
        const found = new Map<string, string>();
        for (const { name, kind } of graph.components) {
          const channel = kind !== "enum" && channelOf(name);
          if (channel && !found.has(channel)) found.set(channel, name);
        }
        const missing = Object.keys(CHANNELS).filter((channel) => !found.has(channel));
        return missing.length === 0
          ? passed(...found.values())
          : failed(`Missing: ${missing.join(", ")}.`, [...found.values()]);
      }
    ),
    needsCapability(
      { id: "NS-R2", severity: "critical", title: "A notification can be sent", covers: ["NS-FR1"], suggestion: "Give each channel a method that sends a message." },
      "send"
    ),
    custom(
      { id: "NS-R3", category: "requirements", severity: "major", title: "Preferences are respected", covers: ["NS-FR2", "NS-INV2"], suggestion: "Store preferences, and check them before a message reaches a channel." },
      (graph) => {
        const found = [
          ...graph.withConcept("preference").map(({ name }) => name),
          ...graph.providers("preference").map(({ component, method }) => `${component.name}.${method.name}()`),
          ...graph
            .withConcept("recipient")
            .filter((user) => fieldWords(user).some((word) => CHOICE.includes(word)))
            .map(({ name }) => `${name} stores a choice`)
        ];
        return found.length > 0 ? passed(...found) : failed("Nothing stores or checks what the user wants to receive.");
      }
    ),
    custom(
      { id: "NS-R4", category: "requirements", severity: "major", title: "Templates are used", covers: ["NS-FR3"], suggestion: "Add a template and a component that fills it in." },
      (graph) => {
        const found = [
          ...graph.withConcept("template").map(({ name }) => name),
          ...graph.providers("render").map(({ component, method }) => `${component.name}.${method.name}()`)
        ];
        return found.length > 0 ? passed(...found) : failed("Nothing turns a template into a message.");
      }
    ),
    custom(
      { id: "NS-R5", category: "requirements", severity: "major", title: "Duplicates are recognised", covers: ["NS-FR5", "NS-INV1", "NS-D3"], suggestion: "Give each request a key, and store the keys that were already handled." },
      (graph) => {
        const found = deduplication(graph);
        return found.length > 0 ? passed(...found) : failed("Nothing recognises a request that was handled before.");
      }
    ),
    custom(
      { id: "NS-M1", category: "domain-model", severity: "major", title: "The result of a delivery is recorded", covers: ["NS-NFR2", "NS-INV3"], suggestion: "Store each attempt with its channel, status and time." },
      (graph) => {
        const records = graph.withConcept("delivery").map(({ name }) => name);
        const status = graph
          .withConcept("notification")
          .filter(({ fields }) => fields.some((field) => toWords(field.name).some((word) => word === "status" || word === "state")))
          .map(({ name }) => `${name}.status`);
        const methods = graph.providers("track").map(({ component, method }) => `${component.name}.${method.name}()`);
        const found = [...records, ...status, ...methods];
        return found.length > 0 ? passed(...found) : failed("No one could tell whether a message arrived.");
      }
    ),
    needsConcept(
      { id: "NS-M2", severity: "minor", title: "A notification is its own object", covers: [], suggestion: "Model the message separately from the way it is sent." },
      "domain-model",
      "notification"
    ),
    keepsOut(
      { id: "NS-S1", severity: "major", title: "Messages do not send themselves", covers: ["NS-D5"], suggestion: "Pass the message to a channel." },
      { of: ["notification", "template", "recipient", "preference"], work: ["send"] }
    ),
    keepsOut(
      { id: "NS-S2", severity: "major", title: "Channels only deliver", covers: ["NS-D7", "NS-INV2"], suggestion: "Check preferences once, before a channel is chosen." },
      { of: ["channel"], work: ["preference"] }
    ),
    limitsAreas(
      { id: "NS-S3", severity: "major", title: "No component does most of the work", covers: [], suggestion: "Keep one service that coordinates, and move templates, preferences, delivery and retries into components that it calls." },
      { areas: { templates: ["render"], preferences: ["preference"], delivery: ["send"], retries: ["retry"] }, max: 2 }
    ),
    wrapsExternals(
      { id: "NS-C1", severity: "major", title: "Providers sit behind a channel", covers: ["NS-FR6"], suggestion: "Let only the implementation of a channel call the provider." }
    ),
    usesAbstraction(
      { id: "NS-C2", severity: "major", title: "Channels are used through their abstraction", covers: ["NS-FR6", "NS-EX1"], suggestion: "Depend on the channel interface, and look the implementation up by type." },
      "send"
    ),
    forbidsDependency(
      { id: "NS-C3", severity: "major", title: "Data does not depend on delivery", covers: ["NS-D5"], suggestion: "Point the dependency the other way: a channel receives a message." },
      { from: ["notification", "template", "recipient", "preference"], to: ["channel", "queue"] }
    ),
    custom(
      { id: "NS-A1", category: "abstraction", severity: "major", title: "Notifications are not subclassed by channel", covers: ["NS-D4"], suggestion: "Use one notification, and make the channel the part that varies." },
      (graph) => {
        const subclasses = graph
          .withConcept("notification")
          .filter((component) => channelOf(component.name) && graph.parentsOf(component).some((parent) => graph.conceptOf(parent) === "notification"));
        return subclasses.length < 2
          ? passed()
          : failed("The message type repeats the list of channels.", subclasses.map(({ name }) => name));
      }
    ),
    forbidsSpeculativeInterface(
      { id: "NS-A2", severity: "minor", title: "Plain data has no needless interface", covers: [], suggestion: "Use the class directly until a second form really exists." },
      "notification", "template", "recipient", "preference", "delivery"
    ),
    needsGuard(
      { id: "NS-K1", severity: "major", title: "Two workers cannot send one message", covers: ["NS-CS1", "NS-INV1"], suggestion: "Let a worker claim a message with one conditional update, or store its key with a unique constraint." },
      {
        concepts: ["notification", "delivery", "queue"],
        work: ["dedupe", "enqueue", "retry", "send", "track"],
        accepts: ["mutex", "per-key-lock", "in-memory-atomic", "single-consumer", "serializable-transaction", "row-lock", "conditional-update", "optimistic-version", "unique-constraint", "distributed-lock"],
        traps: {
          none: "both workers would send it.",
          "concurrent-collection": "checking a key and adding it are two steps unless one call does both.",
          transaction: "at the usual isolation level, both workers can read the message as unsent."
        }
      }
    ),
    needsFailurePlan(
      { id: "NS-F1", severity: "major", title: "A provider failure is handled", covers: ["NS-FR4", "NS-FS1"], suggestion: "Retry with growing delays, and consider a second provider." },
      {
        kinds: ["dependency-failure"],
        accepts: ["retry-with-backoff", "fallback", "queue-for-later"],
        traps: { "retry-immediately": "Repeating at once adds load to a provider that is already in trouble." }
      }
    ),
    needsFailurePlan(
      { id: "NS-F2", severity: "major", title: "Exhausted retries are handled", covers: ["NS-FS2", "NS-INV3"], suggestion: "Move the message to a dead-letter queue where someone can see it." },
      { kinds: ["retries-exhausted"], accepts: ["dead-letter", "manual-override", "fallback"] }
    ),
    custom(
      { id: "NS-F3", category: "failure-handling", severity: "critical", title: "Retries cannot send twice", covers: ["NS-D6", "NS-FR5"], suggestion: "Store a key for each message and channel, and check it before every attempt." },
      (graph) => {
        const retries = graph.design.failures.filter(({ strategies }) =>
          strategies.some((item) => item === "retry-with-backoff" || item === "retry-immediately")
        );
        const methods = graph.providers("retry");
        if (retries.length === 0 && methods.length === 0) return notApplicable("The design does not retry.");

        const found = deduplication(graph);
        return found.length > 0
          ? passed(...found)
          : failed(
              "A timeout can hide a message that was sent, so this retry can send it again.",
              [...retries.map(({ when }) => when), ...methods.map(({ component, method }) => `${component.name}.${method.name}()`)]
            );
      }
    ),
    custom(
      { id: "NS-F4", category: "failure-handling", severity: "major", title: "A slow provider does not block the caller", covers: ["NS-NFR1", "NS-D2"], suggestion: "Accept the message, put it in a queue, and let a worker send it." },
      (graph) => {
        const found = [
          ...graph.withConcept("queue").map(({ name }) => name),
          ...graph.providers("enqueue").map(({ component, method }) => `${component.name}.${method.name}()`)
        ];
        return found.length > 0 ? passed(...found) : failed("Sending happens while the caller waits.");
      }
    ),
    custom(
      { id: "NS-F5", category: "failure-handling", severity: "minor", title: "An invalid address is not retried", covers: ["NS-FS3"], suggestion: "Treat it as a permanent failure and record it." },
      (graph) => {
        const plans = failuresOf(graph, "invalid-input");
        if (plans.length === 0) {
          return failed("The design treats every failure as temporary.");
        }
        const wrong = plans.filter(({ strategies }) => strategies.every((item) => item.startsWith("retry") || item === "ignore"));
        return wrong.length === 0
          ? passed(...plans.map(({ when, strategies }) => `${when}: ${strategies.join(", ")}`))
          : failed("Retrying cannot repair an address.", wrong.map(({ when, strategies }) => `${when}: ${strategies.join(", ")}`));
      }
    ),
    needsVariationPoint(
      { id: "NS-E1", severity: "major", title: "Channels can be added", covers: ["NS-FR6", "NS-EX1", "NS-D1"], suggestion: "Define a channel interface that every channel implements." },
      { work: ["send"], concepts: ["channel"] }
    )
  ]
};

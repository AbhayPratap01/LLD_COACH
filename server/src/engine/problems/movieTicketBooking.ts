import {
  custom,
  failed,
  failuresLike,
  forbidsDependency,
  forbidsInheritanceAcross,
  forbidsSpeculativeInterface,
  guardsFor,
  inconclusive,
  keepsOut,
  limitsAreas,
  needsCapability,
  needsConcept,
  needsFailurePlan,
  needsGuard,
  needsVariationPoint,
  passed,
  usesAbstraction,
  wrapsExternals
} from "../core/checks.js";
import { fieldWords } from "../core/graph.js";
import type { ProblemSpec } from "../core/spec.js";
import { toWords } from "../core/words.js";

const AVAILABILITY = ["status", "state", "booked", "available", "reserved", "locked", "held", "occupied"];
const EXPIRY = ["expire", "expiry", "expiration", "ttl", "until", "deadline", "timeout"];

export const movieTicketBooking: ProblemSpec = {
  problemId: "movie-ticket-booking",
  title: "Movie Ticket Booking",
  prefix: "MB",

  functional: [
    { id: "MB-FR1", text: "Browse movies and shows" },
    { id: "MB-FR2", text: "Show seat availability" },
    { id: "MB-FR3", text: "Hold seats during payment" },
    { id: "MB-FR4", text: "Release seats when a hold expires" },
    { id: "MB-FR5", text: "Prevent double booking" },
    { id: "MB-FR6", text: "Support cancellation and refund" }
  ],
  nonFunctional: [
    { id: "MB-NFR1", text: "Booking stays correct on the deployment that the learner declares" },
    {
      id: "MB-NFR2",
      text: "Seat maps load quickly when a popular show opens",
      notChecked: "This needs load figures and a caching design, which the format does not describe."
    }
  ],
  invariants: [
    { id: "MB-INV1", text: "For one show, a seat belongs to at most one active hold or booking" },
    { id: "MB-INV2", text: "Seat availability belongs to a show, not to the physical seat" },
    { id: "MB-INV3", text: "Every hold ends: it is confirmed, released or expired" },
    { id: "MB-INV4", text: "One payment confirms at most one booking, however often the provider reports it" },
    {
      id: "MB-INV5",
      text: "A group of seats is held completely or not at all",
      notChecked: "The format names a mechanism but not its scope, so partial holds cannot be ruled out."
    }
  ],
  decisions: [
    { id: "MB-D1", verdict: "valid", text: "A record per show and seat, such as ShowSeat", why: "The same chair has a different status at 6 pm and at 9 pm." },
    { id: "MB-D2", verdict: "valid", text: "A hold as its own object, or as a state of ShowSeat with an expiry time", why: "Both make the hold visible and let it end." },
    { id: "MB-D3", verdict: "valid", text: "A database constraint instead of a lock", why: "It holds for every instance and survives a crash." },
    { id: "MB-D4", verdict: "invalid", text: "Status stored on the physical Seat", why: "Booking the seat for one show would block it for all of them." },
    { id: "MB-D5", verdict: "invalid", text: "A lock in process memory on several instances", why: "Each instance has its own lock, so two users can still take one seat." },
    { id: "MB-D6", verdict: "invalid", text: "A booking that charges the card itself", why: "The record would depend on a payment provider, and tests would need one." },
    { id: "MB-D7", verdict: "invalid", text: "Booking code tied to one payment provider", why: "Replacing the provider would mean editing the booking flow." }
  ],
  concurrency: [
    { id: "MB-CS1", text: "Two users choose the same seat at the same moment" },
    {
      id: "MB-CS2",
      text: "A payment succeeds at the moment its hold expires",
      notChecked: "The order of steps is not part of the format. The failure plan MB-F4 covers the result, not the race."
    }
  ],
  failures: [
    { id: "MB-FS1", text: "The user leaves during payment" },
    { id: "MB-FS2", text: "The payment is declined" },
    { id: "MB-FS3", text: "The payment provider reports the same payment twice" },
    { id: "MB-FS4", text: "The payment arrives after the hold has expired" }
  ],
  extensibility: [
    { id: "MB-EX1", text: "Add weekend prices, seat classes or offers" },
    { id: "MB-EX2", text: "Add or replace a payment provider" }
  ],

  rubric: {
    requirements: 20,
    "domain-model": 15,
    responsibilities: 10,
    coupling: 10,
    abstraction: 5,
    concurrency: 20,
    "failure-handling": 15,
    extensibility: 5
  },
  rubricReason:
    "Double booking is the heart of this problem, so the seat model, concurrency and failure handling together make up half of the score.",

  concepts: [
    { id: "movie", label: "a movie", names: ["movie", "film"] },
    { id: "theatre", label: "a cinema", names: ["theatre", "theater", "cinema", "venue", "multiplex"] },
    { id: "screen", label: "a screen", names: ["screen", "hall", "auditorium"] },
    { id: "show", label: "a show", names: ["show", "showtime", "show time", "screening"] },
    { id: "seat", label: "a seat", names: ["seat"] },
    { id: "show-seat", label: "a seat for one show", names: ["show seat", "showtime seat", "screening seat", "seat inventory", "seat availability", "seat allocation", "seat reservation"] },
    { id: "booking", label: "a booking", names: ["booking", "reservation", "order"] },
    { id: "hold", label: "a seat hold", names: ["hold", "lock"] },
    { id: "payment", label: "a payment", names: ["payment"] },
    { id: "user", label: "a user", names: ["user", "customer"] }
  ],
  capabilities: [
    { id: "browse", label: "find shows", methods: ["search|find|list|browse|get movie|film|show|showtime|screening|catalog"] },
    { id: "hold", label: "hold seats", methods: ["hold", "hold|lock|reserve|block seat|ticket"] },
    { id: "release", label: "release seats", methods: ["release|unlock|expire|free seat|hold|lock|reservation"] },
    { id: "confirm", label: "confirm a booking", methods: ["book", "confirm|create|complete|finalize|place|make booking|reservation|order"] },
    { id: "pay", label: "take a payment", methods: ["pay", "charge", "charge|process|capture|authorize|make|initiate|collect payment|card"] },
    { id: "price", label: "calculate the price", methods: ["calculate|compute|quote|determine price|total|amount|cost|fare|pricing"] },
    { id: "cancel", label: "cancel a booking", methods: ["cancel"] },
    { id: "refund", label: "refund a payment", methods: ["refund"] }
  ],

  rules: [
    needsCapability(
      { id: "MB-R1", severity: "major", title: "Shows can be browsed", covers: ["MB-FR1"], suggestion: "Add a component that finds movies and shows." },
      "browse"
    ),
    needsConcept(
      { id: "MB-R2", severity: "major", title: "Seats are part of the model", covers: ["MB-FR2"], suggestion: "Model seats, so that a user can choose one and see whether it is free." },
      "requirements",
      "seat", "show-seat"
    ),
    needsCapability(
      { id: "MB-R3", severity: "critical", title: "Seats are held during payment", covers: ["MB-FR3"], suggestion: "Add a step that holds seats before payment. Otherwise two users can pay for one seat." },
      "hold"
    ),
    needsCapability(
      { id: "MB-R4", severity: "major", title: "A booking can be cancelled", covers: ["MB-FR6"], suggestion: "Add cancellation, which frees the seats and starts the refund." },
      "cancel"
    ),
    needsCapability(
      { id: "MB-R5", severity: "major", title: "A payment can be refunded", covers: ["MB-FR6"], suggestion: "Add a refund to the payment component, and call it when a booking is cancelled." },
      "refund"
    ),
    needsConcept(
      { id: "MB-M1", severity: "major", title: "A show is its own object", covers: ["MB-FR1", "MB-INV2"], suggestion: "Add a show that joins a movie, a screen and a start time." },
      "domain-model",
      "show"
    ),
    custom(
      { id: "MB-M2", category: "domain-model", severity: "critical", title: "Availability belongs to the show", covers: ["MB-INV2", "MB-D4", "MB-FR2"], suggestion: "Move the status to a record for one show and one seat, such as ShowSeat." },
      (graph) => {
        const perShow = graph.withConcept("show-seat");
        if (perShow.length > 0) return passed(...perShow.map(({ name }) => name));

        // A hold or booking that names both the show and the seats also makes it per show.
        const linking = graph.withConcept("hold", "booking").filter((component) => {
          const words = fieldWords(component);
          return words.includes("seat") && (words.includes("show") || words.includes("showtime") || words.includes("screening"));
        });
        const stateful = graph
          .withConcept("seat")
          .flatMap((seat) =>
            seat.fields
              .filter((field) => toWords(field.name).some((word) => AVAILABILITY.includes(word)))
              .map((field) => `${seat.name}.${field.name}`)
          );

        if (stateful.length > 0) {
          return failed("The physical seat stores its status, so booking it for one show blocks every other show.", stateful);
        }
        return linking.length > 0
          ? passed(...linking.map(({ name }) => `${name} records the show and its seats`))
          : inconclusive("The design does not say where availability is stored.");
      }
    ),
    keepsOut(
      { id: "MB-S1", severity: "major", title: "Records do not take payments", covers: ["MB-D6"], suggestion: "Let a payment component charge the card, and give the booking only the result." },
      { of: ["booking", "show", "seat", "show-seat", "movie", "user"], work: ["pay", "refund"] }
    ),
    limitsAreas(
      { id: "MB-S2", severity: "major", title: "No component does most of the work", covers: [], suggestion: "Keep one service that coordinates the flow, and move search, holds, prices and payment into components that it calls." },
      { areas: { search: ["browse"], holds: ["hold"], pricing: ["price"], payment: ["pay", "refund"] }, max: 2 }
    ),
    forbidsDependency(
      { id: "MB-C1", severity: "major", title: "The catalogue does not know about bookings", covers: [], suggestion: "Point the dependency the other way: a booking refers to a show and its seats." },
      { from: ["movie", "screen", "theatre", "seat"], to: ["booking", "payment", "hold"] }
    ),
    wrapsExternals(
      { id: "MB-C2", severity: "major", title: "The payment provider sits behind an adapter", covers: ["MB-D7", "MB-EX2"], suggestion: "Define a payment interface, and let one adapter call the provider." }
    ),
    usesAbstraction(
      { id: "MB-C3", severity: "major", title: "Payment and pricing are used through their abstractions", covers: ["MB-EX1", "MB-EX2"], suggestion: "Depend on the interface, and choose the implementation at start-up." },
      "pay", "price"
    ),
    forbidsInheritanceAcross(
      { id: "MB-A1", severity: "major", title: "Inheritance is not used for links", covers: [], suggestion: "Refer to the other object instead of extending it." },
      "movie", "theatre", "screen", "show", "seat", "booking", "payment", "user"
    ),
    forbidsSpeculativeInterface(
      { id: "MB-A2", severity: "minor", title: "Plain data has no needless interface", covers: [], suggestion: "Use the class directly until a second form really exists." },
      "movie", "theatre", "screen", "show", "booking"
    ),
    needsGuard(
      { id: "MB-K1", severity: "critical", title: "Two users cannot take one seat", covers: ["MB-FR5", "MB-INV1", "MB-CS1", "MB-NFR1", "MB-D5"], suggestion: "Change the seat only if it is still free, in one database step, or add a unique constraint on show and seat." },
      {
        concepts: ["seat", "show-seat", "hold", "booking"],
        work: ["hold", "confirm"],
        accepts: ["mutex", "per-key-lock", "in-memory-atomic", "single-consumer", "serializable-transaction", "row-lock", "conditional-update", "optimistic-version", "unique-constraint", "distributed-lock"],
        traps: {
          none: "both users can see the seat as free.",
          "concurrent-collection": "each call is safe, but another request can act between the check and the update.",
          transaction: "at the usual isolation level, two transactions can both read the seat as free. Add a row lock, a constraint or a condition."
        }
      }
    ),
    needsFailurePlan(
      { id: "MB-F1", severity: "critical", title: "An abandoned hold ends", covers: ["MB-FR4", "MB-INV3", "MB-FS1"], suggestion: "Give each hold an expiry time, and treat an expired hold as free." },
      {
        when: ["abandon|abandoned|leave|close|closed|quit|disconnect", "hold|lock|reservation|payment|checkout expire|expired|timeout|lapse", "never|not pay|paid|finish|complete"],
        accepts: ["expire-and-release"],
        orElse: (graph) => {
          const timed = graph
            .withConcept("hold", "show-seat", "booking")
            .find((component) => fieldWords(component).some((word) => EXPIRY.includes(word)));
          return timed && `${timed.name} has an expiry time`;
        }
      }
    ),
    needsFailurePlan(
      { id: "MB-F2", severity: "major", title: "A declined payment is handled", covers: ["MB-FS2"], suggestion: "Release the seats, or let the user try again while the hold lasts." },
      { when: ["payment|card|charge|provider|gateway fail|failure|failed|decline|declined|error|reject|rejected|unavailable|down"], accepts: ["expire-and-release", "compensate", "reject-with-error", "retry-with-backoff", "fallback"], traps: { "fail-open": "Seats would be given away without payment." } }
    ),
    custom(
      { id: "MB-F3", category: "failure-handling", severity: "major", title: "A repeated payment report is harmless", covers: ["MB-INV4", "MB-FS3"], suggestion: "Store the provider's payment ID with a unique constraint, and ignore a report that was seen before." },
      (graph) => {
        const keyed = graph.design.failures.filter(({ strategies }) => strategies.includes("idempotency-key"));
        if (keyed.length > 0) return passed(...keyed.map(({ when }) => when));

        const unique = guardsFor(graph, { concepts: ["payment"], work: ["pay"] }).filter(
          ({ mechanism }) => mechanism === "unique-constraint"
        );
        if (unique.length > 0) return passed(...unique.map(({ protects }) => `${protects}: unique-constraint`));

        const plans = failuresLike(graph, ["duplicate|twice|repeated|again|double payment|webhook|callback|charge|event"]);
        return failed(
          plans.length > 0 ? "The chosen strategy does not stop a second confirmation." : "Payment providers repeat their messages, and the design does not say what happens then.",
          plans.map(({ when, strategies }) => `${when}: ${strategies.join(", ")}`),
          plans.length === 0 && graph.design.failures.length > 0 ? "possible" : "definite"
        );
      }
    ),
    needsFailurePlan(
      { id: "MB-F4", severity: "minor", title: "A late payment is handled", covers: ["MB-FS4"], suggestion: "Refund the payment if the seats are gone, or confirm it if they are still free." },
      { when: ["late payment", "payment|paid|pay after|late expire|expired|expiry|release|released|hold"], accepts: ["compensate", "reject-with-error", "manual-override"] }
    ),
    needsVariationPoint(
      { id: "MB-E1", severity: "minor", title: "Pricing can vary", covers: ["MB-EX1"], suggestion: "Put pricing behind an interface, or keep prices in a table." },
      { work: ["price"], dataDriven: ["rate|price|fare table|card|config|rule"] }
    ),
    needsVariationPoint(
      { id: "MB-E2", severity: "major", title: "The payment provider can vary", covers: ["MB-EX2", "MB-D7"], suggestion: "Define a payment interface that the booking flow uses." },
      { work: ["pay"] }
    )
  ]
};

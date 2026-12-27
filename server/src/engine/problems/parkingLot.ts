import {
  custom,
  failed,
  forbidsDependency,
  forbidsInheritanceAcross,
  forbidsSpeculativeInterface,
  inconclusive,
  keepsOut,
  limitsAreas,
  needsCapability,
  needsConcept,
  needsFailurePlan,
  needsGuard,
  needsVariationPoint,
  passed,
  usesAbstraction
} from "../core/checks.js";
import { fieldWords } from "../core/graph.js";
import type { ProblemSpec } from "../core/spec.js";

const SIZE_WORDS = ["type", "size", "kind", "category"];

export const parkingLot: ProblemSpec = {
  problemId: "parking-lot",
  title: "Parking Lot",
  prefix: "PL",

  functional: [
    { id: "PL-FR1", text: "Support multiple floors" },
    { id: "PL-FR2", text: "Support different vehicle types" },
    { id: "PL-FR3", text: "Assign appropriate parking spots" },
    { id: "PL-FR4", text: "Generate parking tickets" },
    { id: "PL-FR5", text: "Calculate parking fees" },
    { id: "PL-FR6", text: "Free the spot when the vehicle leaves (implied by FR3)" }
  ],
  nonFunctional: [
    { id: "PL-NFR1", text: "Several entrances can work at the same moment" },
    {
      id: "PL-NFR2",
      text: "Finding a spot stays fast in a large lot",
      notChecked: "Speed depends on data structures and load, which a structural description does not show."
    }
  ],
  invariants: [
    { id: "PL-INV1", text: "A spot holds at most one vehicle" },
    { id: "PL-INV2", text: "A vehicle is only given a spot that it fits" },
    { id: "PL-INV3", text: "A spot becomes free again after its vehicle leaves" },
    {
      id: "PL-INV4",
      text: "A vehicle has at most one open ticket",
      notChecked: "The submission format has no way to state uniqueness rules between objects."
    }
  ],
  decisions: [
    { id: "PL-D1", verdict: "valid", text: "Pricing behind an interface, or as a rate table", why: "Prices change on their own schedule, and both forms allow that without editing the lot." },
    { id: "PL-D2", verdict: "valid", text: "ParkingLot as a facade that forwards calls", why: "One entry point is convenient, and the work still lives elsewhere." },
    { id: "PL-D3", verdict: "valid", text: "Vehicle subclasses, or one Vehicle with a type field", why: "Both represent the types. The choice only matters once behaviour differs." },
    { id: "PL-D4", verdict: "invalid", text: "A vehicle, spot, floor or ticket that calculates the fee", why: "Every price change would then edit a class that records facts." },
    { id: "PL-D5", verdict: "invalid", text: "One class that allocates, issues tickets, prices and takes payment", why: "Four reasons to change meet in one place." },
    { id: "PL-D6", verdict: "invalid", text: "ParkingFloor extends ParkingLot", why: "A floor is part of a lot. Inheritance would give it everything a lot can do." },
    { id: "PL-D7", verdict: "invalid", text: "A vehicle that knows the lot or its floors", why: "The vehicle could then not be reused or tested without a lot." }
  ],
  concurrency: [
    { id: "PL-CS1", text: "Two entrances choose the last free spot at the same moment" }
  ],
  failures: [
    { id: "PL-FS1", text: "The lot, or every suitable spot, is full" },
    { id: "PL-FS2", text: "Payment fails at the exit" },
    { id: "PL-FS3", text: "The driver loses the ticket" }
  ],
  extensibility: [
    { id: "PL-EX1", text: "Add weekend or per-vehicle pricing without editing existing classes" },
    { id: "PL-EX2", text: "Change how a spot is chosen, for example nearest to the exit" }
  ],

  rubric: {
    requirements: 25,
    "domain-model": 10,
    responsibilities: 20,
    coupling: 10,
    abstraction: 5,
    concurrency: 10,
    "failure-handling": 10,
    extensibility: 10
  },
  rubricReason:
    "This problem is mostly about giving each class one job, so requirements and responsibilities carry the most weight.",

  concepts: [
    { id: "lot", label: "the parking lot", names: ["parking lot", "lot", "garage", "car park"] },
    { id: "floor", label: "a floor", names: ["floor", "level", "deck", "storey"] },
    { id: "spot", label: "a parking spot", names: ["spot", "slot", "space", "bay", "stall"] },
    { id: "vehicle", label: "a vehicle", names: ["vehicle", "car", "truck", "motorcycle", "bike", "van"] },
    { id: "ticket", label: "a parking ticket", names: ["ticket", "parking session"] },
    { id: "payment", label: "a payment", names: ["payment", "receipt"] }
  ],
  capabilities: [
    { id: "assign", label: "assign a spot", methods: ["park", "assign|allocate|find|select|choose|reserve|pick|acquire|locate spot|slot|space|bay|stall"] },
    { id: "release", label: "free a spot", methods: ["unpark", "exit", "leave", "vacate", "release|free|vacate|clear spot|slot|space|bay|stall|vehicle"] },
    { id: "issue-ticket", label: "issue a ticket", methods: ["issue|create|generate|print|open ticket|session"] },
    { id: "price", label: "calculate the fee", methods: ["calculate|compute|determine|quote|estimate fee|price|charge|cost|tariff|rate|pricing"] },
    { id: "pay", label: "take a payment", methods: ["pay", "charge|collect|process|settle|capture|take|accept payment|fee"] },
    { id: "check-fit", label: "check that a vehicle fits", methods: ["fit", "can|is fit|park|hold|accept|compatible|suitable|support", "support|accept vehicle|type|size"] }
  ],

  rules: [
    needsConcept(
      { id: "PL-R1", severity: "major", title: "Floors are part of the model", covers: ["PL-FR1"], suggestion: "Add a component for a floor, owned by the lot, that holds its own spots." },
      "requirements",
      "floor"
    ),
    needsConcept(
      { id: "PL-R2", severity: "major", title: "Vehicles are part of the model", covers: ["PL-FR2"], suggestion: "Add a vehicle with a type or size, so a suitable spot can be chosen." },
      "requirements",
      "vehicle"
    ),
    needsCapability(
      { id: "PL-R3", severity: "critical", title: "A spot can be assigned", covers: ["PL-FR3"], suggestion: "Give one component the job of choosing a spot for a vehicle." },
      "assign"
    ),
    needsConcept(
      { id: "PL-R4", severity: "major", title: "Parking produces a ticket", covers: ["PL-FR4"], suggestion: "Add a ticket that records the vehicle, the spot and the entry time." },
      "requirements",
      "ticket"
    ),
    needsCapability(
      { id: "PL-R5", severity: "major", title: "The fee is calculated", covers: ["PL-FR5"], suggestion: "Add a component that turns a ticket and an exit time into a fee." },
      "price"
    ),
    needsCapability(
      { id: "PL-R6", severity: "major", title: "A spot is freed on exit", covers: ["PL-FR6", "PL-INV3"], suggestion: "Add the exit step that frees the spot. Without it, the lot fills up for good." },
      "release"
    ),
    needsConcept(
      { id: "PL-M1", severity: "major", title: "A spot is its own object", covers: ["PL-INV1"], suggestion: "Model each spot, so that its state has one owner." },
      "domain-model",
      "spot"
    ),
    custom(
      { id: "PL-M2", category: "domain-model", severity: "major", title: "Spots and vehicles can be matched by size", covers: ["PL-INV2"], suggestion: "Give the spot a type or size, or a method such as canFit(vehicle)." },
      (graph) => {
        const spots = graph.withConcept("spot");
        const checks = graph.providers("check-fit");
        if (checks.length > 0) return passed(...checks.map(({ component, method }) => `${component.name}.${method.name}()`));
        if (spots.length === 0) return inconclusive("No spot was found.");
        // Subclasses such as CompactSpot express the size too.
        const sized = spots.filter((spot) => fieldWords(spot).some((word) => SIZE_WORDS.includes(word)));
        return sized.length > 0 || spots.length > 1
          ? passed(...spots.map(({ name }) => name))
          : failed("Nothing says which vehicles a spot can take, so a truck could be sent to a bike spot.", spots.map(({ name }) => name));
      }
    ),
    keepsOut(
      { id: "PL-S1", severity: "major", title: "Records do not calculate prices", covers: ["PL-D4"], suggestion: "Move the calculation to a pricing component and pass the ticket to it." },
      { of: ["vehicle", "spot", "floor", "ticket"], work: ["price"] }
    ),
    keepsOut(
      { id: "PL-S2", severity: "major", title: "Vehicles and tickets do not choose spots", covers: ["PL-D7"], suggestion: "Let the lot or an allocator choose. It can see every spot; a vehicle cannot." },
      { of: ["vehicle", "ticket"], work: ["assign"] }
    ),
    limitsAreas(
      { id: "PL-S3", severity: "major", title: "No component does most of the work", covers: ["PL-D5"], suggestion: "Keep the entry point, and move allocation, pricing and payment into components that it calls." },
      { areas: { allocation: ["assign"], tickets: ["issue-ticket"], pricing: ["price"], payment: ["pay"] }, max: 2 }
    ),
    forbidsDependency(
      { id: "PL-C1", severity: "major", title: "Vehicles do not know the building", covers: ["PL-D7"], suggestion: "Remove the reference. The ticket can link the vehicle and the spot." },
      { from: ["vehicle"], to: ["lot", "floor", "payment"] }
    ),
    usesAbstraction(
      { id: "PL-C2", severity: "major", title: "Pricing is used through its abstraction", covers: ["PL-EX1"], suggestion: "Depend on the interface, and choose the implementation at start-up." },
      "price"
    ),
    forbidsInheritanceAcross(
      { id: "PL-A1", severity: "major", title: "Inheritance is not used for containment", covers: ["PL-D6"], suggestion: "Let the outer object own the inner one instead." },
      "lot", "floor", "spot", "vehicle", "ticket", "payment"
    ),
    forbidsSpeculativeInterface(
      { id: "PL-A2", severity: "minor", title: "Plain data has no needless interface", covers: [], suggestion: "Use the class directly until a second form really exists." },
      "lot", "floor", "ticket"
    ),
    needsGuard(
      { id: "PL-K1", severity: "critical", title: "Two entrances cannot take one spot", covers: ["PL-INV1", "PL-CS1", "PL-NFR1"], suggestion: "Make 'check that it is free, then take it' one step: lock the allocator, or update the spot only if it is still free." },
      {
        concepts: ["spot"],
        work: ["assign"],
        accepts: ["mutex", "per-key-lock", "in-memory-atomic", "single-consumer", "serializable-transaction", "row-lock", "conditional-update", "optimistic-version", "unique-constraint", "distributed-lock"],
        traps: {
          none: "two entrances can both see the spot as free.",
          "concurrent-collection": "each call is safe, but another thread can act between the check and the update.",
          transaction: "at the usual isolation level, two transactions can both read the spot as free."
        }
      }
    ),
    needsFailurePlan(
      { id: "PL-F1", severity: "major", title: "A full lot is handled", covers: ["PL-FS1"], suggestion: "Refuse entry with a clear result, or offer a waiting list." },
      { when: ["full", "no|none|unavailable spot|slot|space|bay|capacity|room", "spot|slot|space|bay unavailable|exhausted|taken|occupied"], accepts: ["reject-with-error", "queue-for-later", "fallback"] }
    ),
    needsFailurePlan(
      { id: "PL-F2", severity: "major", title: "A failed payment is handled", covers: ["PL-FS2"], suggestion: "Keep the ticket open and allow another try or another way to pay." },
      { when: ["payment|card|charge|transaction|pay fail|failure|failed|decline|declined|error|unavailable|down|timeout|reject|rejected"], accepts: ["retry-with-backoff", "reject-with-error", "fallback", "manual-override"], traps: { "retry-immediately": "Repeating a declined payment at once rarely helps and can charge twice.", "fail-open": "Every car would leave without paying." } }
    ),
    needsFailurePlan(
      { id: "PL-F3", severity: "minor", title: "A lost ticket is handled", covers: ["PL-FS3"], suggestion: "Look the vehicle up by its number plate, or charge a fixed fee through staff." },
      { when: ["lost|lose|loses|missing|damaged|unreadable ticket"], accepts: ["manual-override", "fallback", "use-safe-default"] }
    ),
    needsVariationPoint(
      { id: "PL-E1", severity: "major", title: "Pricing can vary", covers: ["PL-EX1"], suggestion: "Put pricing behind an interface, or keep prices in a rate table." },
      { work: ["price"], dataDriven: ["rate|price|tariff|fee table|card|config|plan"] }
    ),
    needsVariationPoint(
      { id: "PL-E2", severity: "minor", title: "Spot selection can vary", covers: ["PL-EX2"], suggestion: "Put the choice of spot behind an interface if more than one policy is likely." },
      { work: ["assign"] }
    )
  ]
};

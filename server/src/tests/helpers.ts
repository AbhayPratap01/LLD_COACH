import { EVALUATION_RUBRIC } from "../evaluators/Rubric.js";

export const LEARNER = "11111111-1111-4111-8111-111111111111";
export const OTHER_LEARNER = "22222222-2222-4222-8222-222222222222";

export const DESIGN = {
  assumptions: "The lot has multiple floors and one vehicle takes one parking spot.",
  classes:
    "class ParkingLot\nclass ParkingFloor\nclass ParkingSpot\nclass Vehicle\nclass ParkingTicket\ninterface FeeStrategy",
  relationships:
    "ParkingLot contains ParkingFloor\nParkingFloor contains ParkingSpot\nParkingTicket references Vehicle\nParkingLot uses FeeStrategy",
  reasoning: "Fees sit behind an interface because pricing rules change on their own. ".repeat(4)
};

export function aiResponse(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    criteria: EVALUATION_RUBRIC.map(({ name, weight }) => ({
      name,
      score: weight - 1,
      evidence: "Evidence",
      concern: "",
      suggestion: ""
    })),
    strengths: ["Clear classes"],
    improvements: ["Discuss a full lot"],
    summary: "Solid design.",
    confidence: 0.8,
    ...overrides
  });
}

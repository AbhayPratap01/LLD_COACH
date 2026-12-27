import { cls, iface, vary } from "../../engine/benchmark/builder.js";
import { DEVELOPMENT_CASES } from "../../engine/benchmark/development.js";
import type { DesignInput } from "../../engine/core/design.js";

type Changes = Parameters<typeof vary>[1];

const broken = (rule: string, base: string, changes: Changes): { rule: string; problemId: string; design: DesignInput } => {
  const { problemId, design } = DEVELOPMENT_CASES.find(({ id }) => id === base)!;
  return { rule, problemId, design: vary(design, changes) };
};

/** One golden design with one fault, for each rule that no benchmark design triggers. */
export const VIOLATIONS = [
  broken("PL-R2", "PL-01", { remove: ["Vehicle"] }),
  broken("PL-R3", "PL-01", { remove: ["SpotAllocator", "NearestSpotAllocator"], put: [cls("ParkingSpot", "id, type: SpotType", "vacate()")] }),
  broken("PL-R4", "PL-01", { remove: ["ParkingTicket"] }),
  broken("PL-R5", "PL-01", { remove: ["FeeStrategy", "HourlyFeeStrategy"] }),
  broken("PL-M1", "PL-01", { remove: ["ParkingSpot"] }),
  broken("PL-S2", "PL-01", { put: [cls("Vehicle", "plate, type: VehicleType", "findSpot(floors)")] }),
  broken("PL-A2", "PL-01", { put: [iface("ParkingFloor")] }),

  broken("MB-R1", "MB-01", { remove: ["CatalogService"] }),
  broken("MB-R2", "MB-01", { remove: ["Seat", "ShowSeat"] }),
  broken("MB-M1", "MB-01", { remove: ["Show"] }),
  broken("MB-S2", "MB-01", {
    remove: ["SeatHoldService", "PricingPolicy", "WeekendPricing", "CatalogService"],
    put: [cls("BookingService", "", "searchShows(city), holdSeats(show), calculatePrice(show), cancelBooking(id)")]
  }),
  broken("MB-C3", "MB-01", { unrelate: "BookingService uses PricingPolicy", relate: "BookingService uses WeekendPricing" }),
  broken("MB-A2", "MB-01", { put: [iface("Movie")] }),

  broken("RL-R1", "RL-01", {
    put: [
      cls("RateLimiter", "states: Map<ClientId, ClientState>", "evictIdleClients()"),
      iface("RateLimitAlgorithm", "refill(state)"),
      cls("TokenBucketAlgorithm", "", "refill(state)"),
      cls("SlidingWindowAlgorithm", "", "refill(state)")
    ]
  }),
  broken("RL-R2", "RL-05", { put: [cls("RateLimiter", "count, limit, windowStart", "isAllowed()")] }),
  broken("RL-M1", "RL-01", { remove: ["RateLimiter", "RateLimitAlgorithm", "TokenBucketAlgorithm", "SlidingWindowAlgorithm"] }),
  broken("RL-C3", "RL-01", { put: [cls("LimitRule", "limit, period, limiter: RateLimiter")] }),
  broken("RL-A1", "RL-01", { put: [iface("LimitRule")] }),

  broken("NS-R2", "NS-01", {
    put: [
      iface("NotificationChannel", "configure(options)"),
      cls("EmailChannel", "", "configure(options)"),
      cls("SmsChannel", "", "configure(options)"),
      cls("PushChannel", "", "configure(options)")
    ]
  }),
  broken("NS-R3", "NS-01", { remove: ["UserPreference", "PreferenceService"] }),
  broken("NS-M2", "NS-01", { remove: ["Notification"] }),
  broken("NS-A2", "NS-01", { put: [iface("Template")] })
];

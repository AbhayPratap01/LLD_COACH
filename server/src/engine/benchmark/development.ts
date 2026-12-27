import { abs, cls, design, ext, guard, iface, plan, rel, vary, type BenchmarkCase } from "./builder.js";
import { DEVELOPMENT_ROUND_2 } from "./developmentRound2.js";

/**
 * Designs that were used while the rules were written. Results on them show that the rules do
 * what was intended. They do not show how the rules behave on designs they have never seen.
 */

/* Parking lot */

const lotLayered = design({
  deployment: "single-process",
  components: [
    cls("ParkingLot", "floors: List<ParkingFloor>", "park(vehicle) > SpotAllocator, exit(ticket)"),
    cls("ParkingFloor", "level, spots: List<ParkingSpot>"),
    cls("ParkingSpot", "id, type: SpotType, status", "canFit(vehicle), occupy(vehicle), vacate()"),
    cls("Vehicle", "plate, type: VehicleType"),
    cls("ParkingTicket", "id, vehicle: Vehicle, spot: ParkingSpot, entryTime, exitTime"),
    cls("TicketService", "", "issueTicket(vehicle, spot), closeTicket(ticket)"),
    iface("SpotAllocator", "allocateSpot(vehicle)"),
    cls("NearestSpotAllocator", "", "allocateSpot(vehicle)"),
    iface("FeeStrategy", "calculateFee(ticket, exitTime)"),
    cls("HourlyFeeStrategy", "", "calculateFee(ticket, exitTime)"),
    cls("PaymentService", "", "pay(ticket, amount)")
  ],
  relations: rel(`
    ParkingLot owns ParkingFloor
    ParkingFloor owns ParkingSpot
    ParkingLot uses SpotAllocator
    ParkingLot uses TicketService
    ParkingLot uses FeeStrategy
    ParkingLot uses PaymentService
    TicketService creates ParkingTicket
    NearestSpotAllocator implements SpotAllocator
    HourlyFeeStrategy implements FeeStrategy
  `),
  concurrency: [guard("ParkingSpot", "in-memory-atomic")],
  failures: [
    plan("capacity-exhausted", "The lot is full", "reject-with-error"),
    plan("dependency-failure", "Card payment fails at the exit", "fallback", "manual-override"),
    plan("missing-data", "The driver lost the ticket", "manual-override")
  ]
});

const lotCompact = design({
  deployment: "multi-instance",
  components: [
    cls("Garage", "levels: List<Level>"),
    cls("Level", "number"),
    abs("Slot", "number", "fits(car)"),
    cls("CompactSlot"),
    cls("LargeSlot"),
    abs("Vehicle", "plate"),
    cls("Car"),
    cls("Truck"),
    cls("Ticket", "plate, slotNumber, enteredAt"),
    cls("EntryGate", "", "admit(vehicle), printTicket(vehicle)"),
    cls("SlotFinder", "", "findSlot(vehicle)"),
    cls("ExitGate", "", "releaseSlot(ticket)"),
    cls("RateTable", "ratesByType"),
    cls("FeeCalculator", "table: RateTable", "calculate(ticket)"),
    cls("Cashier", "", "collectPayment(ticket)")
  ],
  relations: rel(`
    Garage owns Level
    Level owns Slot
    CompactSlot extends Slot
    LargeSlot extends Slot
    Car extends Vehicle
    Truck extends Vehicle
    EntryGate uses SlotFinder
    EntryGate creates Ticket
    ExitGate uses FeeCalculator
    ExitGate uses Cashier
    SlotFinder uses Garage
  `),
  concurrency: [guard("Slot", "conditional-update")],
  failures: [
    plan("capacity-exhausted", "No free slot for this vehicle", "reject-with-error"),
    plan("dependency-failure", "Payment declined", "retry-with-backoff", "manual-override"),
    plan("missing-data", "Missing ticket", "use-safe-default")
  ]
});

const parkingLotCases: Omit<BenchmarkCase, "problemId">[] = [
  { id: "PL-01", title: "Golden: layered design with strategies", design: lotLayered, expected: [] },
  {
    id: "PL-02",
    title: "Golden: compact design with a rate table and a database update",
    design: lotCompact,
    // The allocation policy is fixed in SlotFinder. That is acceptable, but worth a remark.
    expected: ["PL-E2"]
  },
  {
    id: "PL-03",
    title: "ParkingLot does everything",
    design: design({
      deployment: "single-process",
      components: [
        cls("ParkingLot", "floors: List<Floor>, vehicles", "findSpot(vehicle), releaseSpot(ticket), generateTicket(vehicle), calculateFee(ticket), processPayment(ticket)"),
        cls("Floor", "spots: List<Spot>"),
        cls("Spot", "size, occupied"),
        cls("Vehicle", "size"),
        cls("Ticket", "entryTime")
      ],
      relations: rel("ParkingLot owns Floor\nFloor owns Spot\nParkingLot creates Ticket"),
      concurrency: [],
      failures: [plan("capacity-exhausted", "Lot is full", "reject-with-error")]
    }),
    expected: ["PL-S3", "PL-K1", "PL-F2", "PL-F3", "PL-E1", "PL-E2"]
  },
  {
    id: "PL-04",
    title: "The vehicle calculates its fee and knows the lot",
    design: vary(lotLayered, {
      remove: ["FeeStrategy", "HourlyFeeStrategy"],
      put: [cls("Vehicle", "plate, type: VehicleType, lot: ParkingLot", "calculateFee(hours)")]
    }),
    expected: ["PL-S1", "PL-C1", "PL-E1"]
  },
  {
    id: "PL-05",
    title: "Inheritance used for containment, and one floor only",
    design: vary(lotLayered, {
      remove: ["ParkingFloor"],
      put: [cls("ParkingLot", "spots: List<ParkingSpot>", "park(vehicle) > SpotAllocator, exit(ticket)")],
      relate: "ParkingSpot extends ParkingLot"
    }),
    expected: ["PL-R1", "PL-A1"]
  },
  {
    id: "PL-06",
    title: "Thread-safe list as the only protection, no exit step",
    design: vary(lotLayered, {
      put: [
        cls("ParkingLot", "floors: List<ParkingFloor>", "park(vehicle) > SpotAllocator"),
        cls("ParkingSpot", "id, type: SpotType, status", "canFit(vehicle), occupy(vehicle)")
      ],
      concurrency: [guard("ParkingSpot", "concurrent-collection")]
    }),
    expected: ["PL-R6", "PL-K1"]
  },
  {
    id: "PL-07",
    title: "Lot tied to hourly pricing, failures ignored",
    design: vary(lotLayered, {
      unrelate: "ParkingLot uses FeeStrategy",
      relate: "ParkingLot uses HourlyFeeStrategy",
      failures: [plan("capacity-exhausted", "The lot is full", "ignore"), plan("dependency-failure", "Payment fails", "fail-open")]
    }),
    expected: ["PL-C2", "PL-F1", "PL-F2", "PL-F3"]
  }
];

/* Movie ticket booking */

const bookingLayered = design({
  deployment: "multi-instance",
  components: [
    cls("Movie", "title, duration"),
    cls("Theatre", "name, screens: List<Screen>"),
    cls("Screen", "number, seats: List<Seat>"),
    cls("Seat", "row, number, class"),
    cls("Show", "movie: Movie, screen: Screen, startTime"),
    cls("ShowSeat", "show: Show, seat: Seat, status"),
    cls("SeatHold", "showSeats: List<ShowSeat>, userId, expiresAt"),
    cls("Booking", "showId, seatIds, status, paymentId"),
    cls("CatalogService", "", "searchMovies(city), listShows(movie)"),
    cls("SeatHoldService", "", "holdSeats(show, seats, user), releaseHold(hold)"),
    cls("BookingService", "", "createBooking(hold), cancelBooking(booking)"),
    iface("PricingPolicy", "calculatePrice(showSeats)"),
    cls("WeekendPricing", "", "calculatePrice(showSeats)"),
    iface("PaymentGateway", "charge(amount), refund(paymentId)"),
    cls("StripeGateway", "", "charge(amount), refund(paymentId)"),
    ext("Stripe")
  ],
  relations: rel(`
    BookingService uses SeatHoldService
    BookingService uses PricingPolicy
    BookingService uses PaymentGateway
    BookingService creates Booking
    SeatHoldService creates SeatHold
    WeekendPricing implements PricingPolicy
    StripeGateway implements PaymentGateway
    StripeGateway uses Stripe
  `),
  concurrency: [guard("ShowSeat", "conditional-update")],
  failures: [
    plan("abandoned", "The user abandons the payment page", "expire-and-release"),
    plan("dependency-failure", "The payment is declined", "expire-and-release"),
    plan("duplicate-event", "The provider sends the same callback twice", "idempotency-key"),
    plan("late-event", "Payment succeeds after the hold expired", "compensate")
  ]
});

const bookingConstraint = design({
  deployment: "multi-instance",
  components: [
    cls("Film", "title"),
    cls("Cinema", "city"),
    cls("Hall", "name"),
    cls("Seat", "label"),
    cls("Screening", "film: Film, hall: Hall, startsAt"),
    cls("SeatReservation", "screeningId, seatId, state, heldUntil"),
    cls("Order", "reservations: List<SeatReservation>, total"),
    cls("ScreeningCatalog", "", "findScreenings(film, city)"),
    cls("ReservationService", "", "reserveSeats(screening, seats), expireReservations()"),
    cls("OrderService", "", "placeOrder(user), cancelOrder(order), pay(order) > PaymentProvider"),
    cls("PriceTable", "pricesByClass"),
    cls("PriceCalculator", "table: PriceTable", "computeTotal(order)"),
    iface("PaymentProvider", "capturePayment(order), refund(order)"),
    cls("CardPaymentProvider", "", "capturePayment(order), refund(order)")
  ],
  relations: rel(`
    Cinema owns Hall
    Hall owns Seat
    OrderService uses ReservationService
    OrderService uses PriceCalculator
    OrderService uses PaymentProvider
    CardPaymentProvider implements PaymentProvider
  `),
  concurrency: [guard("SeatReservation", "unique-constraint")],
  failures: [
    plan("dependency-failure", "Card charge fails", "compensate"),
    plan("duplicate-event", "Duplicate payment event", "idempotency-key"),
    plan("late-event", "Late payment", "compensate")
  ]
});

const movieCases: Omit<BenchmarkCase, "problemId">[] = [
  { id: "MB-01", title: "Golden: holds with expiry and a conditional update", design: bookingLayered, expected: [] },
  { id: "MB-02", title: "Golden: unique constraint and a price table", design: bookingConstraint, expected: [] },
  {
    id: "MB-03",
    title: "Status on the physical seat",
    design: vary(bookingLayered, {
      remove: ["ShowSeat"],
      put: [
        cls("Seat", "row, number, status, bookedBy", "book()"),
        cls("SeatHold", "seats: List<Seat>, userId, expiresAt")
      ],
      concurrency: [guard("Seat", "conditional-update")]
    }),
    expected: ["MB-M2"]
  },
  {
    id: "MB-04",
    title: "A mutex on several instances, and a hold that never ends",
    design: vary(bookingLayered, {
      put: [cls("SeatHold", "showSeats: List<ShowSeat>, userId")],
      concurrency: [guard("SeatHoldService", "mutex")],
      failures: [
        plan("dependency-failure", "The payment is declined", "reject-with-error"),
        plan("duplicate-event", "The provider sends the same callback twice", "idempotency-key"),
        plan("late-event", "Payment arrives late", "compensate")
      ]
    }),
    expected: ["MB-K1", "MB-F1"]
  },
  {
    id: "MB-05",
    title: "The booking charges Stripe itself",
    design: vary(bookingLayered, {
      remove: ["PaymentGateway", "StripeGateway"],
      put: [cls("Booking", "showId, seatIds, status", "pay(card), refund()")],
      relate: "Booking uses Stripe"
    }),
    expected: ["MB-S1", "MB-C2", "MB-E2"]
  },
  {
    id: "MB-06",
    title: "No hold, no cancellation, plain transaction",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("Movie", "title"),
        cls("Show", "movie: Movie, startTime"),
        cls("ShowSeat", "showId, seatNumber, status"),
        cls("Booking", "showId, seats, userId"),
        cls("MovieService", "", "searchMovies(name)"),
        cls("BookingService", "", "createBooking(show, seats)"),
        cls("PaymentService", "", "makePayment(booking)")
      ],
      relations: rel("BookingService uses PaymentService\nBookingService creates Booking"),
      concurrency: [guard("BookingService.createBooking", "transaction")],
      failures: [plan("dependency-failure", "Payment failed", "ignore")]
    }),
    expected: ["MB-R3", "MB-R4", "MB-R5", "MB-K1", "MB-F1", "MB-F2", "MB-F3", "MB-F4", "MB-E2"]
  },
  {
    id: "MB-07",
    title: "Catalogue linked to bookings, booking extends payment",
    design: vary(bookingLayered, {
      put: [cls("Seat", "row, number, class, booking: Booking"), cls("Payment", "amount")],
      relate: "Booking extends Payment",
      failures: [
        plan("abandoned", "The user abandons the payment page", "expire-and-release"),
        plan("dependency-failure", "The payment is declined", "expire-and-release")
      ]
    }),
    expected: ["MB-C1", "MB-A1", "MB-F3", "MB-F4"]
  }
];

/* Rate limiter */

const limiterStrategy = design({
  deployment: "single-process",
  components: [
    cls("RateLimiter", "states: Map<ClientId, ClientState>, rules: RuleProvider", "allow(clientId) > RateLimitAlgorithm, evictIdleClients()"),
    iface("RateLimitAlgorithm", "tryAcquire(state, rule, now)"),
    cls("TokenBucketAlgorithm", "", "tryAcquire(state, rule, now)"),
    cls("SlidingWindowAlgorithm", "", "tryAcquire(state, rule, now)"),
    cls("ClientState", "tokens, lastRefill"),
    cls("LimitRule", "limit, period, algorithm"),
    iface("RuleProvider", "ruleFor(clientId)"),
    cls("InMemoryRuleProvider", "rules", "ruleFor(clientId)"),
    iface("Clock", "now()"),
    cls("SystemClock", "", "now()")
  ],
  relations: rel(`
    RateLimiter uses RateLimitAlgorithm
    RateLimiter uses Clock
    TokenBucketAlgorithm implements RateLimitAlgorithm
    SlidingWindowAlgorithm implements RateLimitAlgorithm
    InMemoryRuleProvider implements RuleProvider
    SystemClock implements Clock
  `),
  concurrency: [guard("ClientState", "per-key-lock")],
  failures: [
    plan("missing-data", "A client has no rule", "use-safe-default"),
    plan("clock-change", "The clock jumps backwards", "use-safe-default"),
    plan("unused-state", "Idle clients fill the memory", "expire-and-release")
  ]
});

const limiterPerClient = design({
  deployment: "single-process",
  components: [
    iface("RateLimiter", "tryConsume(timestamp)"),
    cls("TokenBucketLimiter", "capacity, tokens, refilledAt", "tryConsume(timestamp)"),
    cls("SlidingWindowLimiter", "timestamps, maxRequests", "tryConsume(timestamp)"),
    cls("LimiterRegistry", "limiters: Map<String, RateLimiter>", "limiterFor(clientKey), removeStale()"),
    cls("LimiterFactory", "", "create(plan)"),
    cls("Plan", "maxRequests, seconds, kind")
  ],
  relations: rel(`
    TokenBucketLimiter implements RateLimiter
    SlidingWindowLimiter implements RateLimiter
    LimiterRegistry uses LimiterFactory
    LimiterFactory creates TokenBucketLimiter
    LimiterFactory creates SlidingWindowLimiter
    LimiterFactory uses Plan
  `),
  concurrency: [guard("RateLimiter", "in-memory-atomic")],
  failures: [plan("missing-data", "Unknown client", "fallback"), plan("clock-change", "Time goes backwards", "use-safe-default")]
});

const rateLimiterCases: Omit<BenchmarkCase, "problemId">[] = [
  { id: "RL-01", title: "Golden: one limiter with algorithm strategies", design: limiterStrategy, expected: [] },
  { id: "RL-02", title: "Golden: one limiter object per client", design: limiterPerClient, expected: [] },
  {
    id: "RL-03",
    title: "ConcurrentHashMap as the only protection",
    design: vary(limiterStrategy, { concurrency: [guard("RateLimiter", "concurrent-collection")] }),
    expected: ["RL-K1"]
  },
  {
    id: "RL-04",
    title: "One lock for all clients, memory never freed",
    design: vary(limiterStrategy, {
      put: [cls("RateLimiter", "states: Map<ClientId, ClientState>, rules: RuleProvider", "allow(clientId) > RateLimitAlgorithm")],
      concurrency: [guard("RateLimiter", "mutex")],
      failures: [plan("missing-data", "A client has no rule", "use-safe-default"), plan("clock-change", "The clock jumps backwards", "use-safe-default")]
    }),
    expected: ["RL-K2", "RL-F1"]
  },
  {
    id: "RL-05",
    title: "One class with a fixed window and the system time",
    design: design({
      deployment: "single-process",
      components: [cls("RateLimiter", "counts: HashMap<String, Integer>, limit, windowStart", "isAllowed(clientId)")],
      concurrency: [],
      failures: []
    }),
    expected: ["RL-R3", "RL-R4", "RL-M2", "RL-K1", "RL-F1", "RL-F2", "RL-F3", "RL-E1"]
  },
  {
    id: "RL-06",
    title: "Limiter calls Redis directly",
    design: vary(limiterStrategy, { put: [ext("Redis")], relate: "RateLimiter uses Redis" }),
    expected: ["RL-C1"]
  },
  {
    id: "RL-07",
    title: "The rule decides, and the limiter knows one algorithm",
    design: vary(limiterStrategy, {
      put: [
        cls("LimitRule", "limit, period, used", "isAllowed()"),
        cls("RateLimiter", "states: Map<ClientId, ClientState>, rules: RuleProvider", "allow(clientId) > TokenBucketAlgorithm, evictIdleClients()")
      ],
      unrelate: "RateLimiter uses RateLimitAlgorithm"
    }),
    expected: ["RL-S1", "RL-C2"]
  }
];

/* Notification service */

const notifyQueue = design({
  deployment: "multi-instance",
  components: [
    cls("NotificationService", "", "submit(request) > NotificationQueue"),
    cls("Notification", "id, userId, templateId, data"),
    cls("Template", "id, body"),
    cls("TemplateRenderer", "", "render(template, data)"),
    cls("UserPreference", "userId, channel, enabled"),
    cls("PreferenceService", "", "getPreferences(userId)"),
    cls("NotificationQueue", "", "enqueue(notification)"),
    cls("DeliveryWorker", "", "handle(notification)"),
    cls("RetryPolicy", "maxAttempts", "nextRetry(attempt)"),
    cls("DeliveryAttempt", "notificationId, channel, status, time"),
    iface("NotificationChannel", "send(message)"),
    cls("EmailChannel", "", "send(message)"),
    cls("SmsChannel", "", "send(message)"),
    cls("PushChannel", "", "send(message)"),
    ext("SendGrid"),
    ext("Twilio")
  ],
  relations: rel(`
    NotificationService uses PreferenceService
    NotificationService uses NotificationQueue
    DeliveryWorker uses NotificationQueue
    DeliveryWorker uses TemplateRenderer
    DeliveryWorker uses NotificationChannel
    DeliveryWorker uses RetryPolicy
    DeliveryWorker creates DeliveryAttempt
    EmailChannel implements NotificationChannel
    SmsChannel implements NotificationChannel
    PushChannel implements NotificationChannel
    EmailChannel uses SendGrid
    SmsChannel uses Twilio
  `),
  concurrency: [guard("DeliveryAttempt", "unique-constraint")],
  failures: [
    plan("dependency-failure", "A provider is down", "retry-with-backoff", "fallback"),
    plan("duplicate-event", "The same request arrives twice", "idempotency-key"),
    plan("retries-exhausted", "All retries failed", "dead-letter"),
    plan("invalid-input", "The phone number is invalid", "reject-with-error")
  ]
});

const notifyOutbox = design({
  deployment: "multi-instance",
  components: [
    cls("Notifier", "", "notify(event)"),
    cls("Message", "key, recipient, text, status"),
    cls("Outbox", "", "publish(message)"),
    cls("Dispatcher", "", "run()"),
    iface("Sender", "deliver(message)"),
    cls("MailSender", "", "deliver(message)"),
    cls("TextSender", "", "deliver(message)"),
    cls("PushSender", "", "deliver(message)"),
    cls("SenderRegistry", "senders: Map<ChannelType, Sender>", "senderFor(type)"),
    cls("Subscription", "user, channels"),
    cls("MessageComposer", "", "composeMessage(template, data)"),
    cls("SentMessageLog", "keys", "alreadySent(key)")
  ],
  relations: rel(`
    Notifier uses Subscription
    Notifier uses MessageComposer
    Notifier uses Outbox
    Dispatcher uses Outbox
    Dispatcher uses SenderRegistry
    Dispatcher uses SentMessageLog
    MailSender implements Sender
    TextSender implements Sender
    PushSender implements Sender
  `),
  concurrency: [guard("Message", "row-lock")],
  failures: [
    plan("dependency-failure", "Gateway timeout", "retry-with-backoff"),
    plan("retries-exhausted", "Maximum attempts reached", "dead-letter"),
    plan("invalid-input", "Email address bounced", "dead-letter")
  ]
});

const notificationCases: Omit<BenchmarkCase, "problemId">[] = [
  { id: "NS-01", title: "Golden: queue, channels and an idempotency key", design: notifyQueue, expected: [] },
  { id: "NS-02", title: "Golden: outbox with a log of sent messages", design: notifyOutbox, expected: [] },
  {
    id: "NS-03",
    title: "Retries without deduplication",
    design: vary(notifyQueue, {
      concurrency: [guard("DeliveryAttempt", "row-lock")],
      failures: [
        plan("dependency-failure", "A provider is down", "retry-with-backoff"),
        plan("retries-exhausted", "All retries failed", "dead-letter"),
        plan("invalid-input", "The phone number is invalid", "reject-with-error")
      ]
    }),
    expected: ["NS-R5", "NS-F3"]
  },
  {
    id: "NS-04",
    title: "Subclass per channel, each sending itself",
    design: design({
      deployment: "single-process",
      components: [
        abs("Notification", "userId, text", "send()"),
        cls("EmailNotification", "address", "send()"),
        cls("SmsNotification", "phone", "send()"),
        cls("PushNotification", "deviceToken", "send()"),
        cls("NotificationService", "", "notifyUser(userId, text)"),
        cls("Preferences", "userId, channels"),
        cls("Template", "body")
      ],
      relations: rel(`
        EmailNotification extends Notification
        SmsNotification extends Notification
        PushNotification extends Notification
        NotificationService creates EmailNotification
        NotificationService uses Preferences
        NotificationService uses Template
      `),
      concurrency: [],
      failures: [plan("dependency-failure", "Provider is down", "retry-immediately")]
    }),
    expected: ["NS-S1", "NS-A1", "NS-R5", "NS-M1", "NS-K1", "NS-F1", "NS-F2", "NS-F3", "NS-F4", "NS-F5"]
  },
  {
    id: "NS-05",
    title: "One service with everything, calling providers directly",
    design: design({
      deployment: "single-process",
      components: [
        cls("NotificationService", "", "sendEmail(user, text), sendSms(user, text), sendPush(user, text), renderTemplate(id), checkPreferences(user), retryFailed()"),
        cls("Notification", "text, status"),
        cls("EmailConfig", "host"),
        cls("SmsConfig", "key"),
        cls("PushConfig", "key"),
        ext("Twilio")
      ],
      relations: rel("NotificationService uses Twilio\nNotificationService creates Notification"),
      concurrency: [],
      failures: [plan("dependency-failure", "Sending fails", "retry-with-backoff")]
    }),
    expected: ["NS-S3", "NS-C1", "NS-R5", "NS-K1", "NS-F2", "NS-F3", "NS-F4", "NS-F5", "NS-E1"]
  },
  {
    id: "NS-06",
    title: "Channels check preferences, and push is missing",
    design: vary(notifyQueue, {
      remove: ["PushChannel"],
      put: [cls("SmsChannel", "", "send(message), isOptedOut(userId), checkPreference(userId)")]
    }),
    expected: ["NS-R1", "NS-S2"]
  },
  {
    id: "NS-07",
    title: "Worker tied to one channel, no templates",
    design: vary(notifyQueue, {
      remove: ["Template", "TemplateRenderer"],
      unrelate: "DeliveryWorker uses NotificationChannel",
      relate: "DeliveryWorker uses EmailChannel"
    }),
    expected: ["NS-R4", "NS-C2"]
  }
];

const forProblem = (problemId: string, cases: Omit<BenchmarkCase, "problemId">[]): BenchmarkCase[] =>
  cases.map((item) => ({ ...item, problemId }));

export const DEVELOPMENT_CASES: BenchmarkCase[] = [
  ...forProblem("parking-lot", parkingLotCases),
  ...forProblem("movie-ticket-booking", movieCases),
  ...forProblem("rate-limiter", rateLimiterCases),
  ...forProblem("notification-service", notificationCases),
  ...DEVELOPMENT_ROUND_2
];

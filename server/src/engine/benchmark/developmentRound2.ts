import { abs, cls, design, ext, guard, iface, plan, rel, type BenchmarkCase } from "./builder.js";

/**
 * These 20 designs were the held-out set for rule set 1.0.0, which reached 70% precision on them.
 * Rule set 1.1.0 was then improved with their help, so they count as development data now.
 */
export const DEVELOPMENT_ROUND_2: BenchmarkCase[] = [
  /* Parking lot */
  {
    id: "PL-H1",
    problemId: "parking-lot",
    title: "Valid: manager as entry point, billing rules",
    design: design({
      deployment: "single-process",
      components: [
        cls("ParkingManager", "levels: List<ParkingLevel>", "checkIn(vehicle), checkOut(ticket)"),
        cls("ParkingLevel", "bays: List<ParkingBay>"),
        cls("ParkingBay", "size, isEmpty"),
        cls("MotorVehicle", "licensePlate, size"),
        cls("ParkingTicket", "vehicle: MotorVehicle, bay: ParkingBay, startTime"),
        iface("BaySelector", "selectBay(vehicle)"),
        cls("FirstFreeBaySelector", "", "selectBay(vehicle)"),
        iface("BillingRule", "computeBill(ticket)"),
        cls("HourlyBillingRule", "", "computeBill(ticket)"),
        cls("PaymentProcessor", "", "processPayment(bill)")
      ],
      relations: rel(`
        ParkingManager uses BaySelector
        ParkingManager uses BillingRule
        ParkingManager uses PaymentProcessor
        ParkingManager creates ParkingTicket
        FirstFreeBaySelector implements BaySelector
        HourlyBillingRule implements BillingRule
      `),
      concurrency: [guard("ParkingBay", "in-memory-atomic")],
      failures: [
        plan("capacity-exhausted", "Every bay is taken", "reject-with-error"),
        plan("dependency-failure", "Payment does not go through", "manual-override"),
        plan("missing-data", "Customer has lost their ticket", "use-safe-default")
      ]
    }),
    expected: []
  },
  {
    id: "PL-H2",
    problemId: "parking-lot",
    title: "Valid: service style with repositories",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("ParkingService", "", "parkVehicle(plate, type) > SpotAssignmentService, unparkVehicle(ticketId)"),
        cls("SpotAssignmentService", "", "assignSpot(type)"),
        cls("SpotRepository", "", "findFree(type), save(spot)"),
        cls("TicketRepository", "", "save(ticket), findById(id)"),
        cls("Floor", "id"),
        cls("ParkingSpot", "floorId, spotType, occupied"),
        cls("Vehicle", "plate, type"),
        cls("Ticket", "id, spotId, plate, entry"),
        cls("PricingService", "strategy: PricingStrategy", "getPrice(ticket) > PricingStrategy"),
        iface("PricingStrategy", "calculate(duration, type)"),
        cls("FlatRate", "", "calculate(duration, type)"),
        cls("PerHourRate", "", "calculate(duration, type)"),
        cls("PaymentService", "", "charge(ticket, amount)")
      ],
      relations: rel(`
        ParkingService uses SpotAssignmentService
        ParkingService uses PricingService
        ParkingService uses PaymentService
        ParkingService uses TicketRepository
        SpotAssignmentService uses SpotRepository
        SpotRepository uses ParkingSpot
        FlatRate implements PricingStrategy
        PerHourRate implements PricingStrategy
      `),
      concurrency: [guard("SpotRepository", "row-lock")],
      failures: [
        plan("capacity-exhausted", "Parking lot is at capacity", "reject-with-error"),
        plan("dependency-failure", "Payment gateway is down", "retry-with-backoff"),
        plan("missing-data", "Ticket is lost", "manual-override")
      ]
    }),
    expected: ["PL-E2"]
  },
  {
    id: "PL-H3",
    problemId: "parking-lot",
    title: "Ticket prices itself with a switch, no locking",
    design: design({
      deployment: "single-process",
      components: [
        cls("ParkingLot", "floors: List<ParkingFloor>", "parkVehicle(vehicle), removeVehicle(ticket)"),
        cls("ParkingFloor", "spots: List<ParkingSpot>", "getFreeSpot(type)"),
        cls("ParkingSpot", "type, vehicle: Vehicle", "park(vehicle), unpark()"),
        abs("Vehicle", "number, type"),
        cls("Bike"),
        cls("Car"),
        cls("Ticket", "vehicle: Vehicle, spot: ParkingSpot, entryTime", "computeCharges(exitTime)")
      ],
      relations: rel(`
        Bike extends Vehicle
        Car extends Vehicle
        ParkingLot creates Ticket
      `),
      concurrency: [],
      failures: [plan("capacity-exhausted", "No spots left", "reject-with-error")]
    }),
    expected: ["PL-S1", "PL-K1", "PL-F2", "PL-F3", "PL-E1", "PL-E2"]
  },
  {
    id: "PL-H4",
    problemId: "parking-lot",
    title: "Singleton lot with everything, floor inherits lot",
    design: design({
      deployment: "single-process",
      components: [
        cls("ParkingLot", "instance: ParkingLot, spots: List<Spot>", "allocateSpot(vehicle), freeSpot(id), createTicket(vehicle), computeFee(ticket), acceptPayment(ticket)"),
        cls("ParkingFloor", "floorNumber"),
        cls("Spot", "id, isFree"),
        cls("Vehicle", "type, lot: ParkingLot"),
        cls("Ticket", "id, time")
      ],
      relations: rel("ParkingFloor extends ParkingLot\nParkingLot owns Spot\nParkingLot creates Ticket"),
      concurrency: [guard("ParkingLot", "mutex")],
      failures: []
    }),
    expected: ["PL-M2", "PL-S3", "PL-C1", "PL-A1", "PL-F1", "PL-F2", "PL-F3", "PL-E1", "PL-E2"]
  },
  {
    id: "PL-H5",
    problemId: "parking-lot",
    title: "Clean classes, but a mutex on several instances and a concrete tariff",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("CarPark", "storeys: List<Storey>"),
        cls("Storey", "stalls: List<Stall>"),
        cls("Stall", "category, free"),
        cls("Vehicle", "category"),
        cls("StallAllocator", "", "pickStall(vehicle), releaseStall(stall)"),
        cls("ParkingTicket", "stallId, issuedAt"),
        cls("TicketDispenser", "", "printTicket(vehicle)"),
        cls("TariffCalculator", "", "calculate(ticket)"),
        cls("PayStation", "", "acceptPayment(ticket)")
      ],
      relations: rel(`
        PayStation uses TariffCalculator
        StallAllocator uses CarPark
        TicketDispenser uses StallAllocator
        TicketDispenser creates ParkingTicket
      `),
      concurrency: [guard("StallAllocator", "mutex")],
      failures: [
        plan("capacity-exhausted", "Car park is full", "reject-with-error"),
        plan("dependency-failure", "Card is declined", "fallback"),
        plan("missing-data", "Ticket cannot be read", "manual-override")
      ]
    }),
    expected: ["PL-K1", "PL-E1", "PL-E2"]
  },

  /* Movie ticket booking */
  {
    id: "MB-H1",
    problemId: "movie-ticket-booking",
    title: "Valid: seat lock provider",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("Movie", "name"),
        cls("Theatre", "name"),
        cls("Screen", "name"),
        cls("Seat", "row, number"),
        cls("Show", "movie: Movie, screen: Screen, start"),
        cls("SeatLock", "seat: Seat, show: Show, lockedBy, lockTime, timeoutInSeconds"),
        cls("Booking", "show: Show, seats: List<Seat>, user, status"),
        cls("MovieController", "", "getAllMovies()"),
        cls("ShowController", "", "getShowsFor(movie)"),
        iface("SeatLockProvider", "lockSeats(show, seats, user), unlockSeats(show, seats, user)"),
        cls("RedisSeatLockProvider", "", "lockSeats(show, seats, user), unlockSeats(show, seats, user)"),
        cls("BookingService", "", "createBooking(user, show, seats), confirmBooking(booking), cancelBooking(booking)"),
        iface("PaymentStrategy", "processPayment(booking), refund(booking)"),
        cls("UpiPayment", "", "processPayment(booking), refund(booking)"),
        cls("CardPayment", "", "processPayment(booking), refund(booking)"),
        iface("PriceRule", "calculatePrice(show, seats)"),
        cls("StandardPrice", "", "calculatePrice(show, seats)")
      ],
      relations: rel(`
        RedisSeatLockProvider implements SeatLockProvider
        UpiPayment implements PaymentStrategy
        CardPayment implements PaymentStrategy
        StandardPrice implements PriceRule
        BookingService uses SeatLockProvider
        BookingService uses PaymentStrategy
        BookingService uses PriceRule
      `),
      concurrency: [guard("RedisSeatLockProvider", "distributed-lock")],
      failures: [
        plan("abandoned", "User does not complete the payment in time", "expire-and-release"),
        plan("dependency-failure", "Payment fails", "expire-and-release"),
        plan("duplicate-event", "Payment webhook is delivered twice", "idempotency-key"),
        plan("late-event", "Money is taken but the seats were already released", "compensate")
      ]
    }),
    expected: []
  },
  {
    id: "MB-H2",
    problemId: "movie-ticket-booking",
    title: "Valid: availability inside the show",
    design: design({
      deployment: "single-process",
      components: [
        cls("Movie", "title"),
        cls("Cinema", "halls: List<CinemaHall>"),
        cls("CinemaHall", "seats: List<HallSeat>"),
        cls("HallSeat", "row, column"),
        cls("Show", "movie: Movie, hall: CinemaHall, seatStatus: Map<HallSeat, SeatStatus>", "holdSeats(seats), releaseSeats(seats)"),
        cls("Reservation", "show: Show, seats: List<HallSeat>, validUntil, state"),
        cls("SearchService", "", "searchByTitle(title), searchByCity(city)"),
        cls("ReservationManager", "", "startReservation(show, seats), confirm(reservation), cancel(reservation)"),
        iface("PaymentMethod", "pay(amount), refund(amount)"),
        cls("CreditCard", "", "pay(amount), refund(amount)"),
        cls("Wallet", "", "pay(amount), refund(amount)"),
        cls("TicketPricing", "", "priceFor(show, seat)")
      ],
      relations: rel(`
        CreditCard implements PaymentMethod
        Wallet implements PaymentMethod
        ReservationManager uses PaymentMethod
        ReservationManager uses TicketPricing
        ReservationManager creates Reservation
      `),
      concurrency: [guard("Show.holdSeats", "mutex")],
      failures: [
        plan("abandoned", "The customer walks away before paying", "expire-and-release"),
        plan("dependency-failure", "Bank refuses the payment", "expire-and-release"),
        plan("duplicate-event", "Payment confirmation comes in twice", "idempotency-key"),
        plan("late-event", "Payment confirmation arrives after the reservation lapsed", "compensate")
      ]
    }),
    // Pricing is one concrete class.
    expected: ["MB-E1"]
  },
  {
    id: "MB-H3",
    problemId: "movie-ticket-booking",
    title: "Seat has a booked flag, in-memory lock on several instances",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("Movie", "title"),
        cls("Theater", "screens"),
        cls("Screen", "seats: List<Seat>"),
        cls("Seat", "number, isBooked", "bookSeat()"),
        cls("Show", "movie: Movie, time"),
        cls("Ticket", "seat: Seat, show: Show, price"),
        cls("BookingManager", "lock", "bookTicket(show, seat), cancelTicket(ticket)"),
        cls("MovieSearch", "", "findByName(name)"),
        cls("PaymentService", "", "pay(amount)")
      ],
      relations: rel("BookingManager uses PaymentService\nBookingManager creates Ticket"),
      concurrency: [guard("BookingManager", "mutex")],
      failures: [plan("dependency-failure", "Payment fails", "retry-immediately")]
    }),
    expected: ["MB-R3", "MB-R5", "MB-M2", "MB-K1", "MB-F1", "MB-F2", "MB-F3", "MB-F4", "MB-E2"]
  },
  {
    id: "MB-H4",
    problemId: "movie-ticket-booking",
    title: "Good seat model, booking service tied to Razorpay",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("Movie", "title"),
        cls("Screen", "name"),
        cls("Seat", "code"),
        cls("Showtime", "movie: Movie, screen: Screen, startsAt"),
        cls("ShowtimeSeat", "showtimeId, seatId, status, holdExpiry"),
        cls("Booking", "id, seats, status"),
        cls("BrowseService", "", "listMovies(), listShowtimes(movieId)"),
        cls("BookingService", "", "holdSeats(ids), confirmBooking(id), cancelBooking(id), refundPayment(id), chargeCard(id)"),
        ext("Razorpay")
      ],
      relations: rel("BookingService uses Razorpay\nBookingService uses ShowtimeSeat\nBookingService creates Booking"),
      concurrency: [guard("ShowtimeSeat", "optimistic-version")],
      failures: [
        plan("dependency-failure", "Payment failure", "expire-and-release"),
        plan("duplicate-event", "Webhook retried by the provider", "idempotency-key")
      ]
    }),
    expected: ["MB-C2", "MB-F4", "MB-E2"]
  },
  {
    id: "MB-H5",
    problemId: "movie-ticket-booking",
    title: "User object books and pays, show extends movie",
    design: design({
      deployment: "single-process",
      components: [
        cls("User", "name", "bookTicket(show), makePayment(amount), cancelBooking(id)"),
        cls("Movie", "title"),
        cls("Show", "startTime, seats: List<ShowSeat>"),
        cls("ShowSeat", "number, state"),
        cls("Booking", "user: User, show: Show"),
        cls("Catalogue", "", "searchMovies(text)")
      ],
      relations: rel("Show extends Movie\nUser creates Booking"),
      concurrency: [],
      failures: []
    }),
    expected: ["MB-R3", "MB-R5", "MB-S1", "MB-A1", "MB-K1", "MB-F1", "MB-F2", "MB-F3", "MB-F4", "MB-E2"]
  },

  /* Rate limiter */
  {
    id: "RL-H1",
    problemId: "rate-limiter",
    title: "Valid: throttling service with policies",
    design: design({
      deployment: "single-process",
      components: [
        cls("ThrottlingService", "policyByClient: Map<String, ThrottlePolicy>", "shouldAllow(clientId) > ThrottlePolicy"),
        iface("ThrottlePolicy", "permits(usage, instant)"),
        cls("TokenBucketPolicy", "burst, refillRate", "permits(usage, instant)"),
        cls("SlidingWindowPolicy", "size, max", "permits(usage, instant)"),
        cls("ClientUsage", "clientId, data"),
        cls("UsageTracker", "usage: Map<String, ClientUsage>", "usageOf(clientId), removeInactive()"),
        cls("PolicyConfig", "defaults", "policyFor(clientId)"),
        iface("TimeSource", "currentTime()")
      ],
      relations: rel(`
        TokenBucketPolicy implements ThrottlePolicy
        SlidingWindowPolicy implements ThrottlePolicy
        ThrottlingService uses UsageTracker
        ThrottlingService uses PolicyConfig
        ThrottlingService uses TimeSource
      `),
      concurrency: [guard("ClientUsage", "per-key-lock")],
      failures: [
        plan("missing-data", "Client is not configured", "use-safe-default"),
        plan("clock-change", "System time moves backwards", "use-safe-default")
      ]
    }),
    expected: []
  },
  {
    id: "RL-H2",
    problemId: "rate-limiter",
    title: "Valid: compare-and-swap buckets",
    design: design({
      deployment: "single-process",
      components: [
        iface("RateLimiter", "acquire(key, nowMillis)"),
        cls("TokenBucketRateLimiter", "buckets: ConcurrentMap<Key, Bucket>, config: LimitConfig", "acquire(key, nowMillis)"),
        cls("SlidingLogRateLimiter", "logs: ConcurrentMap<Key, RequestLog>, config: LimitConfig", "acquire(key, nowMillis)"),
        cls("Bucket", "tokens, lastRefill"),
        cls("RequestLog", "timestamps"),
        cls("LimitConfig", "limits", "limitFor(key)"),
        cls("RateLimiterFactory", "", "forAlgorithm(name)"),
        cls("IdleKeyCleaner", "", "clean()")
      ],
      relations: rel(`
        TokenBucketRateLimiter implements RateLimiter
        SlidingLogRateLimiter implements RateLimiter
        RateLimiterFactory creates TokenBucketRateLimiter
        RateLimiterFactory creates SlidingLogRateLimiter
        IdleKeyCleaner uses RateLimiter
      `),
      concurrency: [guard("Bucket", "in-memory-atomic"), guard("RequestLog", "mutex")],
      failures: [
        plan("missing-data", "Key without a limit", "use-safe-default"),
        plan("clock-change", "Clock skew after a time sync", "use-safe-default")
      ]
    }),
    expected: []
  },
  {
    id: "RL-H3",
    problemId: "rate-limiter",
    title: "Middleware with a counter map",
    design: design({
      deployment: "single-process",
      components: [
        cls("RateLimitMiddleware", "limiter: FixedWindowLimiter", "handle(request, response)"),
        cls("FixedWindowLimiter", "counters: ConcurrentHashMap<String, Integer>, maxRequests", "allowRequest(clientId)")
      ],
      relations: [],
      concurrency: [guard("FixedWindowLimiter", "concurrent-collection")],
      failures: [plan("capacity-exhausted", "Limit exceeded", "reject-with-error")]
    }),
    expected: ["RL-R3", "RL-R4", "RL-M2", "RL-K1", "RL-F1", "RL-F2", "RL-F3", "RL-E1"]
  },
  {
    id: "RL-H4",
    problemId: "rate-limiter",
    title: "Global lock, switch over two algorithms",
    design: design({
      deployment: "single-process",
      components: [
        cls("RateLimiterService", "clients: Map<String, ClientData>, type", "isRequestAllowed(clientId, now), checkTokenBucket(data), checkSlidingWindow(data)"),
        cls("ClientData", "tokens, timestamps"),
        cls("ClientConfig", "limit, window")
      ],
      relations: rel("RateLimiterService uses ClientConfig"),
      concurrency: [guard("RateLimiterService", "mutex")],
      failures: [plan("missing-data", "Client not found in config", "reject-with-error")]
    }),
    expected: ["RL-K2", "RL-F1", "RL-F3", "RL-E1"]
  },
  {
    id: "RL-H5",
    problemId: "rate-limiter",
    title: "Good strategies, no guard, storage in Redis",
    design: design({
      deployment: "single-process",
      components: [
        cls("Limiter", "strategy: LimitStrategy, quotas: QuotaRepository", "allow(client) > LimitStrategy"),
        iface("LimitStrategy", "allow(client, quota)"),
        cls("TokenBucketStrategy", "", "allow(client, quota)"),
        cls("SlidingWindowStrategy", "", "allow(client, quota)"),
        cls("Quota", "requests, perSeconds"),
        cls("QuotaRepository", "", "findQuota(client)"),
        ext("RedisServer")
      ],
      relations: rel(`
        TokenBucketStrategy implements LimitStrategy
        SlidingWindowStrategy implements LimitStrategy
        QuotaRepository uses RedisServer
        Limiter uses RedisServer
      `),
      concurrency: [],
      failures: [plan("dependency-failure", "Redis is unavailable", "fail-open")]
    }),
    expected: ["RL-M2", "RL-C1", "RL-K1", "RL-F1", "RL-F2", "RL-F3"]
  },

  /* Notification service */
  {
    id: "NS-H1",
    problemId: "notification-service",
    title: "Valid: event-driven with handlers",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("NotificationApi", "", "accept(request)"),
        cls("NotificationRequest", "requestId, userId, type, payload"),
        cls("KafkaPublisher", "", "publish(request)"),
        cls("NotificationConsumer", "", "onMessage(request)"),
        cls("ChannelResolver", "", "resolveChannels(userId, type)"),
        cls("UserSettings", "userId, enabledChannels"),
        cls("TemplateEngine", "", "render(templateId, payload)"),
        iface("ChannelHandler", "send(recipient, content)"),
        cls("EmailHandler", "", "send(recipient, content)"),
        cls("SMSHandler", "", "send(recipient, content)"),
        cls("PushHandler", "", "send(recipient, content)"),
        cls("DeliveryLog", "requestId, channel, status"),
        ext("Kafka")
      ],
      relations: rel(`
        NotificationApi uses KafkaPublisher
        KafkaPublisher uses Kafka
        NotificationConsumer uses ChannelResolver
        NotificationConsumer uses TemplateEngine
        NotificationConsumer uses ChannelHandler
        NotificationConsumer uses DeliveryLog
        ChannelResolver uses UserSettings
        EmailHandler implements ChannelHandler
        SMSHandler implements ChannelHandler
        PushHandler implements ChannelHandler
      `),
      concurrency: [guard("DeliveryLog", "unique-constraint")],
      failures: [
        plan("dependency-failure", "Handler throws because the vendor is unreachable", "retry-with-backoff"),
        plan("retries-exhausted", "Message still fails after five attempts", "dead-letter"),
        plan("invalid-input", "Device token no longer exists", "reject-with-error")
      ]
    }),
    expected: []
  },
  {
    id: "NS-H2",
    problemId: "notification-service",
    title: "Valid: decorator for retries, observer style",
    design: design({
      deployment: "single-process",
      components: [
        cls("NotificationManager", "", "notify(user, event)"),
        cls("NotificationJob", "id, user, body, state"),
        cls("JobQueue", "", "add(job), take()"),
        cls("JobRunner", "", "runNext()"),
        iface("Notifier", "send(job)"),
        cls("EmailNotifier", "", "send(job)"),
        cls("SmsNotifier", "", "send(job)"),
        cls("PushNotifier", "", "send(job)"),
        cls("RetryingNotifier", "inner: Notifier, maxRetries", "send(job) > Notifier"),
        cls("PreferenceStore", "", "allows(user, channel)"),
        cls("MessageTemplate", "text", "fill(values)"),
        cls("ProcessedJobs", "ids", "contains(id)")
      ],
      relations: rel(`
        NotificationManager uses PreferenceStore
        NotificationManager uses MessageTemplate
        NotificationManager uses JobQueue
        JobRunner uses JobQueue
        JobRunner uses Notifier
        JobRunner uses ProcessedJobs
        EmailNotifier implements Notifier
        SmsNotifier implements Notifier
        PushNotifier implements Notifier
        RetryingNotifier implements Notifier
      `),
      concurrency: [guard("JobQueue", "single-consumer")],
      failures: [
        plan("dependency-failure", "SMS vendor times out", "retry-with-backoff"),
        plan("duplicate-event", "A job was already processed", "idempotency-key"),
        plan("retries-exhausted", "Retries used up", "manual-override"),
        plan("invalid-input", "User has no valid phone number", "reject-with-error")
      ]
    }),
    expected: []
  },
  {
    id: "NS-H3",
    problemId: "notification-service",
    title: "Synchronous service with if-else over channels",
    design: design({
      deployment: "single-process",
      components: [
        cls("NotificationService", "", "sendNotification(user, message, type)"),
        cls("EmailService", "", "sendEmail(to, body)"),
        cls("SmsService", "", "sendSms(to, body)"),
        cls("PushService", "", "sendPush(device, body)"),
        cls("User", "email, phone, preferredChannel"),
        cls("Message", "title, body")
      ],
      relations: rel(`
        NotificationService uses EmailService
        NotificationService uses SmsService
        NotificationService uses PushService
      `),
      concurrency: [],
      failures: [plan("dependency-failure", "Email server is down", "retry-with-backoff")]
    }),
    // preferredChannel is a simple but real answer to "respect preferences".
    expected: ["NS-R4", "NS-R5", "NS-M1", "NS-K1", "NS-F2", "NS-F3", "NS-F4", "NS-F5", "NS-E1"]
  },
  {
    id: "NS-H4",
    problemId: "notification-service",
    title: "Queue and channels, but endless immediate retries",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("NotificationGateway", "", "submitNotification(n)"),
        cls("Notification", "id, user, template, channel, status"),
        cls("NotificationTemplate", "id, content"),
        cls("NotificationPreference", "user, channels"),
        cls("MessageQueue", "", "push(n), poll()"),
        cls("Worker", "", "process(n), retry(n)"),
        iface("DeliveryChannel", "deliver(n)"),
        cls("EmailDelivery", "", "deliver(n)"),
        cls("SmsDelivery", "", "deliver(n)"),
        cls("PushDelivery", "", "deliver(n)")
      ],
      relations: rel(`
        NotificationGateway uses NotificationPreference
        NotificationGateway uses MessageQueue
        Worker uses MessageQueue
        Worker uses DeliveryChannel
        Worker uses NotificationTemplate
        EmailDelivery implements DeliveryChannel
        SmsDelivery implements DeliveryChannel
        PushDelivery implements DeliveryChannel
      `),
      concurrency: [guard("MessageQueue", "transaction")],
      failures: [plan("dependency-failure", "Delivery fails", "retry-immediately")]
    }),
    expected: ["NS-R5", "NS-K1", "NS-F1", "NS-F2", "NS-F3", "NS-F5"]
  },
  {
    id: "NS-H5",
    problemId: "notification-service",
    title: "Message knows its channel and sends itself through Twilio",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("Notification", "text, status, channel: Channel", "send()"),
        abs("Channel", "name", "transmit(text)"),
        cls("EmailChannel", "", "transmit(text)"),
        cls("SmsChannel", "", "transmit(text)"),
        cls("PushChannel", "", "transmit(text)"),
        cls("NotificationScheduler", "", "schedule(notification)"),
        cls("TemplateService", "", "buildMessage(template, values)"),
        cls("PreferenceService", "", "isEnabled(user, channel)"),
        cls("DedupStore", "seenKeys", "isDuplicate(key)"),
        ext("Twilio")
      ],
      relations: rel(`
        EmailChannel extends Channel
        SmsChannel extends Channel
        PushChannel extends Channel
        SmsChannel uses Twilio
        NotificationScheduler uses PreferenceService
        NotificationScheduler uses DedupStore
        NotificationScheduler uses TemplateService
      `),
      concurrency: [guard("DedupStore", "conditional-update")],
      failures: [
        plan("dependency-failure", "Twilio returns an error", "retry-with-backoff"),
        plan("retries-exhausted", "Still failing after the last attempt", "dead-letter"),
        plan("invalid-input", "Wrong phone number", "reject-with-error")
      ]
    }),
    expected: ["NS-S1", "NS-C3"]
  }
];

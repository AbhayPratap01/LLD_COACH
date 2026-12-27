import { abs, cls, design, ext, guard, iface, plan, rel, type BenchmarkCase } from "./builder.js";

/**
 * Designs written after rule set 1.1.0 was committed, in the style of commonly published
 * solutions. Labels say what a reviewer would raise, also where the engine disagrees.
 * Do not change rules to fit these cases. To learn from one, move it to the development set and
 * write a new held-out case.
 */
export const HELD_OUT_CASES: BenchmarkCase[] = [
  {
    id: "PL-T1",
    problemId: "parking-lot",
    title: "Valid: parking strategy and fee strategy",
    design: design({
      deployment: "single-process",
      components: [
        cls("ParkingLotSystem", "floors: List<ParkingFloor>, activeTickets: Map<String, ParkingTicket>", "parkVehicle(vehicle) > ParkingStrategy, unparkVehicle(licenseNumber)"),
        cls("ParkingFloor", "floorNumber, spots: List<ParkingSpot>"),
        cls("ParkingSpot", "spotId, spotSize, parkedVehicle: Vehicle", "canFitVehicle(vehicle), parkVehicle(vehicle), unparkVehicle()"),
        abs("Vehicle", "licenseNumber, size"),
        cls("Car"),
        cls("Truck"),
        cls("ParkingTicket", "ticketId, vehicle: Vehicle, spot: ParkingSpot, entryTimestamp"),
        iface("ParkingStrategy", "findSpot(floors, vehicle)"),
        cls("NearestFirstStrategy", "", "findSpot(floors, vehicle)"),
        cls("BestFitStrategy", "", "findSpot(floors, vehicle)"),
        iface("FeeStrategy", "calculateFee(ticket)"),
        cls("FlatRateFeeStrategy", "", "calculateFee(ticket)"),
        cls("VehicleBasedFeeStrategy", "", "calculateFee(ticket)")
      ],
      relations: rel(`
        Car extends Vehicle
        Truck extends Vehicle
        NearestFirstStrategy implements ParkingStrategy
        BestFitStrategy implements ParkingStrategy
        FlatRateFeeStrategy implements FeeStrategy
        VehicleBasedFeeStrategy implements FeeStrategy
        ParkingLotSystem uses ParkingStrategy
        ParkingLotSystem uses FeeStrategy
        ParkingLotSystem creates ParkingTicket
      `),
      concurrency: [guard("ParkingSpot.parkVehicle", "mutex")],
      failures: [
        plan("capacity-exhausted", "No spot for this size", "reject-with-error"),
        plan("missing-data", "Ticket not presented", "fallback"),
        plan("dependency-failure", "Card machine offline", "manual-override")
      ]
    }),
    expected: []
  },
  {
    id: "PL-T2",
    problemId: "parking-lot",
    title: "Attendant does everything, prices are constants",
    design: design({
      deployment: "single-process",
      components: [
        cls("ParkingBuilding", "floorCount, slots: List<ParkingSlot>"),
        cls("ParkingSlot", "slotNumber, slotType, isAvailable"),
        cls("Vehicle", "registrationNumber, vehicleType"),
        cls("Attendant", "HOURLY_PRICE", "assignSlot(vehicle), giveTicket(vehicle), calculateAmount(ticket), collectCash(amount), openBarrier()"),
        cls("Ticket", "slotNumber, inTime")
      ],
      relations: rel("Attendant uses ParkingBuilding\nAttendant creates Ticket"),
      concurrency: [guard("ParkingBuilding", "none")],
      failures: [plan("capacity-exhausted", "Building is full", "reject-with-error")]
    }),
    // floorCount is a number, not a model of floors. Nothing frees the slot.
    expected: ["PL-R1", "PL-R6", "PL-S3", "PL-K1", "PL-F2", "PL-F3", "PL-E1", "PL-E2"]
  },
  {
    id: "PL-T3",
    problemId: "parking-lot",
    title: "Solid model, exit terminal bound to one fee class, spot knows payment",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("ParkingGarage", "floors: List<GarageFloor>"),
        cls("GarageFloor", "spots: List<GarageSpot>"),
        cls("GarageSpot", "type, status"),
        cls("Vehicle", "type"),
        cls("GarageTicket", "code, spotId, issuedAt"),
        cls("EntryTerminal", "", "allocateSpot(vehicle), issueTicket(vehicle)"),
        cls("ExitTerminal", "fee: WeekdayFee", "processExit(ticket)"),
        iface("FeePolicy", "calculate(ticket)"),
        cls("WeekdayFee", "", "calculate(ticket)"),
        cls("WeekendFee", "", "calculate(ticket)"),
        cls("CardPayment", "", "pay(amount)")
      ],
      relations: rel(`
        WeekdayFee implements FeePolicy
        WeekendFee implements FeePolicy
        ExitTerminal uses CardPayment
        Vehicle uses GarageFloor
      `),
      concurrency: [guard("GarageSpot", "conditional-update")],
      failures: [
        plan("capacity-exhausted", "Garage full", "queue-for-later"),
        plan("dependency-failure", "Card reader down", "fail-open"),
        plan("missing-data", "No ticket", "manual-override")
      ]
    }),
    // Letting cars out for free when the reader is down is not a plan a reviewer would accept.
    expected: ["PL-C1", "PL-C2", "PL-F2", "PL-E2"]
  },
  {
    id: "MB-T1",
    problemId: "movie-ticket-booking",
    title: "Valid: seat lock manager with observers",
    design: design({
      deployment: "single-process",
      components: [
        cls("MovieTicketBookingSystem", "", "addMovie(movie), searchShows(title, city), bookTickets(user, show, seats) > BookingManager"),
        cls("BookingManager", "", "createBooking(user, show, seats), cancelBooking(bookingId)"),
        cls("SeatLockManager", "lockedSeats: Map<Show, Map<Seat, User>>, lockTimeout", "lockSeats(show, seats, user), unlockSeats(show, seats, user)"),
        cls("Movie", "title"),
        cls("Cinema", "screens: List<Screen>"),
        cls("Screen", "seats: List<Seat>"),
        cls("Seat", "row, col, type"),
        cls("Show", "movie: Movie, screen: Screen, startTime"),
        cls("Booking", "show: Show, seats: List<Seat>, payment: Payment"),
        cls("Payment", "amount, status, transactionId"),
        cls("User", "name"),
        iface("PaymentStrategy", "pay(amount), refund(transactionId)"),
        cls("CreditCardStrategy", "", "pay(amount), refund(transactionId)"),
        iface("PricingStrategy", "calculatePrice(seats)"),
        cls("WeekdayPricingStrategy", "", "calculatePrice(seats)"),
        cls("WeekendPricingStrategy", "", "calculatePrice(seats)")
      ],
      relations: rel(`
        CreditCardStrategy implements PaymentStrategy
        WeekdayPricingStrategy implements PricingStrategy
        WeekendPricingStrategy implements PricingStrategy
        BookingManager uses SeatLockManager
        BookingManager uses PaymentStrategy
        BookingManager uses PricingStrategy
      `),
      concurrency: [guard("SeatLockManager.lockSeats", "mutex")],
      failures: [
        plan("abandoned", "User closes the app", "expire-and-release"),
        plan("dependency-failure", "Payment unsuccessful", "expire-and-release"),
        plan("duplicate-event", "Bank notifies twice", "idempotency-key"),
        plan("late-event", "Bank confirms after unlock", "compensate")
      ]
    }),
    expected: []
  },
  {
    id: "MB-T2",
    problemId: "movie-ticket-booking",
    title: "Ticket counter style, no holds, status on seats",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("BookMyShow", "", "getMovies(city), selectSeats(show, seats), bookSeats(show, seats), doPayment(booking)"),
        cls("Movie", "name"),
        cls("Theatre", "halls"),
        cls("Hall", "seats: List<Seat>"),
        cls("Seat", "seatNo, seatStatus"),
        cls("Show", "time, hall: Hall"),
        cls("Booking", "seats: List<Seat>, amount"),
        cls("PriceCalculator", "", "calculatePrice(seats)")
      ],
      relations: rel("BookMyShow uses PriceCalculator\nBookMyShow creates Booking"),
      concurrency: [guard("BookMyShow.bookSeats", "concurrent-collection")],
      failures: [plan("dependency-failure", "Payment fails", "reject-with-error")]
    }),
    expected: ["MB-R3", "MB-R4", "MB-R5", "MB-M2", "MB-K1", "MB-F1", "MB-F3", "MB-F4", "MB-E1", "MB-E2"]
  },
  {
    id: "MB-T3",
    problemId: "movie-ticket-booking",
    title: "Good flow, but the seat knows its booking and checkout uses PayPal directly",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("Movie", "title"),
        cls("Auditorium", "name"),
        cls("Seat", "number, currentBooking: Booking"),
        cls("Performance", "movie: Movie, room: Auditorium, startsAt"),
        cls("SeatInventory", "performanceId, seatId, availability"),
        cls("Booking", "id, performanceId, reservedUntil"),
        cls("ListingService", "", "findPerformances(date)"),
        cls("CheckoutService", "", "reserveSeats(ids), pay(bookingId), confirmBooking(id), cancelBooking(id), refund(id)"),
        ext("PayPal")
      ],
      relations: rel("CheckoutService uses PayPal\nCheckoutService uses SeatInventory\nCheckoutService creates Booking"),
      concurrency: [guard("SeatInventory", "row-lock")],
      failures: [
        plan("dependency-failure", "PayPal is down", "retry-with-backoff"),
        plan("duplicate-event", "PayPal repeats a webhook", "ignore"),
        plan("late-event", "Payment after expiry", "compensate")
      ]
    }),
    // "Ignore" is a common wrong answer here: ignoring needs a way to recognise the repeat.
    expected: ["MB-C1", "MB-C2", "MB-F3", "MB-E2"]
  },
  {
    id: "RL-T1",
    problemId: "rate-limiter",
    title: "Valid: strategy with per-user info objects",
    design: design({
      deployment: "single-process",
      components: [
        cls("RateLimiterService", "userLimits: Map<String, RateLimitConfig>, strategies: Map<String, RateLimitingStrategy>", "handleRequest(userId) > RateLimitingStrategy"),
        iface("RateLimitingStrategy", "allowRequest(userId, currentTime)"),
        cls("TokenBucketStrategy", "userBuckets: ConcurrentHashMap<String, TokenBucket>", "allowRequest(userId, currentTime)"),
        cls("SlidingWindowLogStrategy", "requestLogs: ConcurrentHashMap<String, UserRequestInfo>", "allowRequest(userId, currentTime)"),
        cls("TokenBucket", "capacity, tokens, lastRefillTime", "refill(currentTime)"),
        cls("UserRequestInfo", "requestTimes"),
        cls("RateLimitConfig", "maxRequests, windowInSeconds"),
        cls("StaleEntryRemover", "", "removeExpiredEntries()")
      ],
      relations: rel(`
        TokenBucketStrategy implements RateLimitingStrategy
        SlidingWindowLogStrategy implements RateLimitingStrategy
        StaleEntryRemover uses RateLimitingStrategy
      `),
      concurrency: [guard("TokenBucket", "mutex"), guard("UserRequestInfo", "mutex")],
      failures: [
        plan("missing-data", "User has no limit", "use-safe-default"),
        plan("clock-change", "Clock set back", "use-safe-default")
      ]
    }),
    expected: []
  },
  {
    id: "RL-T2",
    problemId: "rate-limiter",
    title: "Gateway filter with synchronized method",
    design: design({
      deployment: "single-process",
      components: [
        cls("ApiGatewayFilter", "manager: RequestCounterManager", "doFilter(request)"),
        cls("RequestCounterManager", "requestCounts: HashMap<String, Integer>, startTime", "isWithinLimit(ipAddress)"),
        cls("LimitProperties", "maxPerMinute")
      ],
      relations: rel("RequestCounterManager uses LimitProperties"),
      concurrency: [guard("RequestCounterManager", "mutex")],
      failures: [plan("capacity-exhausted", "Too many requests", "reject-with-error")]
    }),
    // One limit for everyone, one fixed window, one lock.
    expected: ["RL-R3", "RL-R4", "RL-M2", "RL-K2", "RL-F1", "RL-F2", "RL-F3", "RL-E1"]
  },
  {
    id: "RL-T3",
    problemId: "rate-limiter",
    title: "Clean algorithms, limiter picks token bucket itself, no lock",
    design: design({
      deployment: "single-process",
      components: [
        cls("RequestLimiter", "algorithm: TokenBucketAlgo, configs: Map<ClientId, LimitSettings>", "tryAcquire(clientId)"),
        iface("LimitAlgo", "tryAcquire(clientId, settings)"),
        cls("TokenBucketAlgo", "", "tryAcquire(clientId, settings)"),
        cls("SlidingWindowAlgo", "", "tryAcquire(clientId, settings)"),
        cls("LimitSettings", "count, seconds"),
        iface("Clock", "nowMillis()")
      ],
      relations: rel(`
        TokenBucketAlgo implements LimitAlgo
        SlidingWindowAlgo implements LimitAlgo
        TokenBucketAlgo uses Clock
        SlidingWindowAlgo uses Clock
      `),
      concurrency: [],
      failures: [
        plan("missing-data", "No settings for the client", "fail-closed"),
        plan("unused-state", "Clients that stopped calling", "expire-and-release")
      ]
    }),
    expected: ["RL-C2", "RL-K1", "RL-F3"]
  },
  {
    id: "NS-T1",
    problemId: "notification-service",
    title: "Valid: gateways with a retry decorator",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("NotificationFacade", "", "sendAsync(notification) > NotificationBroker"),
        cls("Notification", "id, recipient: Recipient, type, status"),
        cls("Recipient", "userId, email, phone, pushToken"),
        cls("NotificationBroker", "", "publish(notification)"),
        cls("NotificationProcessor", "", "consume(notification)"),
        cls("GatewayFactory", "gateways: Map<NotificationType, NotificationGateway>", "gatewayFor(type)"),
        iface("NotificationGateway", "send(notification)"),
        cls("EmailGateway", "", "send(notification)"),
        cls("SmsGateway", "", "send(notification)"),
        cls("PushGateway", "", "send(notification)"),
        cls("RetryableGatewayDecorator", "wrapped: NotificationGateway", "send(notification) > NotificationGateway"),
        cls("TemplateManager", "", "applyTemplate(id, params)"),
        cls("ConsentService", "", "hasConsent(userId, type)"),
        cls("NotificationRepository", "", "saveIfAbsent(notification)")
      ],
      relations: rel(`
        NotificationFacade uses NotificationBroker
        NotificationProcessor uses NotificationBroker
        NotificationProcessor uses GatewayFactory
        NotificationProcessor uses TemplateManager
        NotificationProcessor uses ConsentService
        NotificationProcessor uses NotificationRepository
        EmailGateway implements NotificationGateway
        SmsGateway implements NotificationGateway
        PushGateway implements NotificationGateway
        RetryableGatewayDecorator implements NotificationGateway
      `),
      concurrency: [guard("NotificationRepository", "unique-constraint")],
      failures: [
        plan("dependency-failure", "Provider returns 503", "retry-with-backoff"),
        plan("duplicate-event", "Broker delivers twice", "idempotency-key"),
        plan("retries-exhausted", "Gave up", "dead-letter"),
        plan("invalid-input", "Hard bounce", "reject-with-error")
      ]
    }),
    expected: []
  },
  {
    id: "NS-T2",
    problemId: "notification-service",
    title: "Observer pattern without queue, history or deduplication",
    design: design({
      deployment: "single-process",
      components: [
        cls("NotificationSubject", "observers: List<NotificationObserver>", "notifyAll(text)"),
        iface("NotificationObserver", "update(text)"),
        cls("EmailObserver", "", "update(text)"),
        cls("SmsObserver", "", "update(text)"),
        cls("PushObserver", "", "update(text)"),
        cls("UserPreferences", "userId, wantsEmail, wantsSms")
      ],
      relations: rel(`
        EmailObserver implements NotificationObserver
        SmsObserver implements NotificationObserver
        PushObserver implements NotificationObserver
        NotificationSubject uses UserPreferences
      `),
      concurrency: [],
      failures: []
    }),
    // update() is how an observer sends, so sending exists and channels can be added.
    expected: ["NS-R4", "NS-R5", "NS-M1", "NS-M2", "NS-K1", "NS-F1", "NS-F2", "NS-F4", "NS-F5"]
  },
  {
    id: "NS-T3",
    problemId: "notification-service",
    title: "Queue-based, service bound to Firebase, channels look up preferences",
    design: design({
      deployment: "multi-instance",
      components: [
        cls("AlertService", "", "queueAlert(alert)"),
        cls("Alert", "id, body, state"),
        cls("AlertQueue", "", "enqueue(alert)"),
        cls("AlertWorker", "sentIds", "processNext(), wasAlreadySent(id)"),
        iface("AlertChannel", "deliver(alert)"),
        cls("MailAlertChannel", "", "deliver(alert), isMuted(user)"),
        cls("SmsAlertChannel", "", "deliver(alert), isMuted(user)"),
        cls("PushAlertChannel", "", "deliver(alert), isMuted(user)"),
        cls("AlertTemplate", "text"),
        cls("MuteSettings", "user, channel"),
        ext("Firebase")
      ],
      relations: rel(`
        MailAlertChannel implements AlertChannel
        SmsAlertChannel implements AlertChannel
        PushAlertChannel implements AlertChannel
        AlertService uses AlertQueue
        AlertWorker uses AlertQueue
        AlertWorker uses AlertChannel
        AlertWorker uses Firebase
        AlertWorker uses AlertTemplate
        MailAlertChannel uses MuteSettings
      `),
      concurrency: [guard("AlertQueue", "single-consumer")],
      failures: [
        plan("dependency-failure", "Firebase outage", "retry-with-backoff"),
        plan("retries-exhausted", "Ten attempts failed", "ignore"),
        plan("invalid-input", "Unregistered device", "retry-with-backoff")
      ]
    }),
    expected: ["NS-S2", "NS-C1", "NS-F2", "NS-F5"]
  }
];

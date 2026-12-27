# Problem specifications

Generated from `server/src/engine/problems` by `npm run benchmark -- --write`.

## Parking Lot

### Functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| PL-FR1 | Support multiple floors | PL-R1 |
| PL-FR2 | Support different vehicle types | PL-R2 |
| PL-FR3 | Assign appropriate parking spots | PL-R3 |
| PL-FR4 | Generate parking tickets | PL-R4 |
| PL-FR5 | Calculate parking fees | PL-R5 |
| PL-FR6 | Free the spot when the vehicle leaves (implied by FR3) | PL-R6 |

### Non-functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| PL-NFR1 | Several entrances can work at the same moment | PL-K1 |
| PL-NFR2 | Finding a spot stays fast in a large lot | Not checked. Speed depends on data structures and load, which a structural description does not show. |

### Domain entities

parking lot, floor, parking spot, vehicle, parking ticket, payment.

### Invariants

| ID | Item | Checked by |
| --- | --- | --- |
| PL-INV1 | A spot holds at most one vehicle | PL-M1, PL-K1 |
| PL-INV2 | A vehicle is only given a spot that it fits | PL-M2 |
| PL-INV3 | A spot becomes free again after its vehicle leaves | PL-R6 |
| PL-INV4 | A vehicle has at most one open ticket | Not checked. The submission format has no way to state uniqueness rules between objects. |

### Architectural decisions

| ID | Decision | Verdict | Why | Checked by |
| --- | --- | --- | --- | --- |
| PL-D1 | Pricing behind an interface, or as a rate table | valid | Prices change on their own schedule, and both forms allow that without editing the lot. | Must raise nothing |
| PL-D2 | ParkingLot as a facade that forwards calls | valid | One entry point is convenient, and the work still lives elsewhere. | Must raise nothing |
| PL-D3 | Vehicle subclasses, or one Vehicle with a type field | valid | Both represent the types. The choice only matters once behaviour differs. | Must raise nothing |
| PL-D4 | A vehicle, spot, floor or ticket that calculates the fee | invalid | Every price change would then edit a class that records facts. | PL-S1 |
| PL-D5 | One class that allocates, issues tickets, prices and takes payment | invalid | Four reasons to change meet in one place. | PL-S3 |
| PL-D6 | ParkingFloor extends ParkingLot | invalid | A floor is part of a lot. Inheritance would give it everything a lot can do. | PL-A1 |
| PL-D7 | A vehicle that knows the lot or its floors | invalid | The vehicle could then not be reused or tested without a lot. | PL-S2, PL-C1 |

### Concurrency scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| PL-CS1 | Two entrances choose the last free spot at the same moment | PL-K1 |

### Failure scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| PL-FS1 | The lot, or every suitable spot, is full | PL-F1 |
| PL-FS2 | Payment fails at the exit | PL-F2 |
| PL-FS3 | The driver loses the ticket | PL-F3 |

### Extensibility

| ID | Item | Checked by |
| --- | --- | --- |
| PL-EX1 | Add weekend or per-vehicle pricing without editing existing classes | PL-C2, PL-E1 |
| PL-EX2 | Change how a spot is chosen, for example nearest to the exit | PL-E2 |

### Rubric

This problem is mostly about giving each class one job, so requirements and responsibilities carry the most weight.

| Category | Weight |
| --- | --- |
| requirements | 25 |
| domain-model | 10 |
| responsibilities | 20 |
| coupling | 10 |
| abstraction | 5 |
| concurrency | 10 |
| failure-handling | 10 |
| extensibility | 10 |

### Rules

| ID | What a design should show | Category | Severity |
| --- | --- | --- | --- |
| PL-R1 | Floors are part of the model | requirements | major |
| PL-R2 | Vehicles are part of the model | requirements | major |
| PL-R3 | A spot can be assigned | requirements | critical |
| PL-R4 | Parking produces a ticket | requirements | major |
| PL-R5 | The fee is calculated | requirements | major |
| PL-R6 | A spot is freed on exit | requirements | major |
| PL-M1 | A spot is its own object | domain-model | major |
| PL-M2 | Spots and vehicles can be matched by size | domain-model | major |
| PL-S1 | Records do not calculate prices | responsibilities | major |
| PL-S2 | Vehicles and tickets do not choose spots | responsibilities | major |
| PL-S3 | No component does most of the work | responsibilities | major |
| PL-C1 | Vehicles do not know the building | coupling | major |
| PL-C2 | Pricing is used through its abstraction | coupling | major |
| PL-A1 | Inheritance is not used for containment | abstraction | major |
| PL-A2 | Plain data has no needless interface | abstraction | minor |
| PL-K1 | Two entrances cannot take one spot | concurrency | critical |
| PL-F1 | A full lot is handled | failure-handling | major |
| PL-F2 | A failed payment is handled | failure-handling | major |
| PL-F3 | A lost ticket is handled | failure-handling | minor |
| PL-E1 | Pricing can vary | extensibility | major |
| PL-E2 | Spot selection can vary | extensibility | minor |

## Movie Ticket Booking

### Functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| MB-FR1 | Browse movies and shows | MB-R1, MB-M1 |
| MB-FR2 | Show seat availability | MB-R2, MB-M2 |
| MB-FR3 | Hold seats during payment | MB-R3 |
| MB-FR4 | Release seats when a hold expires | MB-F1 |
| MB-FR5 | Prevent double booking | MB-K1 |
| MB-FR6 | Support cancellation and refund | MB-R4, MB-R5 |

### Non-functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| MB-NFR1 | Booking stays correct on the deployment that the learner declares | MB-K1 |
| MB-NFR2 | Seat maps load quickly when a popular show opens | Not checked. This needs load figures and a caching design, which the format does not describe. |

### Domain entities

movie, cinema, screen, show, seat, seat for one show, booking, seat hold, payment, user.

### Invariants

| ID | Item | Checked by |
| --- | --- | --- |
| MB-INV1 | For one show, a seat belongs to at most one active hold or booking | MB-K1 |
| MB-INV2 | Seat availability belongs to a show, not to the physical seat | MB-M1, MB-M2 |
| MB-INV3 | Every hold ends: it is confirmed, released or expired | MB-F1 |
| MB-INV4 | One payment confirms at most one booking, however often the provider reports it | MB-F3 |
| MB-INV5 | A group of seats is held completely or not at all | Not checked. The format names a mechanism but not its scope, so partial holds cannot be ruled out. |

### Architectural decisions

| ID | Decision | Verdict | Why | Checked by |
| --- | --- | --- | --- | --- |
| MB-D1 | A record per show and seat, such as ShowSeat | valid | The same chair has a different status at 6 pm and at 9 pm. | Must raise nothing |
| MB-D2 | A hold as its own object, or as a state of ShowSeat with an expiry time | valid | Both make the hold visible and let it end. | Must raise nothing |
| MB-D3 | A database constraint instead of a lock | valid | It holds for every instance and survives a crash. | Must raise nothing |
| MB-D4 | Status stored on the physical Seat | invalid | Booking the seat for one show would block it for all of them. | MB-M2 |
| MB-D5 | A lock in process memory on several instances | invalid | Each instance has its own lock, so two users can still take one seat. | MB-K1 |
| MB-D6 | A booking that charges the card itself | invalid | The record would depend on a payment provider, and tests would need one. | MB-S1 |
| MB-D7 | Booking code tied to one payment provider | invalid | Replacing the provider would mean editing the booking flow. | MB-C2, MB-E2 |

### Concurrency scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| MB-CS1 | Two users choose the same seat at the same moment | MB-K1 |
| MB-CS2 | A payment succeeds at the moment its hold expires | Not checked. The order of steps is not part of the format. The failure plan MB-F4 covers the result, not the race. |

### Failure scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| MB-FS1 | The user leaves during payment | MB-F1 |
| MB-FS2 | The payment is declined | MB-F2 |
| MB-FS3 | The payment provider reports the same payment twice | MB-F3 |
| MB-FS4 | The payment arrives after the hold has expired | MB-F4 |

### Extensibility

| ID | Item | Checked by |
| --- | --- | --- |
| MB-EX1 | Add weekend prices, seat classes or offers | MB-C3, MB-E1 |
| MB-EX2 | Add or replace a payment provider | MB-C2, MB-C3, MB-E2 |

### Rubric

Double booking is the heart of this problem, so the seat model, concurrency and failure handling together make up half of the score.

| Category | Weight |
| --- | --- |
| requirements | 20 |
| domain-model | 15 |
| responsibilities | 10 |
| coupling | 10 |
| abstraction | 5 |
| concurrency | 20 |
| failure-handling | 15 |
| extensibility | 5 |

### Rules

| ID | What a design should show | Category | Severity |
| --- | --- | --- | --- |
| MB-R1 | Shows can be browsed | requirements | major |
| MB-R2 | Seats are part of the model | requirements | major |
| MB-R3 | Seats are held during payment | requirements | critical |
| MB-R4 | A booking can be cancelled | requirements | major |
| MB-R5 | A payment can be refunded | requirements | major |
| MB-M1 | A show is its own object | domain-model | major |
| MB-M2 | Availability belongs to the show | domain-model | critical |
| MB-S1 | Records do not take payments | responsibilities | major |
| MB-S2 | No component does most of the work | responsibilities | major |
| MB-C1 | The catalogue does not know about bookings | coupling | major |
| MB-C2 | The payment provider sits behind an adapter | coupling | major |
| MB-C3 | Payment and pricing are used through their abstractions | coupling | major |
| MB-A1 | Inheritance is not used for links | abstraction | major |
| MB-A2 | Plain data has no needless interface | abstraction | minor |
| MB-K1 | Two users cannot take one seat | concurrency | critical |
| MB-F1 | An abandoned hold ends | failure-handling | critical |
| MB-F2 | A declined payment is handled | failure-handling | major |
| MB-F3 | A repeated payment report is harmless | failure-handling | major |
| MB-F4 | A late payment is handled | failure-handling | minor |
| MB-E1 | Pricing can vary | extensibility | minor |
| MB-E2 | The payment provider can vary | extensibility | major |

## Rate Limiter

### Functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| RL-FR1 | Limit requests per client | RL-R2 |
| RL-FR2 | Configure limits per client | RL-R3 |
| RL-FR3 | Support token bucket and sliding window algorithms | RL-R4, RL-M1 |
| RL-FR4 | Reject requests over the limit | RL-R1 |
| RL-FR5 | Stay correct under concurrent requests | RL-K1 |

### Non-functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| RL-NFR1 | One busy client does not slow the others down | RL-K2 |
| RL-NFR2 | Memory does not grow with every client ever seen | RL-F1 |
| RL-NFR3 | Time-based behaviour can be tested without waiting | RL-M2 |
| RL-NFR4 | The limiter runs inside the process and needs no network call | RL-C1 |

### Domain entities

limiter, limiting algorithm, limit rule, client's state, clock, state store, client.

### Invariants

| ID | Item | Checked by |
| --- | --- | --- |
| RL-INV1 | A client never gets more than its limit, also when requests arrive together | RL-K1 |
| RL-INV2 | One client's requests never use another client's allowance | RL-R2 |
| RL-INV3 | A bucket never holds more tokens than its capacity | Not checked. This is a property of the refill arithmetic, so it belongs in unit tests of the code. |

### Architectural decisions

| ID | Decision | Verdict | Why | Checked by |
| --- | --- | --- | --- | --- |
| RL-D1 | Algorithms behind one interface | valid | The caller asks one question, and each algorithm answers it in its own way. | RL-M1, RL-E1 |
| RL-D2 | A lock per client, or an atomic update of the client's state | valid | Unrelated clients do not wait for each other. | RL-K2 |
| RL-D3 | Time passed in, as a clock or as an argument | valid | Tests can move time forward at once. | RL-M2 |
| RL-D4 | A ConcurrentHashMap as the only protection | invalid | Reading the count and writing it back are two calls. Another thread fits between them. | RL-K1 |
| RL-D5 | One lock around the whole limiter | invalid | It is correct, but every client waits in one queue. | RL-K2 |
| RL-D6 | A limiter tied to Redis | invalid | The problem asks for an in-process limiter, and each decision would now need the network. | RL-C1 |
| RL-D7 | A rule object that makes the decision | invalid | Configuration would then hold changing state. | RL-S1 |

### Concurrency scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| RL-CS1 | Two requests from one client compete for the last token | RL-K1 |
| RL-CS2 | The first two requests of a new client both create its state | Not checked. The format names what is protected, not how state is created. |

### Failure scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| RL-FS1 | Clients that never return leave state behind | RL-F1 |
| RL-FS2 | A client has no configured limit | RL-F2 |
| RL-FS3 | The system clock moves backwards | RL-F3 |

### Extensibility

| ID | Item | Checked by |
| --- | --- | --- |
| RL-EX1 | Add an algorithm, such as leaky bucket, without editing the caller | RL-C2, RL-E1 |

### Rubric

The class model is small. Correct counting under concurrent requests is the hard part, so it weighs as much as the requirements.

| Category | Weight |
| --- | --- |
| requirements | 25 |
| domain-model | 10 |
| responsibilities | 5 |
| coupling | 10 |
| abstraction | 5 |
| concurrency | 25 |
| failure-handling | 10 |
| extensibility | 10 |

### Rules

| ID | What a design should show | Category | Severity |
| --- | --- | --- | --- |
| RL-R1 | A request gets a decision | requirements | critical |
| RL-R2 | State is kept per client | requirements | critical |
| RL-R3 | Limits can differ by client | requirements | major |
| RL-R4 | Both algorithms exist | requirements | major |
| RL-M1 | The algorithm is a part of its own | domain-model | major |
| RL-M2 | Time can be controlled in tests | domain-model | major |
| RL-S1 | Configuration does not make decisions | responsibilities | major |
| RL-C1 | The limiter needs no network | coupling | major |
| RL-C2 | Algorithms are used through their abstraction | coupling | major |
| RL-C3 | Rules and clocks know nothing about the limiter | coupling | major |
| RL-A1 | Plain data has no needless interface | abstraction | minor |
| RL-K1 | Check and update are one step | concurrency | critical |
| RL-K2 | Clients do not wait for each other | concurrency | minor |
| RL-F1 | State of idle clients is removed | failure-handling | major |
| RL-F2 | A client without a rule is handled | failure-handling | minor |
| RL-F3 | A clock that moves backwards is handled | failure-handling | minor |
| RL-E1 | Algorithms can be added | extensibility | major |

## Notification Service

### Functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| NS-FR1 | Send email, SMS and push notifications | NS-R1, NS-R2 |
| NS-FR2 | Respect user channel preferences | NS-R3 |
| NS-FR3 | Use message templates | NS-R4 |
| NS-FR4 | Retry failed deliveries | NS-F1 |
| NS-FR5 | Avoid duplicate notifications | NS-R5, NS-F3 |
| NS-FR6 | Add new channels easily | NS-C1, NS-C2, NS-E1 |

### Non-functional requirements

| ID | Item | Checked by |
| --- | --- | --- |
| NS-NFR1 | A slow provider does not block the application that sends the notification | NS-F4 |
| NS-NFR2 | Support can find out what happened to a message | NS-M1 |
| NS-NFR3 | Urgent messages overtake bulk messages | Not checked. Priority is one of several valid answers, and the problem statement does not require it. |

### Domain entities

notification, channel, recipient, user preferences, template, queue, delivery record.

### Invariants

| ID | Item | Checked by |
| --- | --- | --- |
| NS-INV1 | One request reaches a user at most once per channel, as far as the service can tell | NS-R5, NS-K1 |
| NS-INV2 | A channel that the user turned off is never used | NS-R3, NS-S2 |
| NS-INV3 | Every accepted message ends as delivered or as a visible failure | NS-M1, NS-F2 |

### Architectural decisions

| ID | Decision | Verdict | Why | Checked by |
| --- | --- | --- | --- | --- |
| NS-D1 | One channel interface with an implementation per channel | valid | A new channel is a new class, and nothing else changes. | NS-E1 |
| NS-D2 | A queue between accepting and delivering | valid | The caller does not wait for a provider, and messages survive a restart. | NS-F4 |
| NS-D3 | At-least-once delivery with deduplication | valid | Exactly-once delivery to an outside provider cannot be guaranteed. | NS-R5 |
| NS-D4 | EmailNotification, SmsNotification and PushNotification as subclasses | invalid | It mixes what to say with how to send it. One message on two channels becomes two objects. | NS-A1 |
| NS-D5 | A notification that sends itself | invalid | The message would depend on providers and credentials. | NS-S1, NS-C3 |
| NS-D6 | Retries without deduplication | invalid | A timeout does not mean that the message was not sent. | NS-F3 |
| NS-D7 | Channels that check preferences | invalid | Each new channel would have to repeat the check, and one will forget. | NS-S2 |

### Concurrency scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| NS-CS1 | Two workers pick up the same message | NS-K1 |

### Failure scenarios

| ID | Item | Checked by |
| --- | --- | --- |
| NS-FS1 | A provider is down or slow | NS-F1 |
| NS-FS2 | Every retry has failed | NS-F2 |
| NS-FS3 | The address is invalid, so retrying cannot help | NS-F5 |

### Extensibility

| ID | Item | Checked by |
| --- | --- | --- |
| NS-EX1 | Add WhatsApp without editing the sending flow | NS-C2, NS-E1 |

### Rubric

Sending is easy; recovering is not. Failure handling carries the most weight, followed by keeping channels independent.

| Category | Weight |
| --- | --- |
| requirements | 20 |
| domain-model | 5 |
| responsibilities | 15 |
| coupling | 15 |
| abstraction | 5 |
| concurrency | 5 |
| failure-handling | 25 |
| extensibility | 10 |

### Rules

| ID | What a design should show | Category | Severity |
| --- | --- | --- | --- |
| NS-R1 | Email, SMS and push are supported | requirements | critical |
| NS-R2 | A notification can be sent | requirements | critical |
| NS-R3 | Preferences are respected | requirements | major |
| NS-R4 | Templates are used | requirements | major |
| NS-R5 | Duplicates are recognised | requirements | major |
| NS-M1 | The result of a delivery is recorded | domain-model | major |
| NS-M2 | A notification is its own object | domain-model | minor |
| NS-S1 | Messages do not send themselves | responsibilities | major |
| NS-S2 | Channels only deliver | responsibilities | major |
| NS-S3 | No component does most of the work | responsibilities | major |
| NS-C1 | Providers sit behind a channel | coupling | major |
| NS-C2 | Channels are used through their abstraction | coupling | major |
| NS-C3 | Data does not depend on delivery | coupling | major |
| NS-A1 | Notifications are not subclassed by channel | abstraction | major |
| NS-A2 | Plain data has no needless interface | abstraction | minor |
| NS-K1 | Two workers cannot send one message | concurrency | major |
| NS-F1 | A provider failure is handled | failure-handling | major |
| NS-F2 | Exhausted retries are handled | failure-handling | major |
| NS-F3 | Retries cannot send twice | failure-handling | critical |
| NS-F4 | A slow provider does not block the caller | failure-handling | major |
| NS-F5 | An invalid address is not retried | failure-handling | minor |
| NS-E1 | Channels can be added | extensibility | major |

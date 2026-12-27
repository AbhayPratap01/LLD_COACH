import { Problem } from "../domain/Problem.js";
import type { ProblemRepository } from "../repositories/ProblemRepository.js";

const problems = [
  new Problem({
    id: "parking-lot",
    title: "Parking Lot",
    slug: "parking-lot",
    difficulty: "medium",
    description:
      "Design a parking lot system that can manage multiple floors, vehicle types, parking spots, tickets, and parking fees.",
    requirements: [
      "Support multiple floors",
      "Support different vehicle types",
      "Assign appropriate parking spots",
      "Generate parking tickets",
      "Calculate parking fees"
    ],
    evaluationHints: [
      {
        criterion: "Responsibility Assignment",
        description:
          "Look for focused responsibilities across parking, vehicles, tickets, and pricing."
      },
      {
        criterion: "Extensibility",
        description:
          "Consider whether new vehicle types or pricing strategies can be added."
      }
    ]
  }),

  new Problem({
    id: "elevator-system",
    title: "Elevator System",
    slug: "elevator-system",
    difficulty: "medium",
    description:
      "Design an elevator system that manages multiple elevators and responds to floor requests efficiently.",
    requirements: [
      "Support multiple elevators",
      "Accept internal floor requests",
      "Accept external up/down requests",
      "Track elevator state",
      "Assign requests to elevators"
    ],
    evaluationHints: [
      {
        criterion: "Responsibility Assignment",
        description:
          "Separate elevator state, request handling, and scheduling responsibilities."
      },
      {
        criterion: "Extensibility",
        description:
          "Consider whether scheduling strategies can evolve independently."
      }
    ]
  }),

  new Problem({
    id: "vending-machine",
    title: "Vending Machine",
    slug: "vending-machine",
    difficulty: "easy",
    description:
      "Design a vending machine that accepts money, allows product selection, dispenses products, and returns change.",
    requirements: [
      "Display available products",
      "Accept money",
      "Allow product selection",
      "Dispense products",
      "Return change",
      "Handle unavailable products"
    ],
    evaluationHints: [
      {
        criterion: "Encapsulation & Abstraction",
        description:
          "Consider how machine state and payment behavior are modeled."
      }
    ]
  }),

  new Problem({
    id: "splitwise",
    title: "Splitwise",
    slug: "splitwise",
    difficulty: "medium",
    description:
      "Design an expense sharing system where users can create expenses and track balances between participants.",
    requirements: [
      "Support multiple users",
      "Create shared expenses",
      "Support different split types",
      "Track user balances",
      "Show who owes whom"
    ],
    evaluationHints: [
      {
        criterion: "Extensibility",
        description:
          "Consider whether new expense split strategies can be introduced."
      },
      {
        criterion: "Coupling & Cohesion",
        description:
          "Keep expense calculation separate from user and balance management."
      }
    ]
  }),

  new Problem({
    id: "tic-tac-toe",
    title: "Tic-Tac-Toe",
    slug: "tic-tac-toe",
    difficulty: "easy",
    description:
      "Design a two-player Tic-Tac-Toe game that validates moves, detects a result, and could grow to larger boards.",
    requirements: [
      "Represent the board and players",
      "Validate each move",
      "Alternate turns",
      "Detect a win or a draw",
      "Support larger boards"
    ],
    evaluationHints: [
      {
        criterion: "Encapsulation & Abstraction",
        description:
          "Check that board state cannot be changed without validation."
      },
      {
        criterion: "Extensibility",
        description:
          "Consider whether win rules and board size can change."
      }
    ]
  }),

  new Problem({
    id: "rate-limiter",
    title: "Rate Limiter",
    slug: "rate-limiter",
    difficulty: "medium",
    description:
      "Design an in-process rate limiter that decides whether a client's request is allowed, with rules that differ by client.",
    requirements: [
      "Limit requests per client",
      "Configure limits per client",
      "Support token bucket and sliding window algorithms",
      "Reject requests over the limit",
      "Stay correct under concurrent requests"
    ],
    evaluationHints: [
      {
        criterion: "Extensibility",
        description:
          "Consider whether algorithms sit behind one interface."
      },
      {
        criterion: "Edge Cases & Testability",
        description:
          "Look for an injectable clock, window boundaries and concurrency."
      }
    ]
  }),

  new Problem({
    id: "movie-ticket-booking",
    title: "Movie Ticket Booking",
    slug: "movie-ticket-booking",
    difficulty: "hard",
    description:
      "Design a movie ticket booking system in which many users may try to book the same seats at the same time.",
    requirements: [
      "Browse movies and shows",
      "Show seat availability",
      "Hold seats during payment",
      "Release seats when a hold expires",
      "Prevent double booking",
      "Support cancellation and refund"
    ],
    evaluationHints: [
      {
        criterion: "Responsibility Assignment",
        description:
          "Separate shows, seat holds, bookings and payments."
      },
      {
        criterion: "Edge Cases & Testability",
        description:
          "Look for concurrent holds, expiry and failed payments."
      }
    ]
  }),

  new Problem({
    id: "notification-service",
    title: "Notification Service",
    slug: "notification-service",
    difficulty: "hard",
    description:
      "Design a service that sends notifications over several channels, respects user preferences, and recovers from provider failures.",
    requirements: [
      "Send email, SMS and push notifications",
      "Respect user channel preferences",
      "Use message templates",
      "Retry failed deliveries",
      "Avoid duplicate notifications",
      "Add new channels easily"
    ],
    evaluationHints: [
      {
        criterion: "Coupling & Cohesion",
        description:
          "Keep channels, templates, preferences and retries independent."
      },
      {
        criterion: "Extensibility",
        description:
          "Consider whether a channel can be added without changing existing code."
      }
    ]
  })
];

/** Safe to run repeatedly: problems are matched by slug. */
export async function seedProblems(repository: ProblemRepository): Promise<number> {
  for (const problem of problems) {
    await repository.save(problem);
  }

  return problems.length;
}

# Design decisions

## Structure

LLD Coach is a modular monolith. One small product does not need separate services, but its parts still have clear boundaries:

| Layer | Responsibility |
|---|---|
| Routes and controllers | HTTP: read input, validate it, return a response |
| `AttemptService` | The steps of a use case |
| Domain | `Attempt` and its rules, `Submission`, `Evaluation`, `Problem` |
| Evaluators | Turn a submission into an evaluation |
| Repositories | Storage, behind interfaces |

`config/container.ts` is the only place that chooses implementations.

## Attempt states

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> submitted: submit
    submitted --> evaluating: evaluate
    evaluating --> completed: success
    evaluating --> failed: error or restart
    failed --> evaluating: retry
```

The rules live in `Attempt`, not in the controllers, so no route can skip them. A submitted design is locked so that its score always matches its text. Improving a design creates a new attempt.

## Decisions and trade-offs

**Strategy pattern for evaluators.** Rule-based, AI and hybrid evaluators share one interface. The service does not know which one it uses.

**Rules as the fallback.** An AI service can be slow, down or wrong. The rules always give a result, at the cost of shallower feedback. Each evaluation stores its source, and the page shows it.

**Different criteria for each evaluator.** Rules can count classes and relationships, but they cannot judge coupling or extensibility. They score only what they can check, so an AI score and a rule-based score should not be compared directly.

**Strict checks on AI output.** The response must match a schema, contain every rubric criterion, and stay within each maximum score. The server calculates the total. The prompt marks the learner's text as untrusted, which lowers the risk of prompt injection but does not remove it.

**Atomic claim before evaluation.** Two requests can both read an attempt as "submitted". One conditional update decides which may continue, so an evaluation is neither run nor paid for twice.

**In-memory storage by default.** Anyone can run the project with no setup, and API tests are fast. The same tests run against MongoDB in CI so that the two stay consistent.

**Anonymous learner ID.** The browser creates a random ID, and the server returns 404 for other learners' attempts. This keeps visitors apart without a sign-up form. It is not authentication: anyone who has the ID can use it.

**A separate engine for structured designs.** The text rules cannot tell a good design from a long one. The [evaluation engine](docs/evaluation-engine/README.md) takes structured input, has its own rules for each problem, and publishes its error rates. It is a pure module: it does not know about HTTP, storage or attempts.

## If this grew

- Real accounts, to use history on several devices
- A job queue for evaluations. The server now marks interrupted evaluations as failed when it starts, which assumes a single instance
- A shared store for rate limits, for the same reason

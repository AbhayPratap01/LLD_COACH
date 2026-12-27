# Design evaluation engine

The engine reads a structured design and says what is missing or wrong, with evidence. It uses fixed rules and no AI model, so the same design always gets the same result.

It covers four problems: Parking Lot, Movie Ticket Booking, Rate Limiter and Notification Service. [PROBLEMS.md](PROBLEMS.md) lists the requirements, invariants, decisions, scenarios, rubric and rules for each one.

## Try it

From the `server` folder:

```bash
npm run evaluate -- MB-04                      # a design from the benchmark
npm run evaluate -- parking-lot design.json    # your own design
npm run evaluate -- MB-04 --json               # the full report
npm run benchmark                              # precision and false positives
```

Over HTTP, send a design to `POST /api/problems/:id/design-evaluations`. The server stores nothing. The input format is in [submission.schema.json](submission.schema.json), and [dataset.json](dataset.json) contains 60 examples.

## How it works

```mermaid
flowchart LR
    I[Design as JSON] --> V[Validate]
    V --> G[DesignGraph:<br/>names become concepts<br/>and capabilities]
    G --> R[Rules of this problem]
    R --> S[Score and verdict]
    S --> O[Report as JSON]
    P[Problem spec] --> G
    P --> R
    P --> S
```

1. **Validate.** A relation to a component that does not exist is an input error, not a design fault.
2. **Read.** `DesignGraph` works out what each name means for this problem. `ParkingBay` is a spot, and `FeeStrategy.calculate()` calculates a fee. All rules share this reading, and the report shows it.
3. **Check.** Each rule returns one of four answers: passed, failed, inconclusive or not applicable.
4. **Score.** Rules add up to a score for each category, and the problem's rubric weighs the categories.

| Folder | Contents |
|---|---|
| `core/` | Input format, graph, building blocks for rules, scoring. Knows no problem. |
| `problems/` | One file per problem: its specification, vocabulary, rubric and rules |
| `benchmark/` | Labelled designs, metrics and report |

## Decisions

**Structured input instead of text.** Rules cannot understand an essay, and keyword matching rewards long answers. The cost is more work for the learner, because the app has no form for this format yet.

**One rule set per problem.** Shared building blocks, such as "this concept must not do this work", keep the code small. Which concept, which work, how serious it is and why come from the problem. Some rules exist only once: seat status must belong to a show, retries need deduplication, a mutex in a client's own bucket is fine but one around the whole limiter is not.

**The last noun decides what a name means.** `SpotAllocator` contains "spot" but is an allocator. English names put the main noun last, so the engine matches the end of a name.

**Forwarding is not doing.** `ParkingLot.park()` may pass the call to an allocator. A method that names its delegate, or a component that depends on another provider of the same work, is not blamed for that work.

**Locks are judged by where the design runs.** A mutex is right in one process and wrong on several instances, so the design must state its deployment. The engine also knows answers that only look right, such as a concurrent map around a check and an update.

**The engine may say "I cannot tell".** If a lock protects a component that it does not recognise, it gives no verdict on it. If it decides fewer than 60% of the rules, it gives no score.

**Certainty is part of a finding.** "Vehicle calculates the fee" is definite. "Nothing calculates the fee" is only possible when the design contains names that the engine did not recognise.

**Scores have a ceiling.** A design with a critical finding gets at most 59, because a system that sells a seat twice should not pass for tidy classes. A design with a major finding is never called strong.

**Every specification item is accounted for.** A test fails if an item has no rule and no written reason why it is not checked.

## Benchmark

There are 60 designs. For each one, the label lists the rules that a reviewer would raise. A wrong finding is a false positive, and a missing one is a miss.

| Step | Designs | Precision | Recall | False-positive rate |
|---|---|---|---|---|
| Rule set 1.0.0, first run on 20 unseen designs | 20 | 70.4% | 98.7% | 9.8% |
| **Rule set 1.1.0, first run on 12 new unseen designs** | 12 | **83.6%** | 92.0% | 4.7% |
| Rule set 1.1.0 on the 48 designs used to write it | 48 | 100% | 100% | 0% |

Use the second row. The last row only shows that the rules do what was intended. [RESULTS.md](RESULTS.md) has the intervals, the results per problem and every error.

Each unseen set was committed before the engine ran on it, so the Git history shows the order. The first set found two design mistakes. Free-text failure descriptions caused 16 of the 32 wrong findings, so failures now have a fixed kind. Locks on unknown components were reported as missing, so the engine now abstains.

## Limitations

- **Small and not independent.** The same author wrote the rules, the designs and the labels, with an AI coding assistant. With 12 designs, the 95% interval for precision is 72% to 91%. No outside reviewer has checked the labels, and no real learner submissions are included.
- **It depends on names.** Most wrong findings say that something is missing when it has an unusual name, such as `Performance` for a show. Among unseen designs, 43 of 47 definite findings were right, but only 3 of 8 possible ones.
- **English only.**
- **It believes the design.** A learner can declare a row lock without knowing how to write one. The engine checks a description, not code.
- **It can be gamed.** Someone who has read the rules can write a design that passes.
- **The fixed lists give hints.** Seeing "late-event" as a kind of failure may remind a learner to handle it.
- **It does not see the order of steps,** so races between steps, partial seat holds and idempotent flows are not checked. PROBLEMS.md marks each of these as not checked.
- **Some rules are opinions.** Reviewers may disagree on whether a ticket may calculate its own fee. PROBLEMS.md gives the reason for each decision.
- **Severity points, rubric weights and thresholds are judgement calls.** They have not been calibrated against human scores.

## Adding a problem

1. Write a spec in `problems/` and add it to `index.ts`. The tests then require a rule or a reason for every item.
2. Add golden and faulty designs to the development set until every rule fires at least once.
3. Commit, then write new held-out designs, label them, commit again, and only then run the benchmark.
4. Record the first result, also if it is bad. To learn from a held-out design, move it to the development set and replace it.

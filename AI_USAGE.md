# How AI tools were used

AI tools were used as an engineering assistant on this project.

**August 2026, first version.** AI helped explore architecture options, write code, suggest test cases, debug and review. This included the modular monolith structure and the shared `Evaluator` interface.

**December 2026, revision.** An AI coding assistant reviewed the project, then wrote most of the changes:

- Fixed the AI review, which never ran because its mock used the wrong criteria names, and replaced the mock with a real client
- Fixed drafts that could not be resumed, failed evaluations that could not be retried, and a broken start command
- Separated learners, added input validation, rate limits and safe error messages
- Made the rules stricter, so generic words no longer earn credit
- Split the client into components, added four problems, and added API, storage and AI client tests
- Rewrote the documentation

**December 2026, evaluation engine.** An AI coding assistant wrote the specifications, rules, benchmark designs, labels, tests and documentation, following a brief from the project owner. The labels have not been checked by an independent reviewer.

The changes were checked with type checking, linting, automated tests and a browser run of the full learner flow.

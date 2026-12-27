# LLD Coach

[![CI](https://github.com/AbhayPratap01/LLD_COACH/actions/workflows/ci.yml/badge.svg)](https://github.com/AbhayPratap01/LLD_COACH/actions/workflows/ci.yml)

Practise low-level design the way you practise coding problems: choose a problem, write your design, get scored feedback, and improve it in the next attempt.

**[Try the live demo](https://lld-coach-aa4y.onrender.com/)**. It runs on a free server, so the first load can take about a minute. The demo uses rule-based feedback, and its history resets when the server restarts.

![Dashboard with recent attempts](screenshots/dashboard.png)

## What it does

- **Eight problems**, from Tic-Tac-Toe to Movie Ticket Booking, each with clear requirements
- **Structured answers**: assumptions, classes, relationships and reasoning
- **Feedback with evidence**: a score, a concern and a suggestion for each criterion
- **Two evaluators**: an optional AI review, and built-in rules that always work
- **[Design evaluation engine](docs/evaluation-engine/README.md)**: 81 problem-specific rules for four problems, measured against a benchmark (API and command line)
- **Drafts and history**: continue a draft, retry a failed evaluation, or start a new attempt from an earlier design

| Write a design | Read the feedback |
|---|---|
| ![Design editor](screenshots/designing-problem.png) | ![Design review](screenshots/evaluation.png) |

## Run it

You need Node.js 22.12 or later. No database or API key is required.

```bash
git clone https://github.com/AbhayPratap01/LLD_COACH.git
cd LLD_COACH
npm run setup
npm run build
npm start
```

Open http://localhost:5000. Without a database, attempts are kept in memory and lost on restart.

To keep data or turn on AI review, copy `server/.env.example` to `server/.env` and fill it in:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Stores problems, attempts and evaluations in MongoDB |
| `AI_API_KEY`, `AI_MODEL` | Turn on AI review |
| `AI_BASE_URL` | Any OpenAI-compatible chat completions API |

For development, run `npm run dev` in `server` and in `client`. The client forwards `/api` to port 5000.

To deploy it as one service on Render, create a Blueprint from [`render.yaml`](render.yaml).

## How it works

```mermaid
flowchart LR
    UI[React client] --> API[Express API]
    API --> S[AttemptService]
    S --> R[(Repositories:<br/>MongoDB or memory)]
    S --> H[HybridEvaluator]
    H --> AI[AIEvaluator]
    H --> RB[RuleBasedEvaluator]
    AI -. on any failure .-> RB
```

- `Attempt` controls its own states: draft, submitted, evaluating, completed or failed. Invalid moves are rejected.
- Evaluators share one interface. If the AI times out or returns something invalid, the learner still gets the rule-based result, and the page shows which one was used.
- AI output is never trusted. It must match a schema and the rubric, and the server adds up the total itself.
- Two evaluation requests at the same moment cannot both run, because an attempt is claimed atomically.

[DESIGN.md](DESIGN.md) explains the decisions and trade-offs.

## API

Attempt routes need an `X-Learner-Id` header, a random ID that the client creates.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/problems` | List problems |
| GET | `/api/problems/:id` | Get one problem |
| POST | `/api/problems/:id/design-evaluations` | Evaluate a structured design with the rule engine |
| GET | `/api/attempts` | Get your history with evaluations |
| POST | `/api/attempts` | Start an attempt |
| GET | `/api/attempts/:id` | Get one attempt |
| PUT | `/api/attempts/:id/submission` | Save a draft |
| POST | `/api/attempts/:id/submit` | Lock the design |
| POST | `/api/attempts/:id/evaluate` | Evaluate, or retry after a failure |
| GET | `/api/attempts/:id/evaluation` | Get the evaluation |

`GET /api/health` reports the storage and evaluator in use.

## Tests

```bash
npm run check   # types, lint, tests and builds
```

The server tests cover the domain rules, the evaluation engine and its benchmark, both text evaluators, the AI client, the HTTP API and both storage options. CI runs them against a real MongoDB. Locally, the three MongoDB tests are skipped unless `TEST_MONGODB_URI` is set.

## Limits

- For text answers, the rules check coverage and structure only. They cannot judge whether a design is good.
- The evaluation engine needs structured input, and the app has no form for it yet. Its [limitations](docs/evaluation-engine/README.md#limitations) are documented with its error rates.
- The AI client is tested against a local stand-in server, not a paid provider.
- There are no accounts. History belongs to one browser, and the learner ID is not a login.
- Designs are text only; there is no diagram editor.

## More

[Design decisions](DESIGN.md) · [Research](RESEARCH.md) · [How AI tools were used](AI_USAGE.md)

## License

[MIT](LICENSE)

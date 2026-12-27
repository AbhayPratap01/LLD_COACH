import type { Evaluation, EvaluationCriterion, Problem, Submission } from "../types";

const SOURCES = {
  ai: {
    label: "AI review",
    note: "An AI model scored this against the rubric. It can be wrong, so check its evidence.",
  },
  rules: {
    label: "Rule-based check",
    note: "Automatic rules checked coverage and structure. They cannot judge whether a design is good.",
  },
};

const SECTIONS: [keyof Submission, string][] = [
  ["assumptions", "Assumptions"],
  ["classes", "Classes & Interfaces"],
  ["relationships", "Relationships"],
  ["reasoning", "Design Reasoning"],
];

type Props = {
  problem: Problem;
  evaluation: Evaluation;
  submission?: Submission;
  starting: boolean;
  onImprove: () => void;
  onBack: () => void;
};

export function FeedbackView(props: Props) {
  const { problem, evaluation, submission, starting, onImprove, onBack } = props;
  const source = SOURCES[evaluation.source];

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <button onClick={onBack} className="text-sm text-slate-400 transition hover:text-white">
            ← Back to problems
          </button>
          <span className="rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1 text-xs text-indigo-300">
            {source.label}
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-12">
        <section className="rounded-3xl border border-white/10 bg-white/4 p-8">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-indigo-400">{problem.title}</p>
              <h1 className="mt-2 text-4xl font-bold">Your design review</h1>
              <p className="mt-4 max-w-xl leading-7 text-slate-300">{evaluation.summary}</p>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">{source.note}</p>
            </div>
            <p className="flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-full border border-indigo-400/20 bg-indigo-400/10">
              <span className="text-4xl font-bold text-indigo-300">{evaluation.overallScore}</span>
              <span className="text-xs text-slate-400">/ 100</span>
            </p>
          </div>
        </section>

        <section className="mt-5 grid gap-5 md:grid-cols-2">
          <FeedbackList
            title="What you did well"
            items={evaluation.strengths}
            emptyText="No specific strengths were recorded."
          />
          <FeedbackList
            title="What to improve"
            items={evaluation.improvements}
            emptyText="No specific improvements were recorded."
          />
        </section>

        <section className="mt-10">
          <h2 className="mb-5 text-2xl font-bold">Evaluation breakdown</h2>
          <div className="space-y-4">
            {evaluation.criteria.map((criterion) => (
              <Criterion key={criterion.name} criterion={criterion} />
            ))}
          </div>
        </section>

        {submission && (
          <details className="mt-8 rounded-2xl border border-white/10 bg-white/4 p-6">
            <summary className="cursor-pointer font-semibold">Your submitted design</summary>
            {SECTIONS.map(([key, label]) => (
              <div key={key} className="mt-5">
                <h3 className="text-sm font-semibold text-slate-300">{label}</h3>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-400">
                  {submission[key]}
                </p>
              </div>
            ))}
          </details>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            onClick={onBack}
            className="rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10"
          >
            Try another problem
          </button>
          <button
            onClick={onImprove}
            disabled={starting}
            className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {starting ? "Starting..." : "Improve this design →"}
          </button>
        </div>
      </div>
    </main>
  );
}

function Criterion({ criterion }: { criterion: EvaluationCriterion }) {
  const { name, score, maxScore, evidence, concern, suggestion } = criterion;

  return (
    <article className="rounded-2xl border border-white/10 bg-white/4 p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-semibold">{name}</h3>
        <p className="shrink-0 rounded-lg bg-white/5 px-3 py-1.5 text-sm font-semibold">
          {score} / {maxScore}
        </p>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/5">
        <div
          className="h-full rounded-full bg-indigo-500"
          style={{ width: `${maxScore > 0 ? (score / maxScore) * 100 : 0}%` }}
        />
      </div>

      {evidence && <p className="mt-5 text-sm leading-6 text-slate-300">{evidence}</p>}
      {concern && (
        <p className="mt-4 rounded-xl border border-amber-400/10 bg-amber-400/5 p-4 text-sm leading-6 text-slate-300">
          <strong className="text-amber-400">Concern: </strong>
          {concern}
        </p>
      )}
      {suggestion && (
        <p className="mt-3 rounded-xl border border-indigo-400/10 bg-indigo-400/5 p-4 text-sm leading-6 text-slate-300">
          <strong className="text-indigo-300">Suggestion: </strong>
          {suggestion}
        </p>
      )}
    </article>
  );
}

function FeedbackList({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: string[];
  emptyText: string;
}) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/4 p-6">
      <h2 className="font-semibold">{title}</h2>
      {items.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {items.map((item, index) => (
            <li key={`${item}-${index}`} className="flex gap-3 text-sm leading-6 text-slate-300">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-400">{emptyText}</p>
      )}
    </article>
  );
}

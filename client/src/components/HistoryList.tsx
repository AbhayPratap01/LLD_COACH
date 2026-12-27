import { useState } from "react";
import type { HistoryItem, Problem } from "../types";

const PREVIEW_COUNT = 5;

const LABELS = {
  draft: { status: "Draft, not submitted", action: "Continue" },
  submitted: { status: "Submitted, not evaluated yet", action: "Evaluate" },
  evaluating: { status: "Evaluation in progress", action: "Open" },
  failed: { status: "Evaluation failed, your design is saved", action: "Retry" },
  completed: { status: "Evaluation complete", action: "Review" },
};

type Props = {
  history: HistoryItem[];
  problems: Problem[];
  onOpen: (problem: Problem, item: HistoryItem) => void;
};

export function HistoryList({ history, problems, onOpen }: Props) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? history : history.slice(0, PREVIEW_COUNT);

  return (
    <section className="mx-auto max-w-7xl px-6 pb-14">
      <h2 className="text-2xl font-semibold">Recent attempts</h2>
      <p className="mb-6 mt-1 text-sm text-slate-400">
        Continue a draft, or review feedback on a finished design.
      </p>

      <ul className="space-y-3">
        {visible.map((item) => {
          const { attempt, evaluation } = item;
          const problem = problems.find(({ id }) => id === attempt.problemId);
          if (!problem) return null;

          const label = evaluation ? LABELS.completed : LABELS[attempt.status];

          return (
            <li
              key={attempt.id}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/4 p-5"
            >
              <div>
                <h3 className="font-semibold">{problem.title}</h3>
                <p className="mt-1 text-sm text-slate-400">
                  {label.status} · {new Date(attempt.startedAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex items-center gap-4">
                {evaluation && (
                  <p className="text-lg font-bold">
                    {evaluation.overallScore}
                    <span className="text-xs font-normal text-slate-400">/100</span>
                  </p>
                )}
                <button
                  onClick={() => onOpen(problem, item)}
                  aria-label={`${label.action}: ${problem.title}`}
                  className="rounded-xl border border-indigo-400/30 bg-indigo-400/10 px-4 py-2 text-sm font-medium text-indigo-300 transition hover:bg-indigo-400/20"
                >
                  {label.action}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {history.length > PREVIEW_COUNT && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="mt-4 text-sm text-indigo-300 transition hover:text-white"
        >
          {showAll ? "Show fewer" : `Show all ${history.length} attempts`}
        </button>
      )}
    </section>
  );
}

import type { Problem } from "../types";
import { DifficultyBadge } from "./DifficultyBadge";

type Props = {
  problem: Problem;
  starting: boolean;
  onStart: (problem: Problem) => void;
};

export function ProblemCard({ problem, starting, onStart }: Props) {
  return (
    <article className="group flex flex-col rounded-2xl border border-white/10 bg-white/4 p-6 transition hover:border-indigo-400/30 hover:bg-white/6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold">{problem.title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-400">{problem.description}</p>
        </div>
        <DifficultyBadge difficulty={problem.difficulty} />
      </div>

      <div className="mb-7 mt-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          What you'll design
        </p>
        <ul className="flex flex-wrap gap-2">
          {problem.requirements.slice(0, 4).map((requirement) => (
            <li
              key={requirement}
              className="rounded-lg border border-white/10 bg-black/20 px-3 py-1.5 text-xs text-slate-300"
            >
              {requirement}
            </li>
          ))}
        </ul>
      </div>

      <button
        onClick={() => onStart(problem)}
        disabled={starting}
        aria-label={`Start practice: ${problem.title}`}
        className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {starting ? "Starting..." : "Start Practice"}
        {!starting && <span className="transition group-hover:translate-x-1">→</span>}
      </button>
    </article>
  );
}

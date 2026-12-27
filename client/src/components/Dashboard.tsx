import type { HistoryItem, Problem } from "../types";
import { HistoryList } from "./HistoryList";
import { ProblemCard } from "./ProblemCard";

type Props = {
  problems: Problem[];
  history: HistoryItem[];
  loading: boolean;
  starting: boolean;
  error: string;
  onRetry: () => void;
  onStart: (problem: Problem) => void;
  onOpen: (problem: Problem, item: HistoryItem) => void;
};

export function Dashboard(props: Props) {
  const { problems, history, loading, starting, error, onRetry, onStart, onOpen } = props;

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto max-w-7xl px-6 py-5">
          <p className="text-xl font-bold tracking-tight">LLD Coach</p>
          <p className="text-xs text-slate-400">Practice. Design. Improve.</p>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 pb-10 pt-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Sharpen your LLD skills
          <span className="block text-indigo-400">through deliberate practice.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-400">
          Choose a design problem, explain your solution, get structured feedback, and improve
          it in your next attempt.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          className="mx-auto mb-10 flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6"
        >
          <p className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300">
            {error}
          </p>
          <button
            onClick={onRetry}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium transition hover:bg-white/10"
          >
            Try again
          </button>
        </div>
      )}

      {history.length > 0 && (
        <HistoryList history={history} problems={problems} onOpen={onOpen} />
      )}

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <h2 className="text-2xl font-semibold">Choose a problem</h2>
        <p className="mb-6 mt-1 text-sm text-slate-400">
          {loading ? "Loading problems..." : `${problems.length} problems, from easy to hard.`}
        </p>

        <div className="grid gap-5 md:grid-cols-2">
          {loading
            ? [1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-64 animate-pulse rounded-2xl border border-white/10 bg-white/5"
                />
              ))
            : problems.map((problem) => (
                <ProblemCard
                  key={problem.id}
                  problem={problem}
                  starting={starting}
                  onStart={onStart}
                />
              ))}
        </div>
      </section>
    </main>
  );
}

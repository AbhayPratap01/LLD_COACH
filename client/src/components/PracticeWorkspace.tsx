import { useEffect, useState } from "react";

import { api, errorMessage } from "../api";
import type { Attempt, Evaluation, Problem, Submission } from "../types";
import { DesignField } from "./DesignField";
import { DifficultyBadge } from "./DifficultyBadge";

const EMPTY: Submission = { assumptions: "", classes: "", relationships: "", reasoning: "" };

const FIELDS: {
  key: keyof Submission;
  label: string;
  hint: string;
  placeholder: string;
  rows?: number;
}[] = [
  {
    key: "assumptions",
    label: "Assumptions",
    hint: "What assumptions are you making about the problem?",
    placeholder: "Example: A vehicle occupies one parking spot at a time...",
  },
  {
    key: "classes",
    label: "Classes & Interfaces",
    hint: "Name the important classes and interfaces, and what each is responsible for.",
    placeholder: "Example: ParkingSpot: tracks whether one space is free...",
  },
  {
    key: "relationships",
    label: "Relationships",
    hint: "Explain how your classes interact with each other.",
    placeholder: "Example: ParkingLot contains multiple ParkingFloors...",
  },
  {
    key: "reasoning",
    label: "Design Reasoning",
    hint: "Explain important decisions, trade-offs and edge cases.",
    placeholder: "Explain why responsibilities are assigned this way...",
    rows: 7,
  },
];

type Props = {
  problem: Problem;
  attempt: Attempt;
  onEvaluated: (evaluation: Evaluation, submission: Submission) => void;
  onBack: () => void;
};

export function PracticeWorkspace({ problem, attempt, onEvaluated, onBack }: Props) {
  const [submission, setSubmission] = useState(attempt.submission ?? EMPTY);
  const [status, setStatus] = useState(attempt.status);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"saving" | "evaluating" | null>(null);
  const [error, setError] = useState("");

  // After submission the text is locked; only the evaluation can be retried.
  const editable = status === "draft";

  useEffect(() => {
    if (!dirty) return;

    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async () => {
    await api.saveSubmission(attempt.id, submission);
    setDirty(false);
  };

  const run = async (kind: "saving" | "evaluating", action: () => Promise<void>) => {
    setBusy(kind);
    setError("");

    try {
      await action();
    } catch (actionError) {
      setError(errorMessage(actionError));
    } finally {
      setBusy(null);
    }
  };

  const leave = () =>
    dirty
      ? run("saving", async () => {
          await save();
          onBack();
        })
      : onBack();

  const evaluate = () => {
    if (Object.values(submission).some((value) => !value.trim())) {
      setError("Complete all four sections before submitting.");
      return;
    }

    void run("evaluating", async () => {
      if (editable) {
        await save();
        await api.submit(attempt.id);
        setStatus("submitted");
      }

      onEvaluated(await api.evaluate(attempt.id), submission);
    });
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <button
            onClick={leave}
            disabled={busy !== null}
            className="text-sm text-slate-400 transition hover:text-white disabled:opacity-50"
          >
            ← {dirty ? "Save and go back" : "Back to problems"}
          </button>
          <DifficultyBadge difficulty={problem.difficulty} />
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-[380px_1fr]">
        <aside className="h-fit rounded-2xl border border-white/10 bg-white/4 p-6 lg:sticky lg:top-6">
          <h1 className="text-2xl font-bold">{problem.title}</h1>
          <p className="mt-4 text-sm leading-6 text-slate-400">{problem.description}</p>

          <h2 className="mt-8 text-sm font-semibold">Requirements</h2>
          <ul className="mt-4 space-y-3">
            {problem.requirements.map((requirement) => (
              <li key={requirement} className="flex gap-3 text-sm leading-5 text-slate-300">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                {requirement}
              </li>
            ))}
          </ul>

          <div className="mt-8 rounded-xl border border-indigo-400/10 bg-indigo-400/5 p-4">
            <p className="text-xs font-semibold text-indigo-300">Design tip</p>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              Focus on responsibilities, relationships, interfaces, and how your design could
              evolve when requirements change.
            </p>
          </div>
        </aside>

        <section>
          <h2 className="text-3xl font-bold">
            {editable ? "Design your solution" : "Your submitted design"}
          </h2>
          <p className="mb-8 mt-2 text-slate-400">
            {editable
              ? "Explain your design clearly. There can be multiple valid solutions."
              : "This design is saved and locked. Run the evaluation to get your feedback."}
          </p>

          <div className="space-y-5">
            {FIELDS.map(({ key, ...field }) => (
              <DesignField
                key={key}
                {...field}
                value={submission[key]}
                readOnly={!editable || busy !== null}
                onChange={(value) => {
                  setSubmission((current) => ({ ...current, [key]: value }));
                  setDirty(true);
                }}
              />
            ))}
          </div>

          {error && (
            <p
              role="alert"
              className="mt-6 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300"
            >
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="text-sm text-slate-400">
              {busy === "evaluating"
                ? "Evaluating your design..."
                : dirty
                  ? "You have unsaved changes."
                  : submission === EMPTY
                    ? "Nothing written yet."
                    : "✓ Saved"}
            </p>

            <div className="flex gap-3">
              {editable && (
                <button
                  onClick={() => run("saving", save)}
                  disabled={busy !== null || !dirty}
                  className="rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "saving" ? "Saving..." : "Save Draft"}
                </button>
              )}
              <button
                onClick={evaluate}
                disabled={busy !== null}
                className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === "evaluating"
                  ? "Evaluating..."
                  : editable
                    ? "Submit for Evaluation →"
                    : "Run Evaluation →"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

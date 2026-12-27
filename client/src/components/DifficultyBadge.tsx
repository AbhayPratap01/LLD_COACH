import type { Difficulty } from "../types";

const STYLES: Record<Difficulty, string> = {
  easy: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  medium: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  hard: "border-red-400/20 bg-red-400/10 text-red-300",
};

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span
      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium capitalize ${STYLES[difficulty]}`}
    >
      {difficulty}
    </span>
  );
}

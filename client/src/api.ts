import type { Attempt, Evaluation, HistoryItem, Problem, Submission } from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "/api";
const LEARNER_KEY = "lld-coach-learner-id";

let learnerId: string | undefined;

/** A random ID kept in this browser. It separates learners' work without a login. */
function getLearnerId(): string {
  if (learnerId) return learnerId;

  const created = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");

  try {
    learnerId = localStorage.getItem(LEARNER_KEY) ?? created;
    localStorage.setItem(LEARNER_KEY, learnerId);
  } catch {
    // Storage is blocked: the ID lasts until the page is closed.
    learnerId = created;
  }

  return learnerId;
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "X-Learner-Id": getLearnerId(),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }

  const result = await response.json().catch(() => null);

  if (!response.ok || !result) {
    throw new Error(result?.message ?? `The server responded with status ${response.status}.`);
  }

  return result.data as T;
}

export const api = {
  getProblems: () => request<Problem[]>("/problems"),
  getHistory: () => request<HistoryItem[]>("/attempts"),
  createAttempt: (problemId: string) => request<Attempt>("/attempts", "POST", { problemId }),
  saveSubmission: (id: string, submission: Submission) =>
    request<Attempt>(`/attempts/${id}/submission`, "PUT", submission),
  submit: (id: string) => request<Attempt>(`/attempts/${id}/submit`, "POST"),
  evaluate: (id: string) => request<Evaluation>(`/attempts/${id}/evaluate`, "POST"),
};

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

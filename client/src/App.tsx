import { useCallback, useEffect, useState } from "react";

import { api, errorMessage } from "./api";
import { Dashboard } from "./components/Dashboard";
import { FeedbackView } from "./components/FeedbackView";
import { PracticeWorkspace } from "./components/PracticeWorkspace";
import type { Attempt, Evaluation, HistoryItem, Problem, Submission } from "./types";

type Screen =
  | { name: "dashboard" }
  | { name: "practice"; problem: Problem; attempt: Attempt }
  | { name: "feedback"; problem: Problem; evaluation: Evaluation; submission?: Submission };

function App() {
  const [screen, setScreen] = useState<Screen>({ name: "dashboard" });
  const [problems, setProblems] = useState<Problem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    () =>
      Promise.all([api.getProblems(), api.getHistory()])
        .then(([loadedProblems, loadedHistory]) => {
          setProblems(loadedProblems);
          setHistory(loadedHistory);
          setError("");
        })
        .catch((loadError: unknown) => setError(errorMessage(loadError)))
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const openDashboard = () => {
    setScreen({ name: "dashboard" });
    void load();
  };

  /** With a previous submission, the new attempt starts from that text. */
  const startPractice = async (problem: Problem, previous?: Submission) => {
    setStarting(true);
    setError("");

    try {
      let attempt = await api.createAttempt(problem.id);
      if (previous) attempt = await api.saveSubmission(attempt.id, previous);
      setScreen({ name: "practice", problem, attempt });
    } catch (startError) {
      setError(errorMessage(startError));
      setScreen({ name: "dashboard" });
    } finally {
      setStarting(false);
    }
  };

  if (screen.name === "feedback") {
    return (
      <FeedbackView
        problem={screen.problem}
        evaluation={screen.evaluation}
        submission={screen.submission}
        starting={starting}
        onImprove={() => startPractice(screen.problem, screen.submission)}
        onBack={openDashboard}
      />
    );
  }

  if (screen.name === "practice") {
    return (
      <PracticeWorkspace
        problem={screen.problem}
        attempt={screen.attempt}
        onEvaluated={(evaluation, submission) =>
          setScreen({ name: "feedback", problem: screen.problem, evaluation, submission })
        }
        onBack={openDashboard}
      />
    );
  }

  return (
    <Dashboard
      problems={problems}
      history={history}
      loading={loading}
      starting={starting}
      error={error}
      onRetry={() => {
        setLoading(true);
        void load();
      }}
      onStart={startPractice}
      onOpen={(problem, { attempt, evaluation }) =>
        setScreen(
          evaluation
            ? { name: "feedback", problem, evaluation, submission: attempt.submission }
            : { name: "practice", problem, attempt }
        )
      }
    />
  );
}

export default App;

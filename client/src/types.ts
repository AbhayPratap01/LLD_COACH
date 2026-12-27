export type Difficulty = "easy" | "medium" | "hard";

export type Problem = {
  id: string;
  title: string;
  slug: string;
  difficulty: Difficulty;
  description: string;
  requirements: string[];
};

export type Submission = {
  assumptions: string;
  classes: string;
  relationships: string;
  reasoning: string;
};

export type AttemptStatus = "draft" | "submitted" | "evaluating" | "completed" | "failed";

export type Attempt = {
  id: string;
  problemId: string;
  status: AttemptStatus;
  submission?: Submission;
  startedAt: string;
  submittedAt?: string;
};

export type EvaluationCriterion = {
  name: string;
  score: number;
  maxScore: number;
  evidence: string;
  concern: string;
  suggestion: string;
};

export type Evaluation = {
  id: string;
  attemptId: string;
  source: "ai" | "rules";
  overallScore: number;
  criteria: EvaluationCriterion[];
  strengths: string[];
  improvements: string[];
  summary: string;
  confidence: number;
};

export type HistoryItem = {
  attempt: Attempt;
  evaluation: Evaluation | null;
};

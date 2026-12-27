export interface EvaluationCriterion {
  name: string;
  score: number;
  maxScore: number;
  evidence: string;
  concern: string;
  suggestion: string;
}

/** Which evaluator produced the result, so the learner can judge how far to trust it. */
export type EvaluationSource = "ai" | "rules";

export interface EvaluationProps {
  id: string;
  attemptId: string;
  source?: EvaluationSource;
  overallScore: number;
  criteria: EvaluationCriterion[];
  strengths: string[];
  improvements: string[];
  summary: string;
  confidence: number;
  evaluatedAt: Date;
}

export class Evaluation {
  public readonly id: string;
  public readonly attemptId: string;
  public readonly source: EvaluationSource;
  public readonly overallScore: number;
  public readonly criteria: EvaluationCriterion[];
  public readonly strengths: string[];
  public readonly improvements: string[];
  public readonly summary: string;
  public readonly confidence: number;
  public readonly evaluatedAt: Date;

  constructor(props: EvaluationProps) {
    this.id = props.id;
    this.attemptId = props.attemptId;
    this.source = props.source ?? "rules";
    this.overallScore = props.overallScore;
    this.criteria = props.criteria;
    this.strengths = props.strengths;
    this.improvements = props.improvements;
    this.summary = props.summary;
    this.confidence = props.confidence;
    this.evaluatedAt = props.evaluatedAt;
  }
}

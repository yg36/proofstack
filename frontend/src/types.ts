export type SkillScore = {
  key: string;
  label: string;
  score: number;
};

export type StarStory = {
  situation: string;
  task: string;
  action: string;
  result: string;
  learning: string;
};

export type ProofCard = {
  id?: number | null;
  title: string;
  raw_text: string;
  summary: string;
  role: string;
  tools: string[];
  skills: SkillScore[];
  proof_strength: number;
  proof_level: string;
  missing_evidence: string[];
  evidence_questions?: string[];
  improvement_actions?: string[];
  proof_tags?: string[];
  resume_bullet: string;
  star_story: StarStory;
  portfolio_angle: string;
  linkedin_hook: string;
  created_at?: string | null;
};

export type ImportResponse = {
  cards: ProofCard[];
  themes: Array<Record<string, string | number>>;
  extraction_notes: string[];
};

export type ClaimAudit = {
  claim: string;
  verdict: string;
  support_score: number;
  required_skills: string[];
  best_evidence: ProofCard[];
  risks: string[];
  follow_up_questions: string[];
  repair_plan: string[];
};

export type Dashboard = {
  total_cards: number;
  average_strength: number;
  strong_cards: number;
  weak_cards: number;
  proof_health: number;
  skill_map: Array<Record<string, string | number>>;
  gaps: string[];
  top_tools: Array<Record<string, string | number>>;
  role_mix: Array<Record<string, string | number>>;
  next_actions: string[];
  interview_claims: string[];
};

export type Artifacts = {
  resume_bullets: string[];
  star_stories: StarStory[];
  portfolio_cases: string[];
  linkedin_drafts: string[];
};

export type Coach = {
  health_score: number;
  readiness_level: string;
  priority_gaps: string[];
  next_actions: string[];
  claim_suggestions: string[];
  practice_questions: string[];
  role_fit: Array<Record<string, string | number>>;
  evidence_backlog: string[];
};

export type JobFitEvidence = {
  card_id?: number | null;
  title: string;
  match_score: number;
  proof_strength: number;
  matched_signals: string[];
  resume_bullet: string;
};

export type JobFitGap = {
  requirement: string;
  kind: string;
  severity: string;
  reason: string;
  proof_action: string;
};

export type JobFit = {
  fit_score: number;
  readiness_level: string;
  detected_role: string;
  required_skills: string[];
  required_tools: string[];
  keyword_signals: string[];
  matched_evidence: JobFitEvidence[];
  missing_requirements: JobFitGap[];
  weak_claims: string[];
  tailored_resume_bullets: string[];
  interview_focus: string[];
  seven_day_sprint: string[];
};

export type MLFeature = {
  name: string;
  value: number;
  description: string;
};

export type MLTrainingMetrics = {
  epochs: number;
  train_loss: number;
  test_loss: number;
  test_accuracy: number;
};

export type ProofLabel = {
  id?: number | null;
  card_id?: number | null;
  raw_text: string;
  label: string;
  note?: string | null;
  created_at?: string | null;
};

export type DatasetStudio = {
  total_labels: number;
  class_distribution: Array<Record<string, string | number>>;
  training_ready: boolean;
  labels: ProofLabel[];
  model_artifact_exists: boolean;
  model_artifact_path?: string | null;
  last_trained_at?: string | null;
  training_metrics?: MLTrainingMetrics | null;
  recommendations: string[];
};

export type TrainModelResult = {
  model_version: string;
  saved_path?: string | null;
  sample_count: number;
  label_count: number;
  class_distribution: Array<Record<string, string | number>>;
  training_metrics: MLTrainingMetrics;
};

export type MLScore = {
  model_version: string;
  text: string;
  rule_score: number;
  rule_level: string;
  ml_score: number;
  ml_category: string;
  confidence: number;
  probabilities: Record<string, number>;
  features: MLFeature[];
  suggestions: string[];
  training_metrics: MLTrainingMetrics;
};

export type MLCardScore = {
  card_id?: number | null;
  title: string;
  rule_score: number;
  ml_score: number;
  ml_category: string;
  confidence: number;
  strongest_signals: string[];
  weakest_signals: string[];
};

export type MLBatchScore = {
  model_version: string;
  cards: MLCardScore[];
  training_metrics: MLTrainingMetrics;
};

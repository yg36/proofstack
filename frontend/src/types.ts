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

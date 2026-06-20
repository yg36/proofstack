import type {
  Artifacts,
  ClaimAudit,
  Coach,
  Dashboard,
  DatasetStudio,
  ImportResponse,
  JobFit,
  MLBatchScore,
  MLScore,
  ProofLabel,
  ProofCard,
  TrainModelResult
} from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {})
    },
    ...options
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>("/health"),
  dashboard: () => request<Dashboard>("/api/dashboard"),
  cards: () => request<ProofCard[]>("/api/cards"),
  importLogs: (rawText: string, maxCards = 18) =>
    request<ImportResponse>("/api/import", {
      method: "POST",
      body: JSON.stringify({ raw_text: rawText, max_cards: maxCards })
    }),
  saveCards: (cards: ProofCard[]) =>
    request<{ saved_count: number; cards: ProofCard[] }>("/api/cards", {
      method: "POST",
      body: JSON.stringify({ cards })
    }),
  clearCards: () =>
    request<{ deleted: number }>("/api/cards", {
      method: "DELETE"
    }),
  auditClaim: (claim: string, cards?: ProofCard[]) =>
    request<ClaimAudit>("/api/claim-audit", {
      method: "POST",
      body: JSON.stringify({ claim, cards })
    }),
  artifacts: (cards?: ProofCard[], targetRole = "early-career professional") =>
    request<Artifacts>("/api/artifacts", {
      method: "POST",
      body: JSON.stringify({ cards, target_role: targetRole })
    }),
  coach: (cards?: ProofCard[], targetRole = "early-career product builder") =>
    request<Coach>("/api/coach", {
      method: "POST",
      body: JSON.stringify({ cards, target_role: targetRole })
    }),
  jobFit: (jobDescription: string, cards?: ProofCard[]) =>
    request<JobFit>("/api/job-fit", {
      method: "POST",
      body: JSON.stringify({ job_description: jobDescription, cards })
    }),
  mlScore: (text: string) =>
    request<MLScore>("/api/ml/score", {
      method: "POST",
      body: JSON.stringify({ text })
    }),
  mlCards: (cards?: ProofCard[]) =>
    request<MLBatchScore>("/api/ml/cards", {
      method: "POST",
      body: JSON.stringify({ cards })
    }),
  saveLabel: (payload: { card_id?: number | null; raw_text: string; label: string; note?: string | null }) =>
    request<{ label: ProofLabel }>("/api/labels", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  dataset: () => request<DatasetStudio>("/api/dataset"),
  trainMlModel: (epochs = 160, includeSynthetic = true) =>
    request<TrainModelResult>("/api/ml/train", {
      method: "POST",
      body: JSON.stringify({ epochs, include_synthetic: includeSynthetic })
    })
};

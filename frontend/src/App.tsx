import { useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Brain,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  ClipboardList,
  Code2,
  Database,
  FileCheck2,
  FileText,
  Gauge,
  Layers3,
  Loader2,
  LockKeyhole,
  MessageSquareQuote,
  Route,
  SearchCheck,
  Server,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Users,
  Wand2,
  type LucideIcon
} from "lucide-react";
import clsx from "clsx";
import { api } from "./api";
import type { Artifacts, ClaimAudit, Coach, ImportResponse, JobFit, MLBatchScore, MLScore, ProofCard } from "./types";

type View = "command" | "import" | "cards" | "coach" | "jobfit" | "ml" | "dataset" | "audit" | "artifacts";

const sampleLog = `Date: 10-06-2026
Implemented a new dashboard flow using React and Tailwind, fixed responsiveness issues across key user screens, and improved handoff clarity for the team.
Guided a teammate through a frontend state bug and documented the issue so the same mistake would not repeat.

Date: 12-06-2026
Studied PyTorch training loops, loss functions, optimizers, and inference mode by rebuilding a regression model step by step.
Improved the model architecture and compared training behavior across iterations.

Date: 18-05-2026
Built a contextual recommendation prototype in Python, designed intent extraction, and added fallback handling to avoid empty recommendation results.
Presented implementation details during a project review and collected feedback for the next iteration.`;

const sampleJobDescription = `Full-stack developer internship
Responsibilities:
- Build responsive React interfaces and reusable frontend components
- Develop Python or FastAPI services backed by SQL workflows
- Debug product issues, document handoffs, and collaborate with teammates
- Turn ambiguous product requirements into shipped user-facing improvements
- Communicate tradeoffs clearly during reviews`;

const siteNav = [
  { label: "Product", id: "product" },
  { label: "Workflow", id: "workflow" },
  { label: "Use cases", id: "use-cases" },
  { label: "Stack", id: "stack" },
  { label: "Workspace", id: "workspace" }
];

const navItems: Array<{ id: View; label: string; icon: LucideIcon }> = [
  { id: "command", label: "Command", icon: BarChart3 },
  { id: "import", label: "Import Logs", icon: Upload },
  { id: "cards", label: "Proof Cards", icon: Layers3 },
  { id: "coach", label: "Coach", icon: BookOpenCheck },
  { id: "jobfit", label: "Job Fit", icon: Target },
  { id: "ml", label: "ML Lab", icon: Brain },
  { id: "dataset", label: "Dataset", icon: Database },
  { id: "audit", label: "Claim Audit", icon: SearchCheck },
  { id: "artifacts", label: "Artifacts", icon: FileText }
];

const featureCards: Array<{ title: string; text: string; icon: LucideIcon }> = [
  {
    title: "Evidence extraction",
    text: "Turns messy EODs, project notes, and learning logs into ranked proof cards.",
    icon: Layers3
  },
  {
    title: "Claim audit",
    text: "Checks whether a resume or interview claim is actually supported by saved evidence.",
    icon: SearchCheck
  },
  {
    title: "Missing proof radar",
    text: "Flags missing context, result, scale, and metrics instead of inventing impact.",
    icon: Gauge
  },
  {
    title: "Career artifacts",
    text: "Generates grounded resume bullets, STAR stories, portfolio angles, and LinkedIn drafts.",
    icon: FileCheck2
  }
];

const workflowSteps: Array<{ title: string; text: string; icon: LucideIcon }> = [
  {
    title: "Capture raw work",
    text: "Paste logs from internships, college projects, GitHub work, freelancing, or self-learning.",
    icon: ClipboardList
  },
  {
    title: "Extract proof",
    text: "The Python engine detects concrete work moments, skills, tools, and proof strength.",
    icon: Brain
  },
  {
    title: "Audit claims",
    text: "Before using a claim publicly, ProofStack shows support score, risks, and follow-up questions.",
    icon: ShieldCheck
  },
  {
    title: "Ship artifacts",
    text: "Convert strong proof into resume, interview, portfolio, and LinkedIn-ready outputs.",
    icon: Route
  }
];

const useCases = [
  "Students building their first serious resume",
  "Interns converting daily work into review evidence",
  "Developers preparing interview stories from GitHub/project logs",
  "Freelancers turning delivery notes into portfolio case studies",
  "Career switchers proving transferable skills without vague claims",
  "Creators documenting learning journeys with useful outcomes"
];

const feedbackLabels = ["Strong", "Usable", "Needs detail", "Vague", "Wrong extraction"];

const stackCards: Array<{ title: string; items: string[]; icon: LucideIcon }> = [
  {
    title: "React product UI",
    items: ["Vite + TypeScript", "Tailwind layout system", "Framer Motion transitions", "TanStack Query API state"],
    icon: Code2
  },
  {
    title: "Python intelligence layer",
    items: ["FastAPI service", "Pydantic contracts", "PyTorch proof signal model", "Deterministic scoring engine"],
    icon: Server
  },
  {
    title: "Evidence storage",
    items: ["SQLite proof library", "Source-grounded cards", "Reusable API endpoints", "Clear upgrade path to Postgres"],
    icon: Database
  }
];

const faqs = [
  {
    question: "Is ProofStack another resume builder?",
    answer: "No. Resume builders polish text. ProofStack first checks whether the text has evidence behind it."
  },
  {
    question: "Does it use fake scores?",
    answer: "No. Scores come from visible signals such as skills, tools, context, result language, metric presence, and detail."
  },
  {
    question: "Can it scale beyond a local project?",
    answer: "Yes. The current SQLite store can move to Postgres, and the API boundary already separates frontend, engine, and storage."
  }
];

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function strengthTone(score: number) {
  if (score >= 78) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (score >= 56) return "bg-blue-50 text-blue-700 border-blue-200";
  if (score >= 36) return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-rose-50 text-rose-700 border-rose-200";
}

function sampleSize<T>(items: T[], limit: number) {
  return items.slice(0, limit);
}

function App() {
  const [view, setView] = useState<View>("command");
  const [importText, setImportText] = useState("");
  const [importResult, setImportResult] = useState<ImportResponse | null>(null);
  const [claim, setClaim] = useState("I am good at problem solving and collaboration.");
  const [claimAudit, setClaimAudit] = useState<ClaimAudit | null>(null);
  const [artifacts, setArtifacts] = useState<Artifacts | null>(null);
  const [coachResult, setCoachResult] = useState<Coach | null>(null);
  const [targetRole, setTargetRole] = useState("full-stack developer");
  const [jobDescription, setJobDescription] = useState(sampleJobDescription);
  const [jobFit, setJobFit] = useState<JobFit | null>(null);
  const [mlText, setMlText] = useState(sampleLog.split("\n\n")[0]);
  const [mlScore, setMlScore] = useState<MLScore | null>(null);
  const [mlBatchScore, setMlBatchScore] = useState<MLBatchScore | null>(null);
  const queryClient = useQueryClient();

  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard });
  const cards = useQuery({ queryKey: ["cards"], queryFn: api.cards });
  const dataset = useQuery({ queryKey: ["dataset"], queryFn: api.dataset });

  const importMutation = useMutation({
    mutationFn: (rawText: string) => api.importLogs(rawText, 18),
    onSuccess: setImportResult
  });

  const saveMutation = useMutation({
    mutationFn: (selectedCards: ProofCard[]) => api.saveCards(selectedCards),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cards"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["dataset"] });
    }
  });

  const clearMutation = useMutation({
    mutationFn: api.clearCards,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cards"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["dataset"] });
      setClaimAudit(null);
      setArtifacts(null);
      setCoachResult(null);
      setJobFit(null);
      setMlScore(null);
      setMlBatchScore(null);
    }
  });

  const auditMutation = useMutation({
    mutationFn: () => api.auditClaim(claim),
    onSuccess: setClaimAudit
  });

  const artifactMutation = useMutation({
    mutationFn: () => api.artifacts(),
    onSuccess: setArtifacts
  });

  const coachMutation = useMutation({
    mutationFn: () => api.coach(undefined, targetRole),
    onSuccess: setCoachResult
  });

  const jobFitMutation = useMutation({
    mutationFn: () => api.jobFit(jobDescription),
    onSuccess: setJobFit
  });

  const mlScoreMutation = useMutation({
    mutationFn: () => api.mlScore(mlText),
    onSuccess: setMlScore
  });

  const mlCardsMutation = useMutation({
    mutationFn: () => api.mlCards(),
    onSuccess: setMlBatchScore
  });

  const labelMutation = useMutation({
    mutationFn: (payload: { card_id?: number | null; raw_text: string; label: string }) => api.saveLabel(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dataset"] });
    }
  });

  const trainMutation = useMutation({
    mutationFn: () => api.trainMlModel(160, true),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dataset"] });
      setMlScore(null);
      setMlBatchScore(null);
    }
  });

  const savedCards = cards.data ?? [];
  const dashboardData = dashboard.data;
  const handleLabel = (card: ProofCard, label: string) => {
    labelMutation.mutate({ card_id: card.id ?? null, raw_text: card.raw_text, label });
  };

  return (
    <div className="site-shell">
      <SiteHeader onOpenWorkspace={() => scrollToId("workspace")} />

      <main>
        <HeroSection dashboard={dashboardData} onOpenWorkspace={() => scrollToId("workspace")} />
        <ProductSection />
        <WorkflowSection />
        <UseCaseSection />
        <StackSection />
        <FAQSection />

        <section id="workspace" className="workspace-band px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="section-kicker">Live workspace</div>
                <h2 className="mt-2 text-3xl font-semibold tracking-normal text-ink sm:text-4xl">
                  Run the proof engine
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
                  The landing page is presentation. This workspace is the actual full-stack product.
                </p>
              </div>
              <button
                data-testid="clear-cards"
                onClick={() => clearMutation.mutate()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <Trash2 size={16} />
                Clear cards
              </button>
            </div>

            <WorkspaceNav view={view} setView={setView} />

            <motion.section
              key={view}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="mt-5"
            >
                {view === "command" && (
                  <CommandCenter dashboard={dashboardData} cards={savedCards} loading={dashboard.isLoading} />
                )}
                {view === "import" && (
                  <ImportLogs
                    text={importText}
                    setText={setImportText}
                    result={importResult}
                    importing={importMutation.isPending}
                    saving={saveMutation.isPending}
                    onSample={() => setImportText(sampleLog)}
                    onImport={() => importMutation.mutate(importText)}
                    onSave={(selected) => saveMutation.mutate(selected)}
                    onLabel={handleLabel}
                    labeling={labelMutation.isPending}
                  />
                )}
                {view === "cards" && (
                  <ProofCards cards={savedCards} loading={cards.isLoading} onLabel={handleLabel} labeling={labelMutation.isPending} />
                )}
                {view === "coach" && (
                  <CoachPanel
                    targetRole={targetRole}
                    setTargetRole={setTargetRole}
                    coach={coachResult}
                    loading={coachMutation.isPending}
                    onRun={() => coachMutation.mutate()}
                    dashboard={dashboardData}
                  />
                )}
                {view === "jobfit" && (
                  <JobFitPanel
                    jobDescription={jobDescription}
                    setJobDescription={setJobDescription}
                    result={jobFit}
                    loading={jobFitMutation.isPending}
                    onSample={() => setJobDescription(sampleJobDescription)}
                    onAnalyze={() => jobFitMutation.mutate()}
                  />
                )}
                {view === "ml" && (
                  <MLLabPanel
                    text={mlText}
                    setText={setMlText}
                    score={mlScore}
                    batchScore={mlBatchScore}
                    scoring={mlScoreMutation.isPending}
                    scoringCards={mlCardsMutation.isPending}
                    onScore={() => mlScoreMutation.mutate()}
                    onScoreCards={() => mlCardsMutation.mutate()}
                  />
                )}
                {view === "dataset" && (
                  <DatasetStudioPanel
                    dataset={dataset.data}
                    loading={dataset.isLoading}
                    training={trainMutation.isPending}
                    error={trainMutation.error instanceof Error ? trainMutation.error.message : null}
                    onTrain={() => trainMutation.mutate()}
                  />
                )}
                {view === "audit" && (
                  <ClaimAuditPanel
                    claim={claim}
                    setClaim={setClaim}
                    audit={claimAudit}
                    loading={auditMutation.isPending}
                    onAudit={() => auditMutation.mutate()}
                  />
                )}
                {view === "artifacts" && (
                  <ArtifactsPanel
                    artifacts={artifacts}
                    loading={artifactMutation.isPending}
                    onGenerate={() => artifactMutation.mutate()}
                  />
                )}
            </motion.section>
          </div>
        </section>
      </main>
    </div>
  );
}

function SiteHeader({ onOpenWorkspace }: { onOpenWorkspace: () => void }) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/88 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button onClick={() => scrollToId("top")} className="flex items-center gap-3 text-left">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-ink text-white shadow-sm">
            <BriefcaseBusiness size={21} />
          </div>
          <div>
            <div className="text-base font-semibold text-ink">ProofStack</div>
            <div className="hidden text-xs text-muted sm:block">Evidence-first career OS</div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 lg:flex">
          {siteNav.map((item) => (
            <button
              key={item.id}
              onClick={() => scrollToId(item.id)}
              className="rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          onClick={onOpenWorkspace}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800"
        >
          Launch
          <ArrowRight size={16} />
        </button>
      </div>
    </header>
  );
}

function HeroSection({
  dashboard,
  onOpenWorkspace
}: {
  dashboard: Awaited<ReturnType<typeof api.dashboard>> | undefined;
  onOpenWorkspace: () => void;
}) {
  return (
    <section id="top" className="hero-section px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <div className="section-kicker">For students, interns, builders, freelancers, and career switchers</div>
          <h1 className="mt-4 text-4xl font-semibold tracking-normal text-ink sm:text-5xl lg:text-6xl">
            Build a career portfolio from the work you already do.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-muted">
            ProofStack turns raw work logs into evidence cards, audits your claims, and creates career artifacts that stay tied to real proof.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={onOpenWorkspace}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800"
            >
              Open proof engine
              <ArrowRight size={16} />
            </button>
            <button
              onClick={() => scrollToId("workflow")}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              See workflow
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="mt-8 grid max-w-xl grid-cols-3 gap-3">
            <LandingStat label="Proof cards" value={dashboard?.total_cards ?? 0} />
            <LandingStat label="Avg strength" value={`${dashboard?.average_strength ?? 0}`} />
            <LandingStat label="Strong cards" value={dashboard?.strong_cards ?? 0} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="hero-visual"
        >
          <img src="/assets/proofstack-hero.png" alt="ProofStack evidence dashboard product mockup" />
          <div className="hero-float hero-float-left">
            <SearchCheck size={18} />
            <span>Claim audit ready</span>
          </div>
          <div className="hero-float hero-float-right">
            <LockKeyhole size={18} />
            <span>Source-grounded output</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function ProductSection() {
  return (
    <section id="product" className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <SectionIntro
          kicker="The product"
          title="Not a resume template. A proof operating system."
          text="The problem is not that people lack achievements. The problem is that achievements are buried inside daily logs, half-written notes, and forgotten project decisions."
        />

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {featureCards.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ delay: index * 0.04 }}
                className="feature-card"
              >
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-ink">
                  <Icon size={19} />
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{feature.text}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function WorkflowSection() {
  return (
    <section id="workflow" className="section-band px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <SectionIntro
          kicker="Workflow"
          title="From scattered notes to interview-ready proof."
          text="Each stage is designed to keep the output useful, grounded, and easy to improve."
        />

        <div className="mt-8 grid gap-4 lg:grid-cols-4">
          {workflowSteps.map((step, index) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ delay: index * 0.05 }}
                className="workflow-card"
              >
                <div className="flex items-center justify-between">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-white text-ink">
                    <Icon size={19} />
                  </div>
                  <span className="text-sm font-semibold text-slate-400">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-base font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function UseCaseSection() {
  return (
    <section id="use-cases" className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
        <SectionIntro
          kicker="Audience"
          title="Built for anyone who has work, but no proof system."
          text="The target audience is much bigger than a single exam or niche prep category. ProofStack serves anyone trying to explain practical value clearly."
        />

        <div className="grid gap-3 md:grid-cols-2">
          {useCases.map((item) => (
            <div key={item} className="use-case-row">
              <Check size={17} />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function StackSection() {
  return (
    <section id="stack" className="section-band px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <SectionIntro
          kicker="Full-stack architecture"
          title="Clean React frontend, Python engine, persistent proof library."
          text="The project is intentionally split into a polished client and a backend that owns the computation, contracts, scoring, and storage."
        />

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {stackCards.map((stack) => {
            const Icon = stack.icon;
            return (
              <div key={stack.title} className="stack-card">
                <div className="mb-4 flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-ink text-white">
                    <Icon size={19} />
                  </div>
                  <h3 className="font-semibold text-ink">{stack.title}</h3>
                </div>
                <ul className="space-y-2">
                  {stack.items.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function FAQSection() {
  return (
    <section className="px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <SectionIntro
          kicker="FAQ"
          title="Designed to be useful, not magical."
          text="The system is deliberately transparent so the user knows why an output is strong or weak."
        />
        <div className="mt-8 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white shadow-sm">
          {faqs.map((faq) => (
            <div key={faq.question} className="p-5">
              <h3 className="font-semibold text-ink">{faq.question}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{faq.answer}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-lg border border-slate-200 bg-ink p-6 text-white">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-xl font-semibold">Start with one real work log.</h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Paste it into the workspace and see what proof is already hidden inside.
              </p>
            </div>
            <button
              onClick={() => scrollToId("workspace")}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-ink transition hover:bg-slate-100"
            >
              Open workspace
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function SectionIntro({ kicker, title, text }: { kicker: string; title: string; text: string }) {
  return (
    <div>
      <div className="section-kicker">{kicker}</div>
      <h2 className="mt-2 max-w-3xl text-3xl font-semibold tracking-normal text-ink sm:text-4xl">{title}</h2>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">{text}</p>
    </div>
  );
}

function LandingStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="text-xl font-semibold text-ink">{value}</div>
      <div className="mt-1 text-xs text-muted">{label}</div>
    </div>
  );
}

function WorkspaceNav({ view, setView }: { view: View; setView: (view: View) => void }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 shadow-sm scrollbar-thin">
      <div className="flex min-w-max gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              data-testid={`nav-${item.id}`}
              onClick={() => setView(item.id)}
              className={clsx(
                "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm transition",
                view === item.id ? "bg-ink text-white" : "text-slate-700 hover:bg-slate-100"
              )}
            >
              <Icon size={16} />
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-ink">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}

function SignalGroup({
  title,
  items,
  tone
}: {
  title: string;
  items: string[];
  tone: "blue" | "emerald" | "slate";
}) {
  const toneClass = {
    blue: "bg-blue-50 text-blue-700",
    emerald: "bg-emerald-50 text-emerald-700",
    slate: "bg-slate-100 text-slate-700"
  }[tone];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs font-semibold uppercase text-slate-500">{title}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.length === 0 && <span className="text-sm text-muted">No clear signal detected.</span>}
        {items.map((item) => (
          <span key={item} className={clsx("rounded-full px-2 py-1 text-xs", toneClass)}>
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

function CommandCenter({
  dashboard,
  cards,
  loading
}: {
  dashboard: Awaited<ReturnType<typeof api.dashboard>> | undefined;
  cards: ProofCard[];
  loading: boolean;
}) {
  const topCards = useMemo(() => sampleSize([...cards].sort((a, b) => b.proof_strength - a.proof_strength), 3), [cards]);

  if (loading) return <LoadingPanel label="Loading command center" />;

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-4">
        <Metric label="Proof Health" value={`${dashboard?.proof_health ?? 0}/100`} />
        <Metric label="Proof Cards" value={dashboard?.total_cards ?? 0} />
        <Metric label="Strong Cards" value={dashboard?.strong_cards ?? 0} />
        <Metric label="Weak Cards" value={dashboard?.weak_cards ?? 0} sub={`Avg ${dashboard?.average_strength ?? 0}/100`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Skill Evidence Map" icon={BarChart3}>
          <div className="space-y-3">
            {(dashboard?.skill_map ?? []).length === 0 && <EmptyState text="Import logs to build your skill evidence map." />}
            {(dashboard?.skill_map ?? []).map((row) => (
              <div key={String(row.skill)} className="grid grid-cols-[150px_1fr_92px] items-center gap-3">
                <div className="text-sm font-medium">{row.skill}</div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-emerald-500"
                    style={{ width: `${Math.min(Number(row.average_strength), 100)}%` }}
                  />
                </div>
                <div className="text-right text-sm text-muted">{row.average_strength}/100</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Next Best Actions" icon={Target}>
          <div className="space-y-3">
            {(dashboard?.next_actions ?? []).length === 0 && <EmptyState text="Import logs to see targeted next actions." />}
            {(dashboard?.next_actions ?? []).map((action) => (
              <div key={action} className="rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                {action}
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Best Proof" icon={Sparkles}>
          <div className="space-y-3">
            {topCards.length === 0 && <EmptyState text="Your strongest proof cards will appear here." />}
            {topCards.map((card) => (
              <ProofMini key={card.id ?? card.title} card={card} />
            ))}
          </div>
        </Panel>

        <Panel title="Tool Signals" icon={Code2}>
          <div className="space-y-2">
            {(dashboard?.top_tools ?? []).length === 0 && <EmptyState text="Tools will appear after importing technical logs." />}
            {(dashboard?.top_tools ?? []).map((tool) => (
              <div key={String(tool.tool)} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span>{String(tool.tool)}</span>
                <span className="font-semibold text-ink">{String(tool.cards)}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Role Mix" icon={Users}>
          <div className="space-y-2">
            {(dashboard?.role_mix ?? []).length === 0 && <EmptyState text="Role mix will show builder, driver, collaborator, and learner signals." />}
            {(dashboard?.role_mix ?? []).map((role) => (
              <div key={String(role.role)} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="capitalize">{String(role.role).replace("-", " ")}</span>
                <span className="font-semibold text-ink">{String(role.cards)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ImportLogs({
  text,
  setText,
  result,
  importing,
  saving,
  onSample,
  onImport,
  onSave,
  onLabel,
  labeling
}: {
  text: string;
  setText: (value: string) => void;
  result: ImportResponse | null;
  importing: boolean;
  saving: boolean;
  onSample: () => void;
  onImport: () => void;
  onSave: (cards: ProofCard[]) => void;
  onLabel: (card: ProofCard, label: string) => void;
  labeling: boolean;
}) {
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(new Set());
  const cards = result?.cards ?? [];

  function toggle(index: number) {
    const next = new Set(selectedIndexes);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setSelectedIndexes(next);
  }

  const selectedCards = cards.filter((_, index) => selectedIndexes.has(index));

  return (
    <div className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr]">
      <Panel title="Import Work Logs" icon={Upload}>
        <textarea
          data-testid="import-textarea"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste EODs, project notes, GitHub updates, journal entries, or appraisal notes..."
          className="h-[360px] w-full resize-none rounded-lg border border-slate-200 bg-white p-4 text-sm leading-6 shadow-inner transition focus:border-blue-500"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <ActionButton testId="extract-cards" onClick={onImport} loading={importing} icon={Wand2}>
            Extract proof cards
          </ActionButton>
          <button
            data-testid="use-sample-log"
            onClick={onSample}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50"
          >
            <ClipboardList size={16} />
            Use sample log
          </button>
        </div>
        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-muted">
          Good logs mention what you built, fixed, learned, improved, analyzed, shipped, or helped someone do.
        </div>
      </Panel>

      <Panel title="Extracted Proof Cards" icon={Layers3}>
        {!result && <EmptyState text="Run extraction to see ranked proof cards." />}
        {result && (
          <>
            <div className="mb-4 grid gap-2 sm:grid-cols-3">
              <Metric label="Cards" value={result.cards.length} />
              <Metric label="Themes" value={result.themes.length} />
              <Metric label="Selected" value={selectedCards.length} />
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              <ActionButton
                testId="save-selected-cards"
                onClick={() => onSave(selectedCards.length ? selectedCards : sampleSize(cards, 5))}
                loading={saving}
                icon={Check}
              >
                Save selected
              </ActionButton>
              <button
                data-testid="select-all-cards"
                onClick={() => setSelectedIndexes(new Set(cards.map((_, index) => index)))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                Select all
              </button>
            </div>

            <div className="max-h-[520px] space-y-3 overflow-auto pr-1 scrollbar-thin">
              {cards.map((card, index) => (
                <motion.button
                  key={`${card.title}-${index}`}
                  data-testid={`extracted-card-${index}`}
                  onClick={() => toggle(index)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.035 }}
                  className={clsx(
                    "w-full rounded-lg border bg-white p-4 text-left transition hover:border-blue-300",
                    selectedIndexes.has(index) ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
                  )}
                >
                  <ProofCardContent card={card} onLabel={onLabel} labeling={labeling} />
                </motion.button>
              ))}
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}

function ProofCards({
  cards,
  loading,
  onLabel,
  labeling
}: {
  cards: ProofCard[];
  loading: boolean;
  onLabel: (card: ProofCard, label: string) => void;
  labeling: boolean;
}) {
  if (loading) return <LoadingPanel label="Loading proof cards" />;
  return (
    <Panel title="Proof Card Library" icon={Layers3}>
      {cards.length === 0 && <EmptyState text="Saved cards from imported logs will appear here." />}
      <div className="grid gap-4 xl:grid-cols-2">
        {cards.map((card) => (
          <motion.div key={card.id ?? card.title} layout className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <ProofCardContent card={card} onLabel={onLabel} labeling={labeling} />
          </motion.div>
        ))}
      </div>
    </Panel>
  );
}

function CoachPanel({
  targetRole,
  setTargetRole,
  coach,
  loading,
  onRun,
  dashboard
}: {
  targetRole: string;
  setTargetRole: (role: string) => void;
  coach: Coach | null;
  loading: boolean;
  onRun: () => void;
  dashboard: Awaited<ReturnType<typeof api.dashboard>> | undefined;
}) {
  const roleOptions = ["full-stack developer", "frontend product builder", "python ai/ml builder", "early-career product builder"];
  const activeHealth = coach?.health_score ?? dashboard?.proof_health ?? 0;
  const activeLevel = coach?.readiness_level ?? (activeHealth >= 66 ? "Strong, needs sharpening" : activeHealth > 0 ? "Developing proof base" : "No evidence yet");

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-[0.86fr_1.14fr]">
        <Panel title="Proof Coach" icon={BookOpenCheck}>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr] sm:items-center">
            <div className="proof-ring" style={{ "--score": activeHealth } as CSSProperties & Record<string, number>}>
              <div>
                <strong>{activeHealth}</strong>
                <span>/100</span>
              </div>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-ink">{activeLevel}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                Choose a target role and run the coach to get role fit, next evidence moves, and interview-safe claims.
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label className="text-sm font-medium text-ink">Target role</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {roleOptions.map((role) => (
                <button
                  key={role}
                  onClick={() => setTargetRole(role)}
                  className={clsx(
                    "rounded-full border px-3 py-1.5 text-xs capitalize transition",
                    targetRole === role ? "border-ink bg-ink text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  {role}
                </button>
              ))}
            </div>
            <input
              value={targetRole}
              onChange={(event) => setTargetRole(event.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"
              placeholder="Example: backend engineer, data analyst, product intern"
            />
          </div>

          <ActionButton testId="run-coach" onClick={onRun} loading={loading} icon={Sparkles} className="mt-4">
            Run proof coach
          </ActionButton>
        </Panel>

        <Panel title="Role Fit" icon={Gauge}>
          {!coach && <EmptyState text="Run the coach to compare your saved evidence with role profiles." />}
          {coach && (
            <div className="space-y-3">
              {coach.role_fit.map((row) => (
                <div key={String(row.role)} className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold">{String(row.role)}</div>
                    <div className="text-sm font-semibold text-ink">{String(row.fit_score)}/100</div>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-blue-500" style={{ width: `${Math.min(Number(row.fit_score), 100)}%` }} />
                  </div>
                  <div className="mt-2 text-xs text-muted">Missing: {String(row.missing)}</div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Priority Gaps" icon={Target}>
          <ListBlock title="Gaps" items={coach?.priority_gaps ?? dashboard?.gaps ?? []} />
          {!coach && <div className="mt-3 text-sm text-muted">Run the coach for deeper gap analysis.</div>}
        </Panel>

        <Panel title="Next Actions" icon={Route}>
          <ListBlock title="Actions" items={coach?.next_actions ?? dashboard?.next_actions ?? []} />
        </Panel>

        <Panel title="Interview-Safe Claims" icon={MessageSquareQuote}>
          <ListBlock title="Claims to test" items={coach?.claim_suggestions ?? dashboard?.interview_claims ?? []} />
        </Panel>

        <Panel title="Evidence Backlog" icon={BookOpenCheck}>
          <ListBlock title="Logs to capture next" items={coach?.evidence_backlog ?? []} />
          {!coach && <EmptyState text="Run the coach to create a focused evidence backlog." />}
        </Panel>
      </div>

      <Panel title="Practice Questions" icon={SearchCheck}>
        <ListBlock title="Questions" items={coach?.practice_questions ?? []} />
        {!coach && <EmptyState text="Run the coach to generate practice questions from your current proof base." />}
      </Panel>
    </div>
  );
}

function JobFitPanel({
  jobDescription,
  setJobDescription,
  result,
  loading,
  onSample,
  onAnalyze
}: {
  jobDescription: string;
  setJobDescription: (value: string) => void;
  result: JobFit | null;
  loading: boolean;
  onSample: () => void;
  onAnalyze: () => void;
}) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Panel title="Job Description" icon={Target}>
          <textarea
            data-testid="job-fit-description"
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            className="h-[340px] w-full resize-none rounded-lg border border-slate-200 bg-white p-4 text-sm leading-6 shadow-inner transition focus:border-blue-500"
            placeholder="Paste one job description here..."
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <ActionButton testId="analyze-job-fit" onClick={onAnalyze} loading={loading} icon={Target}>
              Analyze job fit
            </ActionButton>
            <button
              onClick={onSample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50"
            >
              <ClipboardList size={16} />
              Use sample JD
            </button>
          </div>
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-muted">
            Job Fit uses saved proof cards only. If a claim is not backed by evidence, it appears as a gap instead of becoming a fake resume bullet.
          </div>
        </Panel>

        <Panel title="Fit Snapshot" icon={Gauge}>
          {!result && <EmptyState text="Analyze a job description to see fit score, role signals, missing proof, and grounded application assets." />}
          {result && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric label="Fit Score" value={`${result.fit_score}/100`} sub={result.readiness_level} />
                <Metric label="Role" value={result.detected_role} sub="Detected target" />
                <Metric label="Evidence" value={result.matched_evidence.length} sub="Matched cards" />
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <SignalGroup title="Required skills" items={result.required_skills} tone="blue" />
                <SignalGroup title="Required tools" items={result.required_tools} tone="emerald" />
              </div>

              <SignalGroup title="Keyword signals" items={result.keyword_signals} tone="slate" />
              <ListBlock title="Weak claims to avoid" items={result.weak_claims} tone="risk" />
            </div>
          )}
        </Panel>
      </div>

      {result && (
        <>
          <Panel title="Matched Evidence" icon={Layers3}>
            {result.matched_evidence.length === 0 && <EmptyState text="No saved proof card strongly matches this job yet." />}
            <div className="grid gap-3 lg:grid-cols-2">
              {result.matched_evidence.map((card) => (
                <div key={`${card.card_id ?? card.title}-${card.match_score}`} className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-ink">{card.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-muted">{card.resume_bullet}</p>
                    </div>
                    <span className={clsx("rounded-full border px-2.5 py-1 text-xs font-medium", strengthTone(card.match_score))}>
                      {card.match_score}/100 match
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {card.matched_signals.map((signal) => (
                      <span key={signal} className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">
                        {signal}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
            <Panel title="Proof Gaps" icon={SearchCheck}>
              {result.missing_requirements.length === 0 && <EmptyState text="No major requirement gap found from saved proof." />}
              <div className="space-y-3">
                {result.missing_requirements.map((gap) => (
                  <div key={`${gap.kind}-${gap.requirement}`} className="rounded-lg border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-ink">{gap.requirement}</div>
                      <span
                        className={clsx(
                          "rounded-full px-2.5 py-1 text-xs font-medium",
                          gap.severity === "High" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"
                        )}
                      >
                        {gap.severity} {gap.kind}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted">{gap.reason}</p>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{gap.proof_action}</p>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="7-Day Proof Sprint" icon={Route}>
              <ListBlock title="Actions" items={result.seven_day_sprint} />
            </Panel>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
            <Panel title="Tailored Resume Bullets" icon={FileCheck2}>
              <ListBlock title="Use only if true" items={result.tailored_resume_bullets} />
              {result.tailored_resume_bullets.length === 0 && <EmptyState text="No defensible tailored bullet yet. Fill the proof gaps first." />}
            </Panel>

            <Panel title="Interview Defense" icon={MessageSquareQuote}>
              <ListBlock title="Focus stories" items={result.interview_focus} />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function MLLabPanel({
  text,
  setText,
  score,
  batchScore,
  scoring,
  scoringCards,
  onScore,
  onScoreCards
}: {
  text: string;
  setText: (value: string) => void;
  score: MLScore | null;
  batchScore: MLBatchScore | null;
  scoring: boolean;
  scoringCards: boolean;
  onScore: () => void;
  onScoreCards: () => void;
}) {
  const metrics = score?.training_metrics ?? batchScore?.training_metrics;
  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-[0.88fr_1.12fr]">
        <Panel title="PyTorch Proof Model" icon={Brain}>
          <textarea
            data-testid="ml-textarea"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-[260px] w-full resize-none rounded-lg border border-slate-200 bg-white p-4 text-sm leading-6 shadow-inner transition focus:border-blue-500"
            placeholder="Paste one proof card, resume bullet, or EOD moment..."
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <ActionButton testId="score-ml-text" onClick={onScore} loading={scoring} icon={Brain}>
              Score text with PyTorch
            </ActionButton>
            <button
              data-testid="score-ml-cards"
              onClick={onScoreCards}
              disabled={scoringCards}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {scoringCards ? <Loader2 size={16} className="animate-spin" /> : <Layers3 size={16} />}
              Score saved cards
            </button>
          </div>
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-muted">
            This trains a small neural network on engineered proof signals, then compares model output with the deterministic proof score.
          </div>
        </Panel>

        <Panel title="ML Verdict" icon={Gauge}>
          {!score && <EmptyState text="Run the PyTorch scorer to see ML score, class confidence, probabilities, and signal breakdown." />}
          {score && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric label="ML Score" value={`${score.ml_score}/100`} sub={score.ml_category} />
                <Metric label="Rule Score" value={`${score.rule_score}/100`} sub={score.rule_level} />
                <Metric label="Confidence" value={`${Math.round(score.confidence * 100)}%`} sub={score.model_version} />
              </div>

              <div>
                <h3 className="mb-2 font-semibold">Class Probabilities</h3>
                <div className="space-y-2">
                  {Object.entries(score.probabilities).map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[92px_1fr_48px] items-center gap-3 text-sm">
                      <span>{label}</span>
                      <div className="h-2 rounded-full bg-slate-100">
                        <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.round(value * 100)}%` }} />
                      </div>
                      <span className="text-right text-muted">{Math.round(value * 100)}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 font-semibold">Feature Signals</h3>
                <div className="grid gap-2 md:grid-cols-2">
                  {score.features.map((feature) => (
                    <div key={feature.name} className="rounded-lg border border-slate-200 bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{feature.name.replace(/_/g, " ")}</span>
                        <span className="text-sm text-muted">{Math.round(feature.value * 100)}%</span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                        <div className="h-1.5 rounded-full bg-blue-500" style={{ width: `${Math.round(feature.value * 100)}%` }} />
                      </div>
                      <p className="mt-2 text-xs leading-5 text-muted">{feature.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              <ListBlock title="ML Suggestions" items={score.suggestions} />
            </div>
          )}
        </Panel>
      </div>

      {metrics && (
        <div className="grid gap-3 md:grid-cols-4">
          <Metric label="Training Epochs" value={metrics.epochs} />
          <Metric label="Train Loss" value={metrics.train_loss} />
          <Metric label="Test Loss" value={metrics.test_loss} />
          <Metric label="Test Accuracy" value={`${metrics.test_accuracy}%`} />
        </div>
      )}

      <Panel title="Saved Card ML Scores" icon={Layers3}>
        {!batchScore && <EmptyState text="Score saved cards to compare rule score with the PyTorch model for every proof card." />}
        {batchScore && (
          <div className="grid gap-3 lg:grid-cols-2">
            {batchScore.cards.map((card) => (
              <div key={`${card.card_id ?? card.title}-${card.title}`} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-ink">{card.title}</h3>
                    <p className="mt-1 text-sm text-muted">
                      ML: {card.ml_score}/100 {card.ml_category} | Rule: {card.rule_score}/100
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700">
                    {Math.round(card.confidence * 100)}% confidence
                  </span>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs font-semibold uppercase text-slate-500">Strong signals</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {card.strongest_signals.map((signal) => (
                        <span key={signal} className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">
                          {signal.replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3">
                    <div className="text-xs font-semibold uppercase text-amber-800">Weak signals</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {card.weakest_signals.map((signal) => (
                        <span key={signal} className="rounded-full bg-white px-2 py-1 text-xs text-amber-800">
                          {signal.replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function DatasetStudioPanel({
  dataset,
  loading,
  training,
  error,
  onTrain
}: {
  dataset: Awaited<ReturnType<typeof api.dataset>> | undefined;
  loading: boolean;
  training: boolean;
  error: string | null;
  onTrain: () => void;
}) {
  if (loading) return <LoadingPanel label="Loading dataset studio" />;

  const metrics = dataset?.training_metrics;
  const distribution = dataset?.class_distribution ?? [];
  const labels = dataset?.labels ?? [];

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-4">
        <Metric label="Labels" value={dataset?.total_labels ?? 0} sub={dataset?.training_ready ? "Training ready" : "Needs more feedback"} />
        <Metric label="Artifact" value={dataset?.model_artifact_exists ? "Saved" : "Synthetic"} sub={dataset?.last_trained_at ?? "No feedback run yet"} />
        <Metric label="Epochs" value={metrics?.epochs ?? 0} sub="Last feedback model" />
        <Metric label="Accuracy" value={metrics ? `${metrics.test_accuracy}%` : "N/A"} sub="Validation split" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr]">
        <Panel title="Dataset Health" icon={Database}>
          <div className="space-y-3">
            {distribution.map((row) => {
              const label = String(row.label);
              const count = Number(row.count ?? 0);
              const share = Number(row.share ?? 0);
              return (
                <div key={label} className="grid grid-cols-[112px_1fr_46px] items-center gap-3 text-sm">
                  <span className="font-medium text-slate-700">{label}</span>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-blue-500" style={{ width: `${share}%` }} />
                  </div>
                  <span className="text-right text-muted">{count}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              data-testid="train-ml-model"
              onClick={onTrain}
              disabled={training || !dataset?.training_ready}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {training ? <Loader2 size={16} className="animate-spin" /> : <Brain size={16} />}
              Train feedback model
            </button>
            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-muted">
              PyTorch artifact persists under backend data
            </span>
          </div>

          {error && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
        </Panel>

        <Panel title="Recommendations" icon={Target}>
          <ListBlock title="Next dataset moves" items={dataset?.recommendations ?? []} />
          {dataset?.model_artifact_path && (
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-muted">
              {dataset.model_artifact_path}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Recent Feedback Labels" icon={Check}>
        {labels.length === 0 && <EmptyState text="Label proof cards as Strong, Usable, Needs detail, Vague, or Wrong extraction to build a training set." />}
        <div className="grid gap-3 lg:grid-cols-2">
          {labels.map((label) => (
            <div key={label.id ?? `${label.label}-${label.raw_text}`} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">{label.label}</span>
                <span className="text-xs text-muted">{label.created_at ?? "Just now"}</span>
              </div>
              <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-700">{label.raw_text}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function ClaimAuditPanel({
  claim,
  setClaim,
  audit,
  loading,
  onAudit
}: {
  claim: string;
  setClaim: (claim: string) => void;
  audit: ClaimAudit | null;
  loading: boolean;
  onAudit: () => void;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
      <Panel title="Claim Audit" icon={SearchCheck}>
        <input
          data-testid="claim-input"
          value={claim}
          onChange={(event) => setClaim(event.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"
          placeholder="Example: I am good at problem solving."
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {["I take ownership of my work.", "I learn new tools quickly.", "I communicate clearly with teams."].map((item) => (
            <button
              key={item}
              onClick={() => setClaim(item)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
            >
              {item}
            </button>
          ))}
        </div>
        <ActionButton testId="audit-claim" onClick={onAudit} loading={loading} icon={Target} className="mt-4">
          Audit claim
        </ActionButton>
      </Panel>

      <Panel title="Audit Result" icon={MessageSquareQuote}>
        {!audit && <EmptyState text="Run an audit to see support score, risks, and follow-up questions." />}
        {audit && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric label="Verdict" value={audit.verdict} />
              <Metric label="Support" value={`${audit.support_score}/100`} />
              <Metric label="Required" value={audit.required_skills.length} sub={audit.required_skills.join(", ") || "Clarify claim"} />
            </div>
            <ListBlock title="Risks" items={audit.risks} tone="risk" />
            <ListBlock title="Repair Plan" items={audit.repair_plan} />
            <ListBlock title="Follow-up Questions" items={audit.follow_up_questions} />
            <div className="space-y-3">
              {audit.best_evidence.map((card) => (
                <ProofMini key={card.id ?? card.title} card={card} />
              ))}
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}

function ArtifactsPanel({
  artifacts,
  loading,
  onGenerate
}: {
  artifacts: Artifacts | null;
  loading: boolean;
  onGenerate: () => void;
}) {
  return (
    <Panel title="Generated Artifacts" icon={FileText}>
      <ActionButton testId="generate-artifacts" onClick={onGenerate} loading={loading} icon={Sparkles}>
        Generate from saved cards
      </ActionButton>
      {!artifacts && <EmptyState text="Generate resume bullets, STAR stories, portfolio cases, and LinkedIn drafts." />}
      {artifacts && (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <OutputList title="Resume Bullets" items={artifacts.resume_bullets} />
          <OutputList title="Portfolio Angles" items={artifacts.portfolio_cases} />
          <OutputList title="LinkedIn Drafts" items={artifacts.linkedin_drafts} />
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="font-semibold">STAR Stories</h3>
            <div className="mt-3 space-y-4">
              {artifacts.star_stories.map((story, index) => (
                <div key={index} className="rounded-lg bg-slate-50 p-3 text-sm leading-6">
                  <p>{story.situation}</p>
                  <p>{story.task}</p>
                  <p>{story.action}</p>
                  <p>{story.result}</p>
                  <p>{story.learning}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}

function Panel({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white/94 p-5 shadow-panel backdrop-blur">
      <div className="mb-4 flex items-center gap-2">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-ink">
          <Icon size={18} />
        </div>
        <h2 className="text-lg font-semibold tracking-normal">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  loading,
  icon: Icon,
  className,
  testId
}: {
  children: ReactNode;
  onClick: () => void;
  loading?: boolean;
  icon: LucideIcon;
  className?: string;
  testId?: string;
}) {
  return (
    <button
      data-testid={testId}
      onClick={onClick}
      disabled={loading}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70",
        className
      )}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}
      {children}
    </button>
  );
}

function ProofCardContent({
  card,
  onLabel,
  labeling = false
}: {
  card: ProofCard;
  onLabel?: (card: ProofCard, label: string) => void;
  labeling?: boolean;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-ink">{card.title}</h3>
          <p className="mt-1 text-sm leading-6 text-muted">{card.summary}</p>
        </div>
        <span className={clsx("rounded-full border px-2.5 py-1 text-xs font-medium", strengthTone(card.proof_strength))}>
          {card.proof_strength}/100
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(card.proof_tags ?? []).map((tag) => (
          <span key={tag} className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">
            {tag}
          </span>
        ))}
        {card.skills.map((skill) => (
          <span key={skill.key} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
            {skill.label}
          </span>
        ))}
        {card.tools.map((tool) => (
          <span key={tool} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700">
            {tool}
          </span>
        ))}
      </div>
      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">{card.resume_bullet}</div>
      {onLabel && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
          <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Feedback label</div>
          <div className="flex flex-wrap gap-2">
            {feedbackLabels.map((label) => (
              <button
                key={label}
                type="button"
                disabled={labeling}
                onClick={(event) => {
                  event.stopPropagation();
                  onLabel(card, label);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {card.missing_evidence.length > 0 && (
        <div className="mt-2 text-xs text-amber-700">Missing: {card.missing_evidence.join(", ")}</div>
      )}
      {(card.improvement_actions ?? []).length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <div className="text-xs font-semibold uppercase text-amber-800">Upgrade moves</div>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-amber-800">
            {(card.improvement_actions ?? []).map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ul>
        </div>
      )}
      {(card.evidence_questions ?? []).length > 0 && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
          <div className="text-xs font-semibold uppercase text-slate-500">Questions to answer</div>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-slate-600">
            {(card.evidence_questions ?? []).slice(0, 3).map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProofMini({ card }: { card: ProofCard }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium">{card.title}</div>
        <span className="text-xs text-muted">{card.proof_strength}/100</span>
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-muted">{card.resume_bullet}</p>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-muted">
      {text}
    </div>
  );
}

function LoadingPanel({ label }: { label: string }) {
  return (
    <div className="grid min-h-[260px] place-items-center rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center gap-3 text-muted">
        <Loader2 className="animate-spin" size={20} />
        {label}
      </div>
    </div>
  );
}

function ListBlock({ title, items, tone }: { title: string; items: string[]; tone?: "risk" }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item}
            className={clsx(
              "rounded-lg px-3 py-2 text-sm leading-6",
              tone === "risk" ? "bg-rose-50 text-rose-800" : "bg-slate-50 text-slate-700"
            )}
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function OutputList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-3 space-y-3">
        {items.map((item, index) => (
          <div key={`${title}-${index}`} className="rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;

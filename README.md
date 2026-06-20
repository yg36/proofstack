# ProofStack

ProofStack is a career proof engine for students, interns, early-career professionals, freelancers, and builders who do real work but struggle to convert it into credible resume bullets, interview stories, portfolio cases, and performance review evidence.

Most career tools start with polished claims. ProofStack starts with raw logs and asks: what can you actually prove?

## Problem

People forget useful work details, overstate weak claims, or write generic resume lines such as "good team player" and "quick learner". The real proof usually exists in scattered EODs, GitHub notes, journal entries, project updates, and review feedback.

ProofStack converts those notes into structured evidence without inventing missing impact.

## What It Builds

- Product landing page with sticky navigation, hero visual, workflow, use cases, stack section, FAQ, and CTA
- Proof cards from daily logs and project notes
- Skill evidence map across problem solving, ownership, collaboration, communication, execution, learning, and more
- Proof Coach with health score, role-fit comparison, priority gaps, next actions, claim suggestions, practice questions, and evidence backlog
- Job Fit Proof Gap that maps saved evidence against a pasted job description
- PyTorch ML Lab that compares deterministic proof scoring with a trained neural proof-signal model
- Feedback labels on proof cards: Strong, Usable, Needs detail, Vague, and Wrong extraction
- Dataset Studio for label distribution, training readiness, saved model artifact status, and retraining
- Claim audit for interview or resume statements
- Resume bullets grounded in actual logs
- STAR stories for interviews
- Portfolio case angles
- LinkedIn post drafts
- Missing evidence flags, so weak proof is improved instead of exaggerated

## USP

ProofStack is evidence-first, not template-first.

It does not ask the user to guess their score or manually rate themselves. It extracts concrete moments from text, scores proof quality, identifies missing context/result/metric evidence, and audits whether a claim is actually supported by saved proof cards.

The learning layer is also inspectable. Users label real proof cards, see whether the dataset is balanced enough to train, then retrain a persisted PyTorch model from those labels instead of trusting a hidden black-box score.

The business differentiator is Job Fit Proof Gap: users can paste a job description and see which requirements are backed by real proof, which claims are risky, and what they should build or document before applying.

## Workflow

1. Paste EODs, project logs, GitHub notes, or journal entries.
2. Extract ranked proof cards.
3. Save useful cards to the proof library.
4. Label cards to teach the model what strong, usable, weak, or wrong proof looks like.
5. Use Dataset Studio to inspect label balance and retrain the PyTorch feedback model.
6. Paste a job description and run Job Fit Proof Gap.
7. Use only evidence-backed bullets for that application.
8. Audit a claim before putting it in a resume or saying it in an interview.
9. Generate grounded career artifacts from saved proof.

## Tech Stack

Frontend:

- React
- TypeScript
- Vite
- Tailwind CSS
- Framer Motion
- TanStack Query
- Lucide React
- Generated hero image stored at `frontend/public/assets/proofstack-hero.png`

Backend:

- Python
- FastAPI
- Pydantic
- PyTorch
- NumPy
- SQLite
- Pytest

## Architecture

```mermaid
flowchart LR
  A["Raw logs"] --> B["FastAPI import endpoint"]
  B --> C["Moment extraction"]
  C --> D["Skill and proof scoring"]
  D --> E["Proof cards"]
  E --> F["SQLite proof library"]
  E --> K["Feedback labels"]
  K --> L["Dataset Studio"]
  L --> M["Persisted PyTorch artifact"]
  F --> G["Dashboard and skill map"]
  F --> H["Claim audit"]
  F --> I["Resume, STAR, portfolio, LinkedIn artifacts"]
  F --> O["Job Fit Proof Gap"]
  M --> N["ML Lab scoring"]
  P["Job description"] --> O
  J["React UI"] --> B
  J --> F
  J --> K
  J --> L
  J --> G
  J --> H
  J --> I
  J --> O
```

## Run Locally

Start the backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend:

```bash
cd frontend
npm install
npm run dev -- --port 5173
```

Open:

```text
http://localhost:5173
```

If another app is already using the default ports, start the backend on another port and point the frontend at it:

```bash
cd frontend
set VITE_API_URL=http://localhost:8001
npm run dev -- --port 5176
```

## API

- `GET /health`
- `POST /api/import`
- `GET /api/cards`
- `POST /api/cards`
- `DELETE /api/cards`
- `POST /api/labels`
- `GET /api/dataset`
- `POST /api/claim-audit`
- `POST /api/artifacts`
- `POST /api/coach`
- `POST /api/job-fit`
- `POST /api/ml/score`
- `POST /api/ml/cards`
- `POST /api/ml/train`
- `GET /api/dashboard`

## PyTorch Layer

ProofStack includes a small PyTorch model called `ProofSignalNet`.

It learns from engineered proof-card signals such as detail depth, skill coverage, tool coverage, context, impact, metrics, specificity, action verbs, collaboration, and technical evidence.

The ML Lab shows:

- deterministic rule score vs PyTorch model score
- predicted category: Thin, Needs detail, Usable, or Strong
- model confidence and class probabilities
- feature signal breakdown
- training metrics
- saved-card batch scoring

Dataset Studio adds the feedback loop:

- save labels directly from proof cards
- inspect class distribution and readiness
- train with user labels plus synthetic baseline data
- persist the model artifact at `backend/data/models/proof_signal_net.pt`
- reload the saved artifact automatically when the API starts

## Job Fit Proof Gap

The Job Fit workspace turns ProofStack into an application-decision tool.

Users paste a job description and ProofStack returns:

- detected target role
- required skills, tools, and keyword signals
- fit score from saved proof cards
- matched evidence cards with match signals
- missing requirements and concrete proof actions
- risky claims to avoid
- tailored resume bullets grounded in saved proof
- interview defense focus
- a 7-day proof sprint for the biggest gaps

## Development Checks

Backend tests:

```bash
cd backend
pytest -q
```

Frontend build:

```bash
cd frontend
npm run build
```

## Future Scale

- Replace SQLite with Postgres
- Add user accounts and private workspaces
- Add source integrations for GitHub, Notion, Google Docs, and calendar notes
- Add semantic embeddings for stronger matching
- Add role-specific scoring profiles
- Add export to PDF, DOCX, and LinkedIn-ready formats
- Add active learning prompts for cards where rule score and ML confidence disagree

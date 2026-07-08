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
- Claim audit for interview or resume statements
- Resume bullets grounded in actual logs
- STAR stories for interviews
- Portfolio case angles
- LinkedIn post drafts
- Missing evidence flags, so weak proof is improved instead of exaggerated

## USP

ProofStack is evidence-first, not template-first.

It does not ask the user to guess their score or manually rate themselves. It extracts concrete moments from text, scores proof quality, identifies missing context/result/metric evidence, and audits whether a claim is actually supported by saved proof cards.

## Workflow

1. Paste EODs, project logs, GitHub notes, or journal entries.
2. Extract ranked proof cards.
3. Save useful cards to the proof library.
4. Audit a claim before putting it in a resume or saying it in an interview.
5. Generate grounded career artifacts from saved proof.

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
  F --> G["Dashboard and skill map"]
  F --> H["Claim audit"]
  F --> I["Resume, STAR, portfolio, LinkedIn artifacts"]
  J["React UI"] --> B
  J --> F
  J --> G
  J --> H
  J --> I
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
- `POST /api/claim-audit`
- `POST /api/artifacts`
- `POST /api/coach`
- `GET /api/dashboard`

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

<!-- repository-refresh: 2026-06-29 | preserved-order-rank: 004/71 -->

<!-- github-activity-refresh:start -->
repo: proofstack
refreshed_at: 2026-07-08T06:40:45.993Z
<!-- github-activity-refresh:end -->

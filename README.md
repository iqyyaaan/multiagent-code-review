# Multi-Agent Code Reviewer

An AI-powered code review system where five specialised AI agents independently analyse your code, debate each other's findings, and synthesise a single consolidated report — complete with severity-ranked findings, before/after code fixes, generated test cases, and one-click fix application.

Built with GPT-4o, FastAPI, and React, with a fully animated iOS-style interface.

---

## What it does

Paste code, upload a file, point it at a public GitHub file, or paste a GitHub Pull Request URL — and watch five AI agents review it from completely different angles:

| Agent | Focus |
|---|---|
| 🛡️ Security Auditor | SQL injection, hardcoded secrets, broken auth, insecure crypto |
| ⚡ Performance Engineer | O(n²) loops, N+1 queries, missing caching, blocking I/O |
| 🧩 Code Quality Reviewer | Poor naming, code duplication, missing error handling, logic bugs |
| 📄 Documentation Agent | Missing docstrings, undocumented parameters, magic numbers |
| 🧪 Test Generator | Untested edge cases — writes real PyTest/Jest/JUnit test code |

After their first pass, the agents **debate** — each one reads the other four reviews and explicitly agrees, disagrees with a stated reason, or surfaces a new finding the others missed. A final orchestrator agent reads the full debate and produces one ranked report.

---

## Key features

- **Multi-agent debate protocol** — not just five parallel reviews, agents genuinely argue with each other before the final verdict
- **Four input modes** — paste code, upload a file, fetch any public GitHub file by URL, or review an entire GitHub Pull Request (changed-lines only, multi-file)
- **Before/after code diffs** — every finding shows the broken snippet in red and the fixed version in green
- **Apply Fix** — click a button to patch the broken code live in the browser, stacking multiple fixes, with copy-to-clipboard
- **Generated test cases** — the Test Generator agent writes complete, runnable test files for untested code paths
- **Review History** — every review is saved to a local SQLite database with a slide-in history panel, scores, and severity badges
- **PDF export** — download the full visual report as a polished multi-page PDF
- **PR Review** — paste a GitHub PR URL and get a per-file breakdown of agent findings across the whole PR
- **Fully animated UI** — glassmorphism, spring physics, live score counters, and breathing agent cards built with Framer Motion

---

## Tech stack

**Backend:** Python, FastAPI, OpenAI GPT-4o, httpx, SQLite
**Frontend:** React, Vite, Framer Motion, Axios, jsPDF, html2canvas, Lucide icons

---

## Architecture

```
User Input (paste / upload / GitHub file / PR URL)
        │
        ▼
┌───────────────────────────────────────────┐
│  Step 1 — 5 agents review in parallel      │
│  (Security, Performance, Quality,          │
│   Documentation, Tests)                    │
└───────────────────────────────────────────┘
        │
        ▼
┌───────────────────────────────────────────┐
│  Step 2 — Debate round                     │
│  Each agent reads the other 4 and          │
│  agrees / disagrees / adds new findings    │
└───────────────────────────────────────────┘
        │
        ▼
┌───────────────────────────────────────────┐
│  Step 3 — Orchestrator                     │
│  Resolves conflicts, ranks by severity,    │
│  produces final score + fixed code         │
└───────────────────────────────────────────┘
        │
        ▼
   Saved to history (SQLite) → Rendered in UI
```

---

## Running it locally

### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file in `backend/`:

```
OPENAI_API_KEY=your-openai-key-here
```

Then start the server:

```bash
uvicorn main:app --reload
```

Runs on `http://localhost:8000`. Interactive API docs at `http://localhost:8000/docs`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Runs on `http://localhost:5173` (or `5174` if 5173 is taken).

---

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/review` | Review pasted code |
| POST | `/review/upload` | Review an uploaded file |
| POST | `/review/github` | Review a public GitHub file by URL |
| POST | `/review/pr` | Review all changed files in a GitHub Pull Request |
| GET | `/history` | List past reviews with stats |
| GET | `/history/{id}` | Get a specific past review |
| DELETE | `/history/{id}` | Delete a past review |

---

## Why this project

Most AI code review tools run a single LLM call with one big prompt. This project explores whether **specialised, narrowly-scoped agents that genuinely debate each other** produce better, more defensible findings than a single generalist pass — while keeping every agent's reasoning visible and auditable rather than hidden inside one opaque response.

---

## Future improvements

- RAG-based custom coding standards (upload your team's style guide, agents enforce it)
- Semgrep and Bandit integration for hybrid static + AI analysis
- GitHub Action for automatic CI review on every PR
- Posting findings back as real PR comments via the GitHub API
- Docker Compose for one-command setup

---

## License

MIT
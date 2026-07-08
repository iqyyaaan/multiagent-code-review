# PANEL — The Agentic Code Review Platform

A full-fledged, multi-user AI code review web application. Five specialised AI agents independently analyse your code, debate each other's findings, and synthesise a single consolidated report — corroborated by **Semgrep** static analysis, gated behind real authentication, and ready to deploy with Docker.

Built with GPT-4o, FastAPI, React, and Semgrep.

---

## What it does

Sign up (email/password or GitHub), then paste code, upload a file, point it at a public GitHub file, or paste a GitHub Pull Request URL — and watch five AI agents plus a static analysis engine review it from completely different angles:

| Agent | Focus |
|---|---|
| 🛡️ Security Auditor | SQL injection, hardcoded secrets, broken auth, insecure crypto |
| ⚡ Performance Engineer | O(n²) loops, N+1 queries, missing caching, blocking I/O |
| 🧩 Code Quality Reviewer | Poor naming, code duplication, missing error handling, logic bugs |
| 📄 Documentation Agent | Missing docstrings, undocumented parameters, magic numbers |
| 🧪 Test Generator | Untested edge cases — writes real PyTest/Jest/JUnit test code |
| 🖥️ Semgrep | Deterministic, rule-based static analysis — corroborates and cross-checks the AI agents |

After their first pass, the five AI agents **debate** — each one reads the other four reviews and explicitly agrees, disagrees with a stated reason, or surfaces a new finding the others missed. A final orchestrator agent reads the full debate plus the Semgrep findings and produces one ranked report.

---

## Key features

- **Authentication** — email/password signup with email verification and password reset, plus "Sign in with GitHub" OAuth. JWT access/refresh tokens with automatic silent refresh.
- **Multi-user** — every review and history entry is scoped to the signed-in account; SQLite schema supports multiple users out of the box.
- **Multi-agent debate protocol** — not just five parallel reviews, agents genuinely argue with each other before the final verdict.
- **Semgrep static analysis** — runs alongside the AI agents on every review and feeds its findings into the orchestrator for corroboration, plus its own report section.
- **Four input modes** — paste code, upload a file, fetch any public GitHub file by URL, or review an entire GitHub Pull Request (changed-lines only, multi-file).
- **Before/after code diffs** — every finding shows the broken snippet in red and the fixed version in green.
- **Apply Fix** — click a button to patch the broken code live in the browser, stacking multiple fixes, with copy-to-clipboard.
- **Generated test cases** — the Test Generator agent writes complete, runnable test files for untested code paths.
- **Review history** — every review is saved per-user with a slide-in history panel, scores, and severity badges.
- **PDF export** — download the full visual report as a polished multi-page PDF.
- **PR Review** — paste a GitHub PR URL and get a per-file breakdown of agent + Semgrep findings across the whole PR.
- **Rate limiting** — review endpoints are rate-limited per client to keep API costs predictable.
- **Docker Compose** — one-command setup for the whole stack.
- **Fully animated UI** — glassmorphism, spring physics, live score counters, and breathing agent cards built with Framer Motion.

---

## Tech stack

**Backend:** Python, FastAPI, OpenAI GPT-4o, Semgrep, PyJWT, bcrypt, httpx, slowapi, SQLite
**Frontend:** React, React Router, Vite, Framer Motion, Axios, jsPDF, html2canvas, Lucide icons

---

## Architecture

```
User Input (paste / upload / GitHub file / PR URL)
        │
        ▼
┌───────────────────────────────────────────┐
│  Step 1 — 5 agents + Semgrep run in        │
│  parallel (Security, Performance, Quality, │
│   Documentation, Tests, Semgrep)           │
└───────────────────────────────────────────┘
        │
        ▼
┌───────────────────────────────────────────┐
│  Step 2 — Debate round                     │
│  Each AI agent reads the other 4 and       │
│  agrees / disagrees / adds new findings    │
└───────────────────────────────────────────┘
        │
        ▼
┌───────────────────────────────────────────┐
│  Step 3 — Orchestrator                     │
│  Resolves conflicts, cross-checks Semgrep, │
│  ranks by severity, produces final score   │
└───────────────────────────────────────────┘
        │
        ▼
   Saved to per-user history (SQLite) → Rendered in UI
```

---

## Running it locally

### 1. Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and set at minimum:

```
OPENAI_API_KEY=your-openai-key-here
JWT_SECRET=a-long-random-string
```

Everything else has a working default. Without SMTP configured, verification/reset emails are printed to the backend console instead of sent — copy the link from there while developing. GitHub OAuth is optional; leave `GITHUB_CLIENT_ID`/`SECRET` blank to disable the "Continue with GitHub" button (see below to enable it).

Then start the server:

```bash
uvicorn main:app --reload
```

Runs on `http://localhost:8000`. Interactive API docs at `http://localhost:8000/docs`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # only needed if your backend isn't on localhost:8000
npm run dev
```

Runs on `http://localhost:5173` (or `5174` if 5173 is taken).

### 3. (Optional) Enable "Sign in with GitHub"

1. Go to [github.com/settings/developers](https://github.com/settings/developers) → **New OAuth App**.
2. Homepage URL: `http://localhost:5173`. Authorization callback URL: `http://localhost:8000/auth/github/callback`.
3. Copy the Client ID/Secret into `backend/.env` as `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`.
4. Restart the backend.

### 4. (Optional) Semgrep

Semgrep ships as a Python dependency (`pip install -r requirements.txt` already installs it) — no separate install needed. If the `semgrep` binary isn't on `PATH` for any reason, the app degrades gracefully: reviews still run, just without the static analysis section.

---

## Running it with Docker

```bash
cp backend/.env.example backend/.env   # fill in OPENAI_API_KEY and JWT_SECRET
docker compose up --build
```

Frontend at `http://localhost:5173`, backend at `http://localhost:8000`. Review history persists in a named Docker volume across restarts.

---

## API endpoints

All `/review*` and `/history*` endpoints require an `Authorization: Bearer <access_token>` header.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/signup` | Create an account (email + password) |
| POST | `/auth/login` | Log in with email + password |
| POST | `/auth/refresh` | Exchange a refresh token for a new access/refresh pair |
| POST | `/auth/logout` | Revoke a refresh token |
| GET | `/auth/verify-email?token=` | Verify an email address |
| POST | `/auth/resend-verification` | Resend the verification email |
| POST | `/auth/forgot-password` | Request a password reset email |
| POST | `/auth/reset-password` | Reset a password with a valid token |
| GET | `/auth/me` | Get the current user |
| GET | `/auth/github/login` | Redirect to GitHub OAuth |
| GET | `/auth/github/callback` | GitHub OAuth callback |
| POST | `/review` | Review pasted code |
| POST | `/review/upload` | Review an uploaded file |
| POST | `/review/github` | Review a public GitHub file by URL |
| POST | `/review/pr` | Review all changed files in a GitHub Pull Request |
| GET | `/history` | List past reviews with stats (current user only) |
| GET | `/history/{id}` | Get a specific past review |
| DELETE | `/history/{id}` | Delete a past review |

---

## Why this project

Most AI code review tools run a single LLM call with one big prompt. This project explores whether **specialised, narrowly-scoped agents that genuinely debate each other, cross-checked against deterministic static analysis,** produce better, more defensible findings than a single generalist pass — while keeping every agent's reasoning visible and auditable rather than hidden inside one opaque response.

---

## Future improvements

- RAG-based custom coding standards (upload your team's style guide, agents enforce it)
- GitHub Action for automatic CI review on every PR
- Posting findings back as real PR comments via the GitHub API
- PostgreSQL support for multi-instance deployments

---

## License

MIT

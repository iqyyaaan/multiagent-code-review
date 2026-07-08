from fastapi import FastAPI, HTTPException, UploadFile, File, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from openai import OpenAIError
from agents import run_all_agents, run_debate_round
from orchestrator import run_orchestrator
from semgrep_scan import run_semgrep
from models import FinalReport
from github_pr import parse_pr_url, fetch_pr_files, fetch_pr_metadata, extract_added_lines_from_patch
from auth.routes import router as auth_router
from auth.dependencies import get_current_user
import os
import asyncio
import httpx
import database
import config

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(title="Multi-Agent Code Reviewer", version="2.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)

# Initialise the database on startup
database.init_db()

ALLOWED_EXTENSIONS = {
    '.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.go',
    '.rs', '.cpp', '.c', '.cs', '.rb', '.php', '.swift',
    '.kt', '.scala', '.r', '.sql',
}

class ReviewRequest(BaseModel):
    code: str

class GithubRequest(BaseModel):
    url: str

class PRReviewRequest(BaseModel):
    url: str

@app.get("/")
def root():
    return {"status": "ok", "message": "Multi-Agent Code Reviewer API"}

async def process_review(code: str, user_id: int, source_type: str = "paste", source_name: str = None,
                          filename_hint: str = None) -> FinalReport:
    try:
        print("Step 1: Running 5 agents + Semgrep in parallel...")
        agent_reviews, semgrep_findings = await asyncio.gather(
            run_all_agents(code),
            run_semgrep(code, filename_hint or source_name),
        )

        print("Step 2: Running debate round...")
        debate_rounds = await run_debate_round(agent_reviews, code)

        print("Step 3: Orchestrator synthesising...")
        final_report = await run_orchestrator(agent_reviews, code, debate_rounds, semgrep_findings)
    except OpenAIError as e:
        raise HTTPException(status_code=502, detail=f"The AI provider request failed: {e}")

    print(f"Done. Score: {final_report.overall_score}, Findings: {final_report.total_findings} (+{len(semgrep_findings)} semgrep)")

    # Save to history
    try:
        database.save_review(user_id, source_type, source_name, code, final_report)
    except Exception as e:
        print(f"Warning: could not save review history: {e}")

    return final_report

@app.post("/review", response_model=FinalReport)
@limiter.limit(config.REVIEW_RATE_LIMIT)
async def review_code(request: Request, body: ReviewRequest, current_user: dict = Depends(get_current_user)):
    if not body.code or len(body.code.strip()) < 10:
        raise HTTPException(status_code=400, detail="Code is too short to review")
    if len(body.code) > 50000:
        raise HTTPException(status_code=400, detail="Code is too long — max 50,000 characters")
    return await process_review(body.code, current_user["id"], source_type="paste")

@app.post("/review/upload", response_model=FinalReport)
@limiter.limit(config.REVIEW_RATE_LIMIT)
async def review_file(request: Request, file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"File type '{ext}' not supported.")
    content = await file.read()
    try:
        code = content.decode('utf-8')
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File must be UTF-8 encoded")
    if len(code.strip()) < 10:
        raise HTTPException(status_code=400, detail="File is too short to review")
    if len(code) > 50000:
        raise HTTPException(status_code=400, detail="File is too large — max 50,000 characters")
    return await process_review(code, current_user["id"], source_type="upload", source_name=file.filename)

@app.post("/review/github", response_model=FinalReport)
@limiter.limit(config.REVIEW_RATE_LIMIT)
async def review_github(request: Request, body: GithubRequest, current_user: dict = Depends(get_current_user)):
    url = body.url.strip()

    if 'github.com' in url and '/blob/' in url:
        url = url.replace('github.com', 'raw.githubusercontent.com')
        url = url.replace('/blob/', '/')
    elif 'raw.githubusercontent.com' not in url:
        raise HTTPException(
            status_code=400,
            detail="Please provide a valid GitHub file URL. Example: https://github.com/user/repo/blob/main/file.py"
        )

    path = url.split('?')[0]
    ext = os.path.splitext(path)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type '{ext}' not supported. Supported: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(url)

        if response.status_code == 404:
            raise HTTPException(status_code=404, detail="File not found on GitHub. Make sure the URL is correct and the repo is public.")
        if response.status_code != 200:
            raise HTTPException(status_code=400, detail=f"GitHub returned status {response.status_code}")

        code = response.text

    except httpx.TimeoutException:
        raise HTTPException(status_code=408, detail="Request to GitHub timed out. Try again.")
    except httpx.RequestError as e:
        raise HTTPException(status_code=400, detail=f"Could not fetch file from GitHub: {str(e)}")

    if len(code.strip()) < 10:
        raise HTTPException(status_code=400, detail="File is too short to review")
    if len(code) > 50000:
        raise HTTPException(status_code=400, detail="File is too large — max 50,000 characters")

    source_name = body.url.split('/')[-1]
    return await process_review(code, current_user["id"], source_type="github", source_name=source_name)


# ── PR REVIEW ──────────────────────────────────────────────────────────────────

@app.post("/review/pr")
@limiter.limit(config.REVIEW_RATE_LIMIT)
async def review_pr(request: Request, body: PRReviewRequest, current_user: dict = Depends(get_current_user)):
    parsed = parse_pr_url(body.url)
    if not parsed:
        raise HTTPException(
            status_code=400,
            detail="Invalid GitHub PR URL. Expected format: https://github.com/owner/repo/pull/42"
        )

    owner, repo, pr_number = parsed["owner"], parsed["repo"], parsed["pr_number"]

    try:
        metadata = await fetch_pr_metadata(owner, repo, pr_number)
        files = await fetch_pr_files(owner, repo, pr_number)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not files:
        raise HTTPException(
            status_code=400,
            detail="No reviewable code files found in this PR. Files may be binary, deleted, or unsupported extensions."
        )

    if len(files) > 8:
        files = files[:8]  # cap to avoid huge API costs on massive PRs

    print(f"PR Review: {owner}/{repo}#{pr_number} — {len(files)} files to review")

    # Review each changed file independently, running the full agent pipeline on each
    file_reports = []
    for f in files:
        code_to_review = extract_added_lines_from_patch(f["patch"])

        if len(code_to_review.strip()) < 10:
            continue

        print(f"  Reviewing {f['filename']} ({f['additions']} additions, {f['deletions']} deletions)...")

        try:
            report = await process_review(
                code_to_review,
                current_user["id"],
                source_type="pr",
                source_name=f"{owner}/{repo}#{pr_number} — {f['filename']}",
                filename_hint=f["filename"],
            )
            file_reports.append({
                "filename": f["filename"],
                "status": f["status"],
                "additions": f["additions"],
                "deletions": f["deletions"],
                "report": report,
            })
        except Exception as e:
            print(f"  Error reviewing {f['filename']}: {e}")
            continue

    # Aggregate stats across all files
    total_findings = sum(fr["report"].total_findings for fr in file_reports)
    avg_score = (
        round(sum(fr["report"].overall_score for fr in file_reports) / len(file_reports))
        if file_reports else 0
    )
    total_critical = sum(len(fr["report"].critical) for fr in file_reports)
    total_high = sum(len(fr["report"].high) for fr in file_reports)

    return {
        "pr_title": metadata["title"],
        "pr_author": metadata["author"],
        "pr_url": body.url,
        "owner": owner,
        "repo": repo,
        "pr_number": pr_number,
        "base_branch": metadata.get("base_branch", "main"),
        "head_branch": metadata.get("head_branch", "unknown"),
        "files_reviewed": len(file_reports),
        "total_findings": total_findings,
        "average_score": avg_score,
        "total_critical": total_critical,
        "total_high": total_high,
        "file_reports": file_reports,
    }


# ── HISTORY ENDPOINTS ─────────────────────────────────────────────────────────

@app.get("/history")
def get_history(limit: int = 50, current_user: dict = Depends(get_current_user)):
    reviews = database.get_all_reviews(current_user["id"], limit=limit)
    stats = database.get_stats(current_user["id"])
    return {"reviews": reviews, "stats": stats}

@app.get("/history/{review_id}")
def get_review(review_id: int, current_user: dict = Depends(get_current_user)):
    report = database.get_review_by_id(current_user["id"], review_id)
    if not report:
        raise HTTPException(status_code=404, detail="Review not found")
    return report

@app.delete("/history/{review_id}")
def delete_review_endpoint(review_id: int, current_user: dict = Depends(get_current_user)):
    database.delete_review(current_user["id"], review_id)
    return {"status": "deleted"}

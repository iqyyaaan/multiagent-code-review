from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from agents import run_all_agents, run_debate_round
from orchestrator import run_orchestrator
from models import FinalReport
from github_pr import parse_pr_url, fetch_pr_files, fetch_pr_metadata, extract_added_lines_from_patch
import os
import httpx
import database

app = FastAPI(title="Multi-Agent Code Reviewer", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialise the history database on startup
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

async def process_review(code: str, source_type: str = "paste", source_name: str = None) -> FinalReport:
    print("Step 1: Running 5 agents in parallel...")
    agent_reviews = await run_all_agents(code)

    print("Step 2: Running debate round...")
    debate_rounds = await run_debate_round(agent_reviews, code)

    print("Step 3: Orchestrator synthesising...")
    final_report = await run_orchestrator(agent_reviews, code, debate_rounds)

    print(f"Done. Score: {final_report.overall_score}, Findings: {final_report.total_findings}")

    # Save to history
    try:
        database.save_review(source_type, source_name, code, final_report)
    except Exception as e:
        print(f"Warning: could not save review history: {e}")

    return final_report

@app.post("/review", response_model=FinalReport)
async def review_code(request: ReviewRequest):
    if not request.code or len(request.code.strip()) < 10:
        raise HTTPException(status_code=400, detail="Code is too short to review")
    if len(request.code) > 50000:
        raise HTTPException(status_code=400, detail="Code is too long — max 50,000 characters")
    return await process_review(request.code, source_type="paste")

@app.post("/review/upload", response_model=FinalReport)
async def review_file(file: UploadFile = File(...)):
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
    return await process_review(code, source_type="upload", source_name=file.filename)

@app.post("/review/github", response_model=FinalReport)
async def review_github(request: GithubRequest):
    url = request.url.strip()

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

    source_name = request.url.split('/')[-1]
    return await process_review(code, source_type="github", source_name=source_name)


# ── PR REVIEW ──────────────────────────────────────────────────────────────────

@app.post("/review/pr")
async def review_pr(request: PRReviewRequest):
    parsed = parse_pr_url(request.url)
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
                source_type="pr",
                source_name=f"{owner}/{repo}#{pr_number} — {f['filename']}"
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
        "pr_url": request.url,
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
def get_history(limit: int = 50):
    reviews = database.get_all_reviews(limit=limit)
    stats = database.get_stats()
    return {"reviews": reviews, "stats": stats}

@app.get("/history/{review_id}")
def get_review(review_id: int):
    report = database.get_review_by_id(review_id)
    if not report:
        raise HTTPException(status_code=404, detail="Review not found")
    return report

@app.delete("/history/{review_id}")
def delete_review_endpoint(review_id: int):
    database.delete_review(review_id)
    return {"status": "deleted"}
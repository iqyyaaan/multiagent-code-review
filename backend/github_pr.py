import httpx
import re
from typing import Optional


def parse_pr_url(url: str) -> Optional[dict]:
    """
    Parses a GitHub PR URL like:
    https://github.com/owner/repo/pull/42
    Returns {"owner": "owner", "repo": "repo", "pr_number": 42}
    """
    pattern = r"github\.com/([^/]+)/([^/]+)/pull/(\d+)"
    match = re.search(pattern, url)
    if not match:
        return None
    return {
        "owner": match.group(1),
        "repo": match.group(2),
        "pr_number": int(match.group(3)),
    }


async def fetch_pr_files(owner: str, repo: str, pr_number: int) -> list[dict]:
    """
    Fetches the list of changed files in a PR using the GitHub API.
    Returns a list of dicts with filename, status, additions, deletions, patch (diff).
    No authentication needed for public repos (subject to GitHub's lower rate limit).
    """
    url = f"https://api.github.com/repos/{owner}/{repo}/pulls/{pr_number}/files"

    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(url, headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "multi-agent-code-reviewer",
        })

    if response.status_code == 404:
        raise ValueError("Pull request not found. Check that the URL is correct and the repo is public.")
    if response.status_code == 403:
        raise ValueError("GitHub rate limit exceeded for unauthenticated requests. Try again in a few minutes.")
    if response.status_code != 200:
        raise ValueError(f"GitHub API returned status {response.status_code}")

    files = response.json()

    # Filter to only code files we can review, skip binary/lockfiles/etc
    ALLOWED_EXTENSIONS = {
        '.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.go',
        '.rs', '.cpp', '.c', '.cs', '.rb', '.php', '.swift',
        '.kt', '.scala', '.r', '.sql',
    }

    result = []
    for f in files:
        filename = f.get("filename", "")
        ext = "." + filename.split(".")[-1] if "." in filename else ""
        if ext.lower() not in ALLOWED_EXTENSIONS:
            continue
        if f.get("status") == "removed":
            continue  # skip deleted files, nothing to review
        if not f.get("patch"):
            continue  # binary files have no patch

        result.append({
            "filename": filename,
            "status": f.get("status"),       # added, modified, renamed
            "additions": f.get("additions", 0),
            "deletions": f.get("deletions", 0),
            "patch": f.get("patch", ""),      # the actual diff text
        })

    return result


async def fetch_pr_metadata(owner: str, repo: str, pr_number: int) -> dict:
    """Fetches PR title, author, description for display purposes."""
    url = f"https://api.github.com/repos/{owner}/{repo}/pulls/{pr_number}"

    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(url, headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "multi-agent-code-reviewer",
        })

    if response.status_code != 200:
        return {"title": f"PR #{pr_number}", "author": "unknown", "description": ""}

    data = response.json()
    return {
        "title": data.get("title", f"PR #{pr_number}"),
        "author": data.get("user", {}).get("login", "unknown"),
        "description": data.get("body") or "",
        "base_branch": data.get("base", {}).get("ref", "main"),
        "head_branch": data.get("head", {}).get("ref", "unknown"),
    }


def extract_added_lines_from_patch(patch: str) -> str:
    """
    Extracts only the added/changed lines from a unified diff patch,
    with minimal context, formatted for agent review.
    Lines starting with + are additions; we strip the + but keep line content.
    """
    lines = patch.split("\n")
    result_lines = []
    for line in lines:
        if line.startswith("@@"):
            result_lines.append(f"\n--- {line} ---")
        elif line.startswith("+") and not line.startswith("+++"):
            result_lines.append(line[1:])  # strip the leading +
        elif line.startswith("-") and not line.startswith("---"):
            continue  # skip removed lines, agents review the new code
        else:
            result_lines.append(line)
    return "\n".join(result_lines)
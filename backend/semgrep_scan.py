import asyncio
import json
import tempfile
import os
from models import Finding, Severity
import config

# Maps our detected/uploaded language to a file extension Semgrep can lint by.
LANGUAGE_EXT = {
    "python": ".py", "javascript": ".js", "typescript": ".ts", "jsx": ".jsx", "tsx": ".tsx",
    "java": ".java", "go": ".go", "rust": ".rs", "c++": ".cpp", "cpp": ".cpp", "c": ".c",
    "c#": ".cs", "csharp": ".cs", "ruby": ".rb", "php": ".php", "swift": ".swift",
    "kotlin": ".kt", "scala": ".scala",
}

SEVERITY_MAP = {
    "ERROR": Severity.HIGH,
    "WARNING": Severity.MEDIUM,
    "INFO": Severity.LOW,
}


def _pick_extension(filename_hint: str | None) -> str:
    if filename_hint:
        ext = os.path.splitext(filename_hint)[1].lower()
        if ext:
            return ext
    return ".py"


async def run_semgrep(code: str, filename_hint: str | None = None) -> list[Finding]:
    """
    Runs Semgrep's community ruleset against the submitted code.
    Never raises — returns an empty list if Semgrep is unavailable, times out, or errors.
    """
    ext = _pick_extension(filename_hint)
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", suffix=ext, delete=False, encoding="utf-8") as tmp:
            tmp.write(code)
            tmp_path = tmp.name

        proc = await asyncio.create_subprocess_exec(
            "semgrep", "--config", "auto", "--json", "--quiet", "--timeout", str(config.SEMGREP_TIMEOUT), tmp_path,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=config.SEMGREP_TIMEOUT + 15)
        except asyncio.TimeoutError:
            proc.kill()
            print("Semgrep scan timed out — skipping static analysis for this review")
            return []

        if not stdout:
            if stderr:
                print(f"Semgrep produced no output. stderr: {stderr.decode(errors='ignore')[:500]}")
            return []

        data = json.loads(stdout)
        return _parse_results(data.get("results", []), tmp_path)

    except FileNotFoundError:
        print("Semgrep is not installed — skipping static analysis. Install with `pip install semgrep`.")
        return []
    except Exception as e:
        print(f"Semgrep scan failed, continuing without static analysis: {e}")
        return []
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


def _parse_results(results: list[dict], tmp_path: str) -> list[Finding]:
    findings = []
    for r in results:
        try:
            extra = r.get("extra", {})
            severity = SEVERITY_MAP.get(extra.get("severity", "WARNING"), Severity.MEDIUM)
            check_id = r.get("check_id", "unknown-rule").split(".")[-1]
            start_line = r.get("start", {}).get("line")
            end_line = r.get("end", {}).get("line")
            line_ref = f"line {start_line}" if start_line else None
            snippet = extra.get("lines", "").strip()

            findings.append(Finding(
                severity=severity,
                title=check_id.replace("-", " ").replace("_", " ").title(),
                description=extra.get("message", "Semgrep flagged this pattern."),
                line_reference=line_ref,
                suggestion=f"Semgrep rule `{r.get('check_id', 'unknown-rule')}` — review this pattern and apply the recommended fix.",
                agent="Semgrep",
                code_before=snippet or None,
                code_after=None,
            ))
        except Exception as e:
            print(f"Skipping malformed semgrep result: {e}")
            continue
    return findings

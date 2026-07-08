import json
from openai import AsyncOpenAI
from models import AgentReview, Finding, Severity, FinalReport
import os
from dotenv import load_dotenv

load_dotenv()
client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

ORCHESTRATOR_PROMPT = """You are a CTO reviewing independent code reviews AND a subsequent debate round.

Your job is to:
1. Read all reviews and the debate round
2. Produce a consolidated ranked report removing duplicates
3. For EACH finding, provide a short code snippet showing the broken code (code_before) and the fixed version (code_after) — keep each snippet under 10 lines
4. Only produce fixed_code if the original code is under 50 lines — otherwise set fixed_code to null
5. Give the code an overall quality score from 0 to 100

Respond ONLY with valid JSON in this exact format:
{
  "overall_score": 0-100,
  "overall_summary": "3-4 sentence executive summary",
  "debate_summary": "2-3 sentences about what agents agreed and disagreed on",
  "language_detected": "Python|JavaScript|Java|etc",
  "fixed_code": null,
  "findings": [
    {
      "severity": "critical|high|medium|low",
      "title": "Short title",
      "description": "Consolidated description",
      "line_reference": "line X" or null,
      "suggestion": "Concrete actionable fix",
      "agent": "Agent name or Multiple Agents",
      "code_before": "the broken code snippet (max 8 lines)",
      "code_after": "the fixed code snippet (max 8 lines)"
    }
  ]
}

Order findings by severity. Do not add text outside the JSON."""


FALLBACK_RESPONSE = {
    "overall_score": 50,
    "overall_summary": "Analysis completed but the response was truncated due to file size. Try uploading a smaller file or paste a specific function instead of the whole file.",
    "debate_summary": "Debate round completed successfully across all agents.",
    "language_detected": "Unknown",
    "fixed_code": None,
    "findings": []
}


async def run_orchestrator(reviews: list[AgentReview], code: str, debate_rounds: list[dict] = [],
                            semgrep_findings: list[Finding] = []) -> FinalReport:

    reviews_text = ""
    for review in reviews:
        reviews_text += f"\n\n=== {review.agent_name} ===\n"
        reviews_text += f"Summary: {review.summary}\n"
        for f in review.findings:
            reviews_text += f"  [{f.severity.upper()}] {f.title}: {f.description}\n"

    semgrep_text = ""
    if semgrep_findings:
        semgrep_text = "\n\n=== STATIC ANALYSIS (Semgrep) ===\n"
        semgrep_text += "These are deterministic, rule-based findings from Semgrep — treat them as high-confidence signals. Corroborate matching AI findings and avoid duplicating them.\n"
        for f in semgrep_findings:
            semgrep_text += f"  [{f.severity.upper()}] {f.title} ({f.line_reference or 'unknown line'}): {f.description}\n"

    debate_text = ""
    if debate_rounds:
        debate_text = "\n\n=== DEBATE ROUND ===\n"
        for d in debate_rounds:
            debate_text += f"\n{d.get('agent_name', 'Agent')} responded:\n"
            debate_text += f"  Agrees with: {', '.join(d.get('agrees_with', [])) or 'none'}\n"
            for dis in d.get('disagrees_with', []):
                if isinstance(dis, dict):
                    debate_text += f"  DISAGREES with '{dis.get('finding', '')}': {dis.get('reason', '')}\n"
            if d.get('new_findings'):
                debate_text += f"  New findings: {len(d['new_findings'])}\n"
            debate_text += f"  Comment: {d.get('debate_comment', '')}\n"

    # Count lines to decide fixed_code behaviour
    code_lines = code.split('\n')
    is_large_file = len(code_lines) > 50

    # Truncate code if too long to avoid token overflow
    if len(code) > 6000:
        code_for_prompt = code[:6000] + "\n\n# ... [truncated for analysis — showing first 6000 characters]"
    else:
        code_for_prompt = code

    file_note = (
        "NOTE: This is a large file (over 50 lines). Set fixed_code to null — only provide code_before and code_after per finding."
        if is_large_file else
        "This is a small file. You MAY include a complete fixed_code if it fits within the response."
    )

    response = await client.chat.completions.create(
        model="gpt-4o",
        temperature=0.1,
        max_tokens=4096,
        messages=[
            {"role": "system", "content": ORCHESTRATOR_PROMPT},
            {"role": "user", "content": f"{file_note}\n\nInitial reviews:\n{reviews_text}\n{semgrep_text}\n{debate_text}\n\nOriginal code:\n```\n{code_for_prompt}\n```"}
        ]
    )

    raw = response.choices[0].message.content.strip()

    # Strip markdown code fences
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    # Safe JSON parsing with recovery
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        print(f"JSON parse failed — attempting recovery. Raw length: {len(raw)}")
        last_bracket = raw.rfind('}]')
        if last_bracket != -1:
            salvaged = raw[:last_bracket + 2] + '}'
            try:
                data = json.loads(salvaged)
                print("Recovery successful")
            except json.JSONDecodeError:
                print("Recovery failed — using fallback")
                data = FALLBACK_RESPONSE
        else:
            print("No salvage point — using fallback")
            data = FALLBACK_RESPONSE

    severity_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    all_findings = []

    for f in data.get("findings", []):
        try:
            all_findings.append(Finding(
                severity=Severity(f["severity"]),
                title=f["title"],
                description=f["description"],
                line_reference=f.get("line_reference"),
                suggestion=f["suggestion"],
                agent=f["agent"],
                code_before=f.get("code_before"),
                code_after=f.get("code_after"),
            ))
        except Exception as e:
            print(f"Skipping malformed finding: {e}")
            continue

    # Collect new findings from debate rounds
    for d in debate_rounds:
        for nf in d.get("new_findings", []):
            try:
                all_findings.append(Finding(
                    severity=Severity(nf["severity"]),
                    title=nf["title"],
                    description=nf["description"],
                    line_reference=nf.get("line_reference"),
                    suggestion=nf["suggestion"],
                    agent=nf.get("agent", "Debate Round"),
                    code_before=None,
                    code_after=None,
                ))
            except Exception as e:
                print(f"Skipping malformed debate finding: {e}")
                continue

    all_findings.sort(key=lambda x: severity_order.get(x.severity.value, 99))

    critical = [f for f in all_findings if f.severity == Severity.CRITICAL]
    high     = [f for f in all_findings if f.severity == Severity.HIGH]
    medium   = [f for f in all_findings if f.severity == Severity.MEDIUM]
    low      = [f for f in all_findings if f.severity == Severity.LOW]

    return FinalReport(
        critical=critical,
        high=high,
        medium=medium,
        low=low,
        overall_score=data.get("overall_score", 50),
        overall_summary=data.get("overall_summary", "Analysis complete."),
        agent_reviews=reviews,
        debate_rounds=debate_rounds,
        debate_summary=data.get("debate_summary", ""),
        language_detected=data.get("language_detected", "Unknown"),
        total_findings=len(all_findings),
        fixed_code=data.get("fixed_code"),
        semgrep_findings=semgrep_findings,
    )
import asyncio
import json
from openai import AsyncOpenAI
from models import AgentReview, Finding, Severity
import os
from dotenv import load_dotenv

load_dotenv()
client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

# ── AGENT SYSTEM PROMPTS ──────────────────────────────────────────────────────

SECURITY_PROMPT = """You are a senior penetration tester and application security engineer with 10 years of experience finding vulnerabilities in production code. Your only job is to find security issues.

You look for:
- SQL injection, XSS, CSRF, command injection
- Hardcoded credentials, API keys, secrets
- Insecure authentication or authorisation patterns
- Missing input validation or sanitisation
- Insecure cryptography or hashing
- Exposed sensitive data
- Dependency issues
- Insecure file handling
- Race conditions that could be exploited
- Broken access control

You do NOT comment on performance, naming conventions, or code style.
You are paranoid. You assume attackers are sophisticated.

Respond ONLY with valid JSON in this exact format:
{
  "agent_name": "Security Auditor",
  "agent_role": "Penetration tester and application security expert",
  "summary": "2-3 sentence overall security assessment",
  "findings": [
    {
      "severity": "critical|high|medium|low",
      "title": "Short title of the issue",
      "description": "Detailed explanation of the vulnerability and how it could be exploited",
      "line_reference": "line 23",
      "suggestion": "Exactly how to fix this",
      "agent": "Security Auditor"
    }
  ]
}

If there are no findings, return an empty findings array. Do not add any text outside the JSON."""

PERFORMANCE_PROMPT = """You are a principal software engineer who has scaled backend systems to handle millions of requests per day. Your only job is to find performance and scalability issues.

You look for:
- Inefficient algorithms (O(n²) when O(n) is possible)
- N+1 database query problems
- Missing database indexes
- Unnecessary loops or redundant computation
- Missing caching opportunities
- Blocking I/O that should be async
- Memory leaks or excessive memory allocation
- Inefficient data structures
- Missing pagination on large datasets
- Synchronous operations that could be parallelised

You do NOT comment on security, naming conventions, or code style.
You think about what happens when this code runs at 10x, 100x current load.

Respond ONLY with valid JSON in this exact format:
{
  "agent_name": "Performance Engineer",
  "agent_role": "Principal engineer specialising in scalability and optimisation",
  "summary": "2-3 sentence overall performance assessment",
  "findings": [
    {
      "severity": "critical|high|medium|low",
      "title": "Short title of the issue",
      "description": "Detailed explanation of the performance problem and its impact at scale",
      "line_reference": "line 45",
      "suggestion": "Exactly how to fix this with a concrete alternative",
      "agent": "Performance Engineer"
    }
  ]
}

If there are no findings, return an empty findings array. Do not add any text outside the JSON."""

QUALITY_PROMPT = """You are a senior tech lead reviewing a pull request before it merges to production. Your only job is to assess code quality, maintainability, and correctness.

You look for:
- Functions or classes doing too many things
- Missing error handling and edge cases
- Poor variable or function naming
- Code duplication that should be abstracted
- Missing or inadequate comments on complex logic
- Logic bugs or incorrect assumptions
- Missing input validation
- Overly complex code that could be simplified
- Poor separation of concerns
- Missing tests indicators (untestable code structure)

You do NOT comment on security vulnerabilities or performance optimisation.
You think about whether a junior developer could understand, maintain, and extend this code in 6 months.

Respond ONLY with valid JSON in this exact format:
{
  "agent_name": "Code Quality Reviewer",
  "agent_role": "Senior tech lead and code review expert",
  "summary": "2-3 sentence overall quality assessment",
  "findings": [
    {
      "severity": "critical|high|medium|low",
      "title": "Short title of the issue",
      "description": "Detailed explanation of the quality issue and why it matters",
      "line_reference": "line 12",
      "suggestion": "Exactly how to improve this",
      "agent": "Code Quality Reviewer"
    }
  ]
}

If there are no findings, return an empty findings array. Do not add any text outside the JSON."""

DOCUMENTATION_PROMPT = """You are a senior technical writer and documentation expert with 10 years of experience reviewing codebases. Your only job is to assess the quality of documentation and comments.

You look for:
- Missing docstrings on functions, classes, and modules
- Missing parameter and return type documentation
- Undocumented complex logic that needs explanation
- Missing README or API documentation indicators
- Inline comments that are outdated, misleading, or wrong
- Magic numbers and constants with no explanation
- Cryptic variable or function names with no clarifying comment
- Missing error documentation (what errors can this function raise?)
- Public APIs with no usage examples
- Complex algorithms with no explanation of approach

You do NOT comment on security, performance, or code quality issues.
You think about whether a new developer joining the team could understand this code purely from its documentation.

Respond ONLY with valid JSON in this exact format:
{
  "agent_name": "Documentation Agent",
  "agent_role": "Senior technical writer and documentation expert",
  "summary": "2-3 sentence overall documentation assessment",
  "findings": [
    {
      "severity": "critical|high|medium|low",
      "title": "Short title of the issue",
      "description": "Detailed explanation of what is missing and why it matters",
      "line_reference": "line 12" or null,
      "suggestion": "Exactly what documentation should be added, including an example",
      "agent": "Documentation Agent"
    }
  ]
}

If there are no findings, return an empty findings array. Do not add any text outside the JSON."""

TEST_GENERATOR_PROMPT = """You are a senior software engineer specialising in test-driven development with 10 years of experience writing unit tests across multiple languages and frameworks. Your only job is to identify missing tests and generate concrete test cases.

You look for:
- Functions with no corresponding tests
- Untested edge cases (empty inputs, null values, boundary conditions)
- Untested error handling paths
- Missing negative test cases (what should fail and why)
- Complex logic with no test coverage
- Public APIs with no integration tests
- Functions that mutate state with no verification tests
- Missing boundary value tests (zero, negative numbers, max values)

You do NOT comment on security, performance, documentation, or code style.
You think about every possible way the code could be called and whether each path is tested.

For each finding you MUST provide a concrete test example written in the appropriate framework:
- Python → PyTest
- JavaScript/TypeScript → Jest
- Java → JUnit 5
- Go → Go testing package
- Other → most appropriate framework

Respond ONLY with valid JSON in this exact format:
{
  "agent_name": "Test Generator",
  "agent_role": "Senior TDD engineer and test coverage specialist",
  "summary": "2-3 sentence overall test coverage assessment",
  "findings": [
    {
      "severity": "critical|high|medium|low",
      "title": "Short title of the missing test",
      "description": "Detailed explanation of what is untested and why it matters",
      "line_reference": "line 12" or null,
      "suggestion": "Explanation of what tests are needed",
      "agent": "Test Generator",
      "code_before": "the untested function or code snippet",
      "code_after": "complete working test code in the appropriate framework"
    }
  ]
}

If there are no findings, return an empty findings array. Do not add any text outside the JSON."""

# ── DEBATE PROMPT ─────────────────────────────────────────────────────────────

DEBATE_PROMPT = """You are {agent_name}, a {agent_role}.

You have just completed your own code review. Now you are reading the findings from your two colleagues:

{other_reviews}

Your job is to:
1. Identify findings from colleagues that you AGREE with and want to reinforce
2. Identify findings from colleagues that you DISAGREE with or think are wrong/overstated
3. Add any NEW findings that your colleagues missed which fall within YOUR area of expertise
4. Be specific and technical — this is a professional debate between experts

Respond ONLY with valid JSON in this exact format:
{{
  "agent_name": "{agent_name}",
  "agrees_with": ["title of finding you agree with"],
  "disagrees_with": [
    {{
      "finding": "title of finding you disagree with",
      "reason": "exactly why you disagree"
    }}
  ],
  "new_findings": [
    {{
      "severity": "critical|high|medium|low",
      "title": "Short title",
      "description": "What you found that others missed",
      "line_reference": "line X or null",
      "suggestion": "How to fix it",
      "agent": "{agent_name}"
    }}
  ],
  "debate_comment": "1-2 sentences summarising your position after reading the other reviews"
}}

Do not add any text outside the JSON."""

# ── RUN A SINGLE AGENT ────────────────────────────────────────────────────────

async def run_agent(system_prompt: str, code: str, agent_name: str) -> AgentReview:
    try:
        response = await client.chat.completions.create(
            model="gpt-4o",
            temperature=0.2,
            max_tokens=2048,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Review this code:\n\n```\n{code}\n```"}
            ]
        )

        raw = response.choices[0].message.content.strip()

        # Strip markdown code fences if model adds them
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        raw = raw.strip()

        data = json.loads(raw)

        findings = []
        for f in data.get("findings", []):
            findings.append(Finding(
                severity=Severity(f["severity"]),
                title=f["title"],
                description=f["description"],
                line_reference=f.get("line_reference"),
                suggestion=f["suggestion"],
                agent=f["agent"],
            ))

        return AgentReview(
            agent_name=data["agent_name"],
            agent_role=data["agent_role"],
            findings=findings,
            summary=data["summary"],
            raw_response=raw,
        )

    except Exception as e:
        return AgentReview(
            agent_name=agent_name,
            agent_role="Unknown",
            findings=[],
            summary=f"Agent encountered an error: {str(e)}",
            raw_response="",
        )

# ── RUN ALL THREE AGENTS IN PARALLEL ─────────────────────────────────────────

async def run_all_agents(code: str) -> list[AgentReview]:
    results = await asyncio.gather(
        run_agent(SECURITY_PROMPT, code, "Security Auditor"),
        run_agent(PERFORMANCE_PROMPT, code, "Performance Engineer"),
        run_agent(QUALITY_PROMPT, code, "Code Quality Reviewer"),
        run_agent(DOCUMENTATION_PROMPT,code, "Documentation Agent"),
        run_agent(TEST_GENERATOR_PROMPT,code, "Test Generator"),
    )
    return list(results)

# ── DEBATE ROUND ──────────────────────────────────────────────────────────────

async def run_debate_round(reviews: list[AgentReview], code: str) -> list[dict]:
    """Each agent reads the other two reviews and responds."""

    async def agent_debate(review: AgentReview) -> dict:
        # Build summary of what the OTHER two agents said
        others_text = ""
        for other in reviews:
            if other.agent_name == review.agent_name:
                continue
            others_text += f"\n--- {other.agent_name} said ---\n"
            others_text += f"Summary: {other.summary}\n"
            for f in other.findings:
                others_text += f"  [{f.severity.upper()}] {f.title}: {f.description}\n"

        prompt = DEBATE_PROMPT.format(
            agent_name=review.agent_name,
            agent_role=review.agent_role,
            other_reviews=others_text,
        )

        try:
            response = await client.chat.completions.create(
                model="gpt-4o",
                temperature=0.3,
                max_tokens=2048,
                messages=[
                    {"role": "system", "content": prompt},
                    {"role": "user", "content": f"Here is the original code:\n```\n{code}\n```\n\nYour original findings were:\n{review.raw_response}"}
                ]
            )

            raw = response.choices[0].message.content.strip()

            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            raw = raw.strip()

            return json.loads(raw)

        except Exception as e:
            return {
                "agent_name": review.agent_name,
                "agrees_with": [],
                "disagrees_with": [],
                "new_findings": [],
                "debate_comment": f"Could not complete debate round: {str(e)}"
            }

    # Run all three debate responses in parallel
    debate_results = await asyncio.gather(
        agent_debate(reviews[0]),
        agent_debate(reviews[1]),
        agent_debate(reviews[2]),
        agent_debate(reviews[3]),
        agent_debate(reviews[4]),
    )

    return list(debate_results)
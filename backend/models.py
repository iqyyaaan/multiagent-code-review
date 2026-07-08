from pydantic import BaseModel
from typing import List, Optional, Any
from enum import Enum

class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class Finding(BaseModel):
    severity: Severity
    title: str
    description: str
    line_reference: Optional[str] = None
    suggestion: str
    agent: str
    code_before: Optional[str] = None   # ADD — broken code snippet
    code_after: Optional[str] = None    # ADD — fixed code snippet

class AgentReview(BaseModel):
    agent_name: str
    agent_role: str
    findings: List[Finding]
    summary: str
    raw_response: str

class FinalReport(BaseModel):
    critical: List[Finding]
    high: List[Finding]
    medium: List[Finding]
    low: List[Finding]
    overall_score: int
    overall_summary: str
    agent_reviews: List[AgentReview]
    debate_rounds: List[Any] = []
    debate_summary: str
    language_detected: str
    total_findings: int
    fixed_code: Optional[str] = None    # ADD — full fixed version of the code
    semgrep_findings: List[Finding] = []
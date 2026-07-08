import { Download } from 'lucide-react'
import { Card, CardBody } from '../ui/Card'
import Button from '../ui/Button'
import FindingsList from './FindingsList'
import SemgrepPanel from './SemgrepPanel'
import TestCasesPanel from './TestCasesPanel'
import DebatePanel from './DebatePanel'
import AgentReviewsPanel from './AgentReviewsPanel'
import { LivePatchedCode, FullFixedCode } from './FixedCodePanel'
import { SEVERITY_CONFIG, scoreColor, scoreBarColor } from './reviewConfig'

export default function ReportView({ report, flow }) {
  const { appliedFixes, fixedCode, setFixedCode, copied, copyFixed, resetFixes, applyFix, exportPDF, exporting } = flow

  return (
    <div id="report-panel" className="space-y-5">
      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={exportPDF} loading={exporting}>
          <Download size={14} /> Export as PDF
        </Button>
      </div>

      <LivePatchedCode
        appliedFixes={appliedFixes}
        fixedCode={fixedCode}
        setFixedCode={setFixedCode}
        copied={copied}
        onCopy={copyFixed}
        onReset={resetFixes}
      />

      <Card>
        <CardBody>
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="text-xs font-semibold text-ink-400 tracking-wide mb-1.5">OVERALL SCORE</div>
              <div className={`text-5xl font-extrabold tabular-nums ${scoreColor(report.overall_score)}`}>
                {report.overall_score}<span className="text-lg text-ink-300 font-normal">/100</span>
              </div>
            </div>
            <div className="text-right">
              <div className="inline-block bg-ink-100 rounded-full px-3 py-1 text-sm font-semibold text-ink-700 mb-2">
                {report.language_detected}
              </div>
              <div className="text-xs text-ink-400">{report.total_findings} findings</div>
            </div>
          </div>
          <div className="h-1.5 bg-ink-100 rounded-full overflow-hidden mb-4">
            <div className={`h-full rounded-full ${scoreBarColor(report.overall_score)}`} style={{ width: `${report.overall_score}%` }} />
          </div>
          <p className="text-sm text-ink-500 leading-relaxed">{report.overall_summary}</p>
        </CardBody>
      </Card>

      <div className="grid grid-cols-4 gap-3">
        {['critical', 'high', 'medium', 'low'].map(s => {
          const cfg = SEVERITY_CONFIG[s]
          return (
            <div key={s} className={`rounded-xl border ${cfg.border} ${cfg.bg} px-3 py-3 text-center`}>
              <div className={`text-2xl font-bold ${cfg.text}`}>{report[s]?.length || 0}</div>
              <div className="text-[10px] font-semibold text-ink-400 tracking-wide mt-1">{cfg.label.toUpperCase()}</div>
            </div>
          )
        })}
      </div>

      <FindingsList report={report} appliedFixes={appliedFixes} onApplyFix={applyFix} />

      <SemgrepPanel findings={report.semgrep_findings} />

      <TestCasesPanel report={report} />

      <DebatePanel debateRounds={report.debate_rounds} debateSummary={report.debate_summary} />

      <AgentReviewsPanel agentReviews={report.agent_reviews} />

      <FullFixedCode fixedCode={report.fixed_code} copied={copied} onCopy={copyFixed} />
    </div>
  )
}

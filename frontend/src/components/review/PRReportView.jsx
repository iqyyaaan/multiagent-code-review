import { useState } from 'react'
import { ChevronDown, GitPullRequest, Download, Terminal } from 'lucide-react'
import clsx from 'clsx'
import { Card, CardBody } from '../ui/Card'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import CodeDiff from './CodeDiff'
import { SEVERITY_CONFIG, agentConfig, scoreColor, scoreBarColor } from './reviewConfig'

function FileRow({ fr, fileKey }) {
  const [open, setOpen] = useState(false)
  const [expandedFinding, setExpandedFinding] = useState(null)

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-ink-50/60 transition-colors cursor-pointer"
      >
        <div className={clsx('w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-sm font-bold',
          'bg-ink-50 border border-ink-200', scoreColor(fr.report.overall_score))}>
          {fr.report.overall_score}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-ink-900 font-mono truncate">{fr.filename}</div>
          <div className="text-xs text-ink-400 mt-0.5">
            <span className="text-low">+{fr.additions}</span> <span className="text-critical">-{fr.deletions}</span> · {fr.report.total_findings} findings
          </div>
        </div>
        <ChevronDown size={16} className={clsx('text-ink-400 transition-transform flex-shrink-0', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-ink-100 pt-3 space-y-3">
          <p className="text-sm text-ink-500 leading-relaxed">{fr.report.overall_summary}</p>

          {fr.report.semgrep_findings?.length > 0 && (
            <div className="bg-medium-bg border border-medium-border rounded-lg p-3">
              <div className="text-[10px] font-semibold text-medium tracking-wide mb-1.5 flex items-center gap-1.5">
                <Terminal size={11} /> SEMGREP ({fr.report.semgrep_findings.length})
              </div>
              {fr.report.semgrep_findings.map((f, si) => (
                <div key={si} className="text-xs text-yellow-800">• {f.title} {f.line_reference ? `(${f.line_reference})` : ''}</div>
              ))}
            </div>
          )}

          {['critical', 'high', 'medium', 'low'].map(severity => {
            const findings = fr.report[severity] || []
            if (!findings.length) return null
            const cfg = SEVERITY_CONFIG[severity]
            return (
              <div key={severity}>
                <div className="text-[10px] font-semibold tracking-wide mb-1.5" style={{ color: 'inherit' }}>
                  <span className={cfg.text}>{cfg.label.toUpperCase()} ({findings.length})</span>
                </div>
                <div className="space-y-1.5">
                  {findings.map((f, fi) => {
                    const findingKey = `${fileKey}-${severity}-${fi}`
                    const agent = agentConfig(f.agent)
                    const AgentIcon = agent.icon
                    const isOpen = expandedFinding === findingKey
                    return (
                      <div key={findingKey} className={clsx('rounded-lg border overflow-hidden', cfg.border)}>
                        <button
                          type="button"
                          onClick={() => setExpandedFinding(isOpen ? null : findingKey)}
                          className="w-full px-3 py-2 flex items-center gap-2 text-left hover:bg-ink-50/60 cursor-pointer"
                        >
                          <span className="flex-1 text-xs font-medium text-ink-800">{f.title}</span>
                          <span className={clsx('inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full', agent.text, agent.bg)}>
                            <AgentIcon size={10} /> {f.agent}
                          </span>
                          <ChevronDown size={11} className={clsx('text-ink-400 transition-transform', isOpen && 'rotate-180')} />
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-3">
                            <p className="text-xs text-ink-500 leading-relaxed mb-1.5">{f.description}</p>
                            <CodeDiff before={f.code_before} after={f.code_after} />
                            <div className="bg-low-bg border-l-2 border-low rounded-r-md px-2.5 py-1.5 mt-2">
                              <div className="text-[9px] font-semibold text-low tracking-wide mb-0.5">✓ FIX</div>
                              <p className="text-xs text-green-800 leading-relaxed">{f.suggestion}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

export default function PRReportView({ prReport, exportPDF, exporting }) {
  return (
    <div id="report-panel" className="space-y-5">
      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={exportPDF} loading={exporting}>
          <Download size={14} /> Export as PDF
        </Button>
      </div>

      <Card>
        <CardBody>
          <div className="flex items-center gap-2 mb-2">
            <GitPullRequest size={15} className="text-brand-600" />
            <span className="text-xs font-semibold text-brand-600 tracking-wide">
              {prReport.owner}/{prReport.repo} #{prReport.pr_number}
            </span>
          </div>
          <h2 className="text-lg font-bold text-ink-900 mb-1.5">{prReport.pr_title}</h2>
          <div className="text-sm text-ink-400 mb-4">
            by <strong className="text-ink-600">{prReport.pr_author}</strong>
            {' '}· <span className="font-mono">{prReport.head_branch}</span> → <span className="font-mono">{prReport.base_branch}</span>
          </div>

          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="text-xs font-semibold text-ink-400 tracking-wide mb-1.5">AVERAGE SCORE</div>
              <div className={`text-5xl font-extrabold tabular-nums ${scoreColor(prReport.average_score)}`}>
                {prReport.average_score}<span className="text-lg text-ink-300 font-normal">/100</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold text-ink-900 mb-1">{prReport.files_reviewed} files reviewed</div>
              <div className="text-xs text-ink-400">{prReport.total_findings} total findings</div>
            </div>
          </div>

          <div className="h-1.5 bg-ink-100 rounded-full overflow-hidden mb-4">
            <div className={`h-full rounded-full ${scoreBarColor(prReport.average_score)}`} style={{ width: `${prReport.average_score}%` }} />
          </div>

          <div className="flex gap-2">
            <Badge severity="critical">{prReport.total_critical} critical</Badge>
            <Badge severity="high">{prReport.total_high} high</Badge>
          </div>
        </CardBody>
      </Card>

      <div>
        <div className="text-xs font-semibold text-ink-400 tracking-wide mb-2.5">FILES CHANGED</div>
        <div className="space-y-2.5">
          {prReport.file_reports.map((fr, idx) => (
            <FileRow key={idx} fr={fr} fileKey={`pr-file-${idx}`} />
          ))}
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import clsx from 'clsx'
import { SEVERITY_CONFIG, agentConfig } from './reviewConfig'
import CodeDiff from './CodeDiff'
import Badge from '../ui/Badge'

function FindingRow({ finding, findingKey, applied, onApplyFix }) {
  const [open, setOpen] = useState(false)
  const cfg = SEVERITY_CONFIG[finding.severity] || SEVERITY_CONFIG.medium
  const agent = agentConfig(finding.agent)
  const AgentIcon = agent.icon

  return (
    <div className={clsx('rounded-xl border overflow-hidden', cfg.border)}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-ink-50/60 transition-colors cursor-pointer"
      >
        <span className={clsx('w-1.5 h-1.5 rounded-full flex-shrink-0', cfg.dot)} />
        <span className="flex-1 text-sm font-medium text-ink-900">{finding.title}</span>
        <span className={clsx('hidden sm:inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full', agent.text, agent.bg)}>
          <AgentIcon size={11} /> {finding.agent}
        </span>
        <ChevronDown size={14} className={clsx('text-ink-400 transition-transform flex-shrink-0', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-ink-100 pt-3">
          {finding.line_reference && (
            <div className="text-xs text-brand-600 font-mono mb-2">📍 {finding.line_reference}</div>
          )}
          <p className="text-sm text-ink-600 leading-relaxed mb-1">{finding.description}</p>

          <CodeDiff before={finding.code_before} after={finding.code_after} />

          {finding.code_before && finding.code_after && (
            <button
              type="button"
              onClick={() => onApplyFix(findingKey, finding.code_before, finding.code_after)}
              disabled={applied}
              className={clsx(
                'mt-3 w-full py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer disabled:cursor-not-allowed',
                applied
                  ? 'text-low/60 bg-low-bg/60 border-low-border/60'
                  : 'text-low bg-low-bg border-low-border hover:bg-low-bg/70'
              )}
            >
              {applied ? '✓ Fix applied' : '⚡ Apply this fix'}
            </button>
          )}

          <div className="mt-3 bg-low-bg border-l-2 border-low rounded-r-lg px-3 py-2.5">
            <div className="text-[10px] font-semibold text-low tracking-wide mb-1">✓ FIX</div>
            <p className="text-xs text-green-800 leading-relaxed">{finding.suggestion}</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default function FindingsList({ report, appliedFixes, onApplyFix }) {
  const severities = ['critical', 'high', 'medium', 'low']
  const hasAny = severities.some(s => (report[s] || []).length)
  if (!hasAny) return null

  return (
    <div className="space-y-5">
      {severities.map(severity => {
        const findings = report[severity] || []
        if (!findings.length) return null
        return (
          <div key={severity}>
            <div className="flex items-center gap-2 mb-2.5">
              <Badge severity={severity} />
              <span className="text-xs text-ink-400">{findings.length} finding{findings.length > 1 ? 's' : ''}</span>
            </div>
            <div className="space-y-2">
              {findings.map((f, i) => {
                const key = `${severity}-${i}`
                return (
                  <FindingRow
                    key={key}
                    finding={f}
                    findingKey={key}
                    applied={appliedFixes.has(key)}
                    onApplyFix={onApplyFix}
                  />
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

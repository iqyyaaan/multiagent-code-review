import { useState } from 'react'
import { ChevronDown, Terminal } from 'lucide-react'
import clsx from 'clsx'
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card'
import Badge from '../ui/Badge'
import { SEVERITY_CONFIG } from './reviewConfig'

function SemgrepRow({ finding }) {
  const [open, setOpen] = useState(false)
  const cfg = SEVERITY_CONFIG[finding.severity] || SEVERITY_CONFIG.medium
  return (
    <div className={clsx('rounded-lg border overflow-hidden', cfg.border)}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-ink-50/60 transition-colors cursor-pointer"
      >
        <span className={clsx('w-1.5 h-1.5 rounded-full flex-shrink-0', cfg.dot)} />
        <span className="flex-1 text-sm font-medium text-ink-900">{finding.title}</span>
        <span className="text-xs text-ink-400 font-mono">{finding.line_reference}</span>
        <ChevronDown size={13} className={clsx('text-ink-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1">
          <p className="text-xs text-ink-500 leading-relaxed mb-2">{finding.description}</p>
          {finding.code_before && (
            <pre className="m-0 p-2.5 bg-ink-50 border border-ink-200 rounded-lg text-xs font-mono overflow-x-auto text-ink-700 whitespace-pre-wrap">{finding.code_before}</pre>
          )}
          <p className="text-xs text-ink-500 mt-2">{finding.suggestion}</p>
        </div>
      )}
    </div>
  )
}

export default function SemgrepPanel({ findings }) {
  if (!findings?.length) return null
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Terminal size={15} className="text-medium" />
          <CardTitle>Static analysis — Semgrep</CardTitle>
        </div>
        <Badge tone="warning">{findings.length} rule match{findings.length > 1 ? 'es' : ''}</Badge>
      </CardHeader>
      <CardBody className="space-y-2">
        {findings.map((f, i) => <SemgrepRow key={i} finding={f} />)}
      </CardBody>
    </Card>
  )
}

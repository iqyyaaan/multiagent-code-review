import { useState } from 'react'
import { ChevronDown, TestTube } from 'lucide-react'
import clsx from 'clsx'
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card'
import Badge from '../ui/Badge'

function TestRow({ finding }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-lg border border-low-border overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-low-bg/40 transition-colors cursor-pointer"
      >
        <TestTube size={13} className="text-low flex-shrink-0" />
        <span className="flex-1 text-sm font-medium text-ink-900">{finding.title}</span>
        <span className="text-xs text-ink-400">{finding.line_reference || ''}</span>
        <ChevronDown size={13} className={clsx('text-ink-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1">
          <p className="text-xs text-ink-500 leading-relaxed mb-2.5">{finding.description}</p>
          {finding.code_after && (
            <div className="rounded-lg overflow-hidden border border-low-border mb-2">
              <div className="text-[10px] font-semibold text-low bg-low-bg px-3 py-1 tracking-wide">✓ GENERATED TEST CODE</div>
              <pre className="m-0 p-3 bg-low-bg/30 text-green-900 text-xs font-mono overflow-auto max-h-72 leading-relaxed whitespace-pre-wrap">{finding.code_after}</pre>
            </div>
          )}
          {finding.code_before && (
            <div className="rounded-lg overflow-hidden border border-ink-200">
              <div className="text-[10px] font-semibold text-ink-500 bg-ink-50 px-3 py-1 tracking-wide">UNTESTED FUNCTION</div>
              <pre className="m-0 p-3 bg-ink-50/60 text-ink-700 text-xs font-mono overflow-auto leading-relaxed whitespace-pre-wrap">{finding.code_before}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function TestCasesPanel({ report }) {
  const all = [...(report.critical || []), ...(report.high || []), ...(report.medium || []), ...(report.low || [])]
  const testFindings = all.filter(f => f.agent === 'Test Generator')
  if (!testFindings.length) return null

  return (
    <Card className="border-low-border">
      <CardHeader className="bg-low-bg/30">
        <div className="flex items-center gap-2">
          <TestTube size={15} className="text-low" />
          <CardTitle className="text-green-800">Generated test cases</CardTitle>
        </div>
        <Badge tone="success">{testFindings.length} test suite{testFindings.length > 1 ? 's' : ''}</Badge>
      </CardHeader>
      <CardBody className="space-y-2">
        {testFindings.map((f, i) => <TestRow key={i} finding={f} />)}
      </CardBody>
    </Card>
  )
}

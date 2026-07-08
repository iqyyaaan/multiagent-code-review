import { useState } from 'react'
import { ChevronDown, Brain } from 'lucide-react'
import clsx from 'clsx'
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card'
import { agentConfig } from './reviewConfig'

function DebateRow({ round }) {
  const [open, setOpen] = useState(false)
  const agent = agentConfig(round.agent_name)
  const AgentIcon = agent.icon

  return (
    <div className="rounded-lg border border-ink-200 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-ink-50/60 transition-colors cursor-pointer"
      >
        <span className={clsx('w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0', agent.bg)}>
          <AgentIcon size={12} className={agent.text} />
        </span>
        <span className="flex-1 text-sm font-medium text-ink-900">{round.agent_name}</span>
        <span className="text-xs text-ink-400">
          {round.disagrees_with?.length || 0} disputes · {round.agrees_with?.length || 0} agreements
        </span>
        <ChevronDown size={13} className={clsx('text-ink-400 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="px-3 pb-3 pt-1 space-y-2.5">
          <p className="text-xs text-ink-500 leading-relaxed">{round.debate_comment}</p>

          {round.disagrees_with?.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold text-high tracking-wide mb-1.5">DISPUTES</div>
              {round.disagrees_with.map((dis, j) => (
                <div key={j} className="text-xs text-orange-800 bg-high-bg border border-high-border rounded-md px-2.5 py-1.5 mb-1">
                  ✗ <strong>{typeof dis === 'object' ? dis.finding : dis}</strong>
                  {typeof dis === 'object' && dis.reason && <span className="text-orange-700/80"> — {dis.reason}</span>}
                </div>
              ))}
            </div>
          )}

          {round.agrees_with?.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold text-low tracking-wide mb-1.5">AGREEMENTS</div>
              {round.agrees_with.map((a, j) => (
                <div key={j} className="text-xs text-green-800 bg-low-bg border border-low-border rounded-md px-2.5 py-1.5 mb-1">✓ {a}</div>
              ))}
            </div>
          )}

          {round.new_findings?.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold text-brand-600 tracking-wide mb-1.5">NEW FROM DEBATE</div>
              {round.new_findings.map((nf, j) => (
                <div key={j} className="text-xs text-brand-700 bg-brand-50 border border-brand-200 rounded-md px-2.5 py-1.5 mb-1">
                  [{nf.severity?.toUpperCase()}] {nf.title}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function DebatePanel({ debateRounds, debateSummary }) {
  if (!debateRounds?.length) return null
  return (
    <Card className="border-brand-200">
      <CardHeader className="bg-brand-50/40">
        <div className="flex items-center gap-2">
          <Brain size={15} className="text-brand-600" />
          <CardTitle className="text-brand-700">Agent debate round</CardTitle>
        </div>
      </CardHeader>
      <CardBody className="space-y-2.5">
        <p className="text-sm text-ink-500 leading-relaxed">{debateSummary}</p>
        {debateRounds.map((d, i) => <DebateRow key={i} round={d} />)}
      </CardBody>
    </Card>
  )
}

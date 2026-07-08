import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import clsx from 'clsx'
import { agentConfig } from './reviewConfig'

function AgentRow({ review }) {
  const [open, setOpen] = useState(false)
  const agent = agentConfig(review.agent_name)
  const AgentIcon = agent.icon

  return (
    <div className="rounded-lg border border-ink-200 overflow-hidden bg-surface">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left hover:bg-ink-50/60 transition-colors cursor-pointer"
      >
        <span className={clsx('w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0', agent.bg)}>
          <AgentIcon size={12} className={agent.text} />
        </span>
        <span className="flex-1 text-sm font-medium text-ink-900">{review.agent_name}</span>
        <span className="text-xs text-ink-400">{review.findings.length} findings</span>
        <ChevronDown size={13} className={clsx('text-ink-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="px-3.5 pb-3.5 pt-1 border-t border-ink-100">
          <p className="text-sm text-ink-500 leading-relaxed pt-2">{review.summary}</p>
        </div>
      )}
    </div>
  )
}

export default function AgentReviewsPanel({ agentReviews }) {
  if (!agentReviews?.length) return null
  return (
    <div>
      <div className="text-xs font-semibold text-ink-400 tracking-wide uppercase mb-2.5">Individual agent reviews</div>
      <div className="space-y-2">
        {agentReviews.map((review) => <AgentRow key={review.agent_name} review={review} />)}
      </div>
    </div>
  )
}

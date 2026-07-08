import { Code2 } from 'lucide-react'
import { Card } from '../ui/Card'
import Button from '../ui/Button'
import Badge from '../ui/Badge'

export function LivePatchedCode({ appliedFixes, fixedCode, setFixedCode, copied, onCopy, onReset }) {
  if (!appliedFixes.size) return null
  return (
    <Card className="border-low-border overflow-hidden">
      <div className="px-4 py-3 border-b border-low-border/60 bg-low-bg/30 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Code2 size={14} className="text-low" />
          <span className="text-xs font-semibold text-low tracking-wide">LIVE PATCHED CODE</span>
          <Badge tone="success">{appliedFixes.size} fix{appliedFixes.size > 1 ? 'es' : ''} applied</Badge>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onCopy}>{copied ? '✓ Copied!' : 'Copy'}</Button>
          <Button variant="destructive" size="sm" onClick={onReset}>Reset</Button>
        </div>
      </div>
      <textarea
        value={fixedCode}
        onChange={e => setFixedCode(e.target.value)}
        className="w-full min-h-[220px] max-h-[360px] bg-surface outline-none p-4 text-ink-700 text-xs font-mono leading-relaxed resize-y"
      />
    </Card>
  )
}

export function FullFixedCode({ fixedCode, copied, onCopy }) {
  if (!fixedCode) return null
  return (
    <Card className="border-low-border overflow-hidden">
      <div className="px-4 py-3 border-b border-ink-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Code2 size={14} className="text-low" />
          <span className="text-xs font-semibold text-low tracking-wide">FULLY FIXED CODE</span>
        </div>
        <Button variant="secondary" size="sm" onClick={onCopy}>{copied ? '✓ Copied!' : 'Copy'}</Button>
      </div>
      <pre className="m-0 p-4 text-ink-700 text-xs font-mono overflow-auto leading-relaxed max-h-96 whitespace-pre-wrap">{fixedCode}</pre>
    </Card>
  )
}

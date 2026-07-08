export default function CodeDiff({ before, after }) {
  if (!before && !after) return null
  return (
    <div className="mt-3 rounded-lg overflow-hidden border border-ink-200 divide-y divide-ink-200">
      {before && (
        <div>
          <div className="text-[10px] font-semibold text-critical bg-critical-bg px-3 py-1 tracking-wide">✗ BEFORE</div>
          <pre className="m-0 p-3 bg-critical-bg/40 text-red-800 text-xs font-mono overflow-x-auto leading-relaxed whitespace-pre-wrap">{before}</pre>
        </div>
      )}
      {after && (
        <div>
          <div className="text-[10px] font-semibold text-low bg-low-bg px-3 py-1 tracking-wide">✓ AFTER</div>
          <pre className="m-0 p-3 bg-low-bg/40 text-green-800 text-xs font-mono overflow-x-auto leading-relaxed whitespace-pre-wrap">{after}</pre>
        </div>
      )}
    </div>
  )
}

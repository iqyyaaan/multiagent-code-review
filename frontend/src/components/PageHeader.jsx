export default function PageHeader({ title, description, actions }) {
  return (
    <div className="h-16 flex items-center justify-between px-8 border-b border-ink-200 bg-surface sticky top-0 z-10">
      <div>
        <h1 className="text-base font-semibold text-ink-900">{title}</h1>
        {description && <p className="text-xs text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

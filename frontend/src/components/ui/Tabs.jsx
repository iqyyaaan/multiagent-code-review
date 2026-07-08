import clsx from 'clsx'

export default function Tabs({ tabs, active, onChange, className }) {
  return (
    <div className={clsx('inline-flex gap-1 p-1 bg-ink-100 rounded-xl', className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={clsx(
            'flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer',
            active === tab.id
              ? 'bg-surface text-ink-900 shadow-sm'
              : 'text-ink-500 hover:text-ink-700'
          )}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  )
}

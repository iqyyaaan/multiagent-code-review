import clsx from 'clsx'

const SEVERITY_STYLES = {
  critical: 'text-critical bg-critical-bg border-critical-border',
  high: 'text-high bg-high-bg border-high-border',
  medium: 'text-medium bg-medium-bg border-medium-border',
  low: 'text-low bg-low-bg border-low-border',
}

const TONE_STYLES = {
  brand: 'text-brand-700 bg-brand-50 border-brand-200',
  neutral: 'text-ink-600 bg-ink-100 border-ink-200',
  success: 'text-low bg-low-bg border-low-border',
  warning: 'text-medium bg-medium-bg border-medium-border',
  danger: 'text-critical bg-critical-bg border-critical-border',
}

const SEVERITY_LABEL = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export default function Badge({ severity, tone = 'neutral', className, children, ...props }) {
  const style = severity ? SEVERITY_STYLES[severity] : TONE_STYLES[tone]
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border',
        style,
        className
      )}
      {...props}
    >
      {children ?? (severity ? SEVERITY_LABEL[severity] : null)}
    </span>
  )
}

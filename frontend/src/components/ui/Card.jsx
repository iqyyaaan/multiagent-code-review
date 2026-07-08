import clsx from 'clsx'

export function Card({ className, children, ...props }) {
  return (
    <div
      className={clsx('bg-surface border border-ink-200 rounded-2xl', className)}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className, children, ...props }) {
  return (
    <div className={clsx('px-5 py-4 border-b border-ink-100 flex items-center justify-between gap-3', className)} {...props}>
      {children}
    </div>
  )
}

export function CardTitle({ className, children, ...props }) {
  return (
    <h3 className={clsx('text-sm font-semibold text-ink-900', className)} {...props}>
      {children}
    </h3>
  )
}

export function CardBody({ className, children, ...props }) {
  return (
    <div className={clsx('p-5', className)} {...props}>
      {children}
    </div>
  )
}

export default Card

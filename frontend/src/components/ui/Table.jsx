import clsx from 'clsx'

export function Table({ className, children, ...props }) {
  return (
    <div className="overflow-x-auto">
      <table className={clsx('w-full text-sm border-collapse', className)} {...props}>
        {children}
      </table>
    </div>
  )
}

export function THead({ children }) {
  return (
    <thead>
      <tr className="border-b border-ink-200">{children}</tr>
    </thead>
  )
}

export function TH({ className, children, ...props }) {
  return (
    <th
      className={clsx('text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3', className)}
      {...props}
    >
      {children}
    </th>
  )
}

export function TBody({ children }) {
  return <tbody>{children}</tbody>
}

export function TR({ className, children, ...props }) {
  return (
    <tr className={clsx('border-b border-ink-100 last:border-0', className)} {...props}>
      {children}
    </tr>
  )
}

export function TD({ className, children, ...props }) {
  return (
    <td className={clsx('px-4 py-3.5 text-ink-700', className)} {...props}>
      {children}
    </td>
  )
}

export default Table

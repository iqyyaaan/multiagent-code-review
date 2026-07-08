import { forwardRef } from 'react'
import clsx from 'clsx'

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={clsx(
        'w-full px-3.5 py-2.5 text-sm rounded-lg border border-ink-200 bg-surface text-ink-900 placeholder:text-ink-400',
        'outline-none transition-shadow focus:border-brand-600 focus:ring-4 focus:ring-brand-600/25',
        className
      )}
      {...props}
    />
  )
})

export const Textarea = forwardRef(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={clsx(
        'w-full px-3.5 py-2.5 text-sm rounded-lg border border-ink-200 bg-surface text-ink-900 placeholder:text-ink-400',
        'outline-none transition-shadow focus:border-brand-600 focus:ring-4 focus:ring-brand-600/25 resize-none',
        'font-mono',
        className
      )}
      {...props}
    />
  )
})

export default Input

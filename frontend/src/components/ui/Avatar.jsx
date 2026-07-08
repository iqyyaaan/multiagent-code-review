import clsx from 'clsx'

export default function Avatar({ src, name, size = 32, className }) {
  const initial = (name || '?')[0]?.toUpperCase()
  const style = { width: size, height: size, fontSize: size * 0.4 }

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        style={style}
        className={clsx('rounded-full object-cover flex-shrink-0', className)}
      />
    )
  }

  return (
    <div
      style={style}
      className={clsx(
        'rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-semibold flex-shrink-0',
        className
      )}
    >
      {initial}
    </div>
  )
}

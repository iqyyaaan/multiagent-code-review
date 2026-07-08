import { Link } from 'react-router-dom'
import { Shield, Zap, TestTube } from 'lucide-react'

const HIGHLIGHTS = [
  { icon: Shield, text: 'Security, performance & quality agents review every submission' },
  { icon: Zap, text: 'Semgrep static analysis corroborates every AI finding' },
  { icon: TestTube, text: 'Generated tests and one-click fixes for every issue found' },
]

export default function AuthSplitLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen flex bg-ink-50">
      <div className="hidden lg:flex lg:w-[42%] flex-col justify-between bg-surface border-r border-ink-200 p-10 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:24px_24px]" />

        <Link to="/" className="relative flex items-center gap-1 font-black text-lg tracking-tight text-ink-900">
          PANEL<span className="text-brand-600">.</span>
        </Link>

        <div className="relative">
          <h2 className="h-display text-3xl text-ink-900 mb-7">
            Five agents.<br />One debate.<br /><span className="text-brand-600">A verdict you can trust.</span>
          </h2>
          <div className="space-y-4">
            {HIGHLIGHTS.map((h) => (
              <div key={h.text} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-ink-100 border border-ink-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <h.icon size={14} className="text-ink-500" />
                </div>
                <p className="text-sm text-ink-500 leading-relaxed pt-1.5">{h.text}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative font-mono text-[10px] tracking-[0.2em] text-ink-500">© {new Date().getFullYear()} PANEL</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-1 mb-8 font-black text-lg tracking-tight text-ink-900">
            PANEL<span className="text-brand-600">.</span>
          </div>

          <h1 className="text-2xl font-bold text-ink-900 mb-1.5">{title}</h1>
          {subtitle && <p className="text-sm text-ink-500 mb-8">{subtitle}</p>}

          {children}
        </div>
      </div>
    </div>
  )
}

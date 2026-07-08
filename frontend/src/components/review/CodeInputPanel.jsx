import { Code2, Upload, GitBranch, GitPullRequest, FileCode, X, Link as LinkIcon, AlertTriangle, Brain, Shield, Zap, FileText, TestTube, Terminal } from 'lucide-react'
import clsx from 'clsx'
import Tabs from '../ui/Tabs'
import Button from '../ui/Button'
import { Input, Textarea } from '../ui/Input'
import { Card, CardBody } from '../ui/Card'
import Spinner from '../ui/Spinner'
import { SAMPLE_CODE, ALLOWED_EXTENSIONS } from '../../hooks/useReviewFlow'

const TABS = [
  { id: 'paste', label: 'Paste', icon: <Code2 size={13} /> },
  { id: 'upload', label: 'Upload', icon: <Upload size={13} /> },
  { id: 'github', label: 'GitHub', icon: <GitBranch size={13} /> },
  { id: 'pr', label: 'PR', icon: <GitPullRequest size={13} /> },
]

const ENGINES = [
  { icon: Shield, name: 'Security', desc: 'Vulnerabilities', text: 'text-sec', bg: 'bg-sec/10' },
  { icon: Zap, name: 'Performance', desc: 'Bottlenecks', text: 'text-perf', bg: 'bg-perf/10' },
  { icon: Code2, name: 'Quality', desc: 'Code smells', text: 'text-qual', bg: 'bg-qual/10' },
  { icon: FileText, name: 'Docs', desc: 'Doc gaps', text: 'text-docs', bg: 'bg-docs/10' },
  { icon: TestTube, name: 'Tests', desc: 'Test cases', text: 'text-test', bg: 'bg-test/10' },
  { icon: Terminal, name: 'Semgrep', desc: 'Static rules', text: 'text-semgrep', bg: 'bg-semgrep/10' },
]

const STEPS = (tab) => [
  { n: 1, label: tab === 'pr' ? 'Fetching PR and reviewing changed files' : '5 agents + Semgrep reviewing in parallel' },
  { n: 2, label: "Agents debating each other's findings" },
  { n: 3, label: 'Orchestrator synthesising final report' },
]

const EXAMPLE_URLS = [
  'https://github.com/psf/requests/blob/main/src/requests/api.py',
  'https://github.com/pallets/flask/blob/main/src/flask/app.py',
  'https://github.com/django/django/blob/main/django/db/models/query.py',
]

export default function CodeInputPanel({ flow }) {
  const {
    tab, setTab, code, setCode, file, setFile, githubUrl, setGithubUrl, prUrl, setPrUrl,
    dragging, loading, error, step, fileInputRef, handleFile, onDrop, onDragOver, onDragLeave,
    handleReview, canSubmit,
  } = flow

  return (
    <div className="space-y-4">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'paste' && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-ink-400 tracking-wide">YOUR CODE</label>
            <button
              type="button"
              onClick={() => setCode(SAMPLE_CODE)}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 cursor-pointer"
            >
              Load buggy sample
            </button>
          </div>
          <Textarea
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="Paste any code — Python, JavaScript, Java, Go..."
            className="h-72"
          />
        </div>
      )}

      {tab === 'upload' && (
        <div>
          <div
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onClick={() => !file && fileInputRef.current?.click()}
            className={clsx(
              'h-56 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-3 transition-colors',
              dragging ? 'border-brand-400 bg-brand-50' : 'border-ink-200 bg-ink-50/50',
              !file && 'cursor-pointer'
            )}
          >
            {file ? (
              <>
                <div className="w-14 h-14 bg-brand-100 rounded-2xl flex items-center justify-center">
                  <FileCode size={24} className="text-brand-600" />
                </div>
                <div className="text-center">
                  <div className="text-sm font-semibold text-ink-900">{file.name}</div>
                  <div className="text-xs text-ink-400">{(file.size / 1024).toFixed(1)} KB</div>
                </div>
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); setFile(null) }}
                  className="flex items-center gap-1.5 text-xs font-medium text-critical bg-critical-bg border border-critical-border rounded-lg px-3 py-1.5 cursor-pointer"
                >
                  <X size={12} /> Remove
                </button>
              </>
            ) : (
              <>
                <div className="w-12 h-12 bg-surface border border-ink-200 rounded-2xl flex items-center justify-center">
                  <Upload size={20} className={dragging ? 'text-brand-600' : 'text-ink-400'} />
                </div>
                <div className="text-center">
                  <div className="text-sm font-medium text-ink-700">{dragging ? 'Release to drop' : 'Drag & drop your file'}</div>
                  <div className="text-xs text-ink-400">or click to browse</div>
                </div>
                <div className="text-[10px] text-ink-300 text-center px-6">{ALLOWED_EXTENSIONS.join(' · ')}</div>
              </>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept={ALLOWED_EXTENSIONS.join(',')} onChange={e => handleFile(e.target.files[0])} className="hidden" />
        </div>
      )}

      {tab === 'github' && (
        <div>
          <label className="text-xs font-semibold text-ink-400 tracking-wide block mb-2">GITHUB FILE URL</label>
          <div className="relative mb-3">
            <LinkIcon size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
            <Input
              value={githubUrl}
              onChange={e => setGithubUrl(e.target.value)}
              placeholder="https://github.com/user/repo/blob/main/file.py"
              className="pl-9 font-mono"
            />
          </div>
          <Card className="bg-ink-50/60">
            <CardBody className="py-3">
              <div className="text-[10px] font-semibold text-ink-400 tracking-wide mb-2">EXAMPLE URLS</div>
              {EXAMPLE_URLS.map(url => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setGithubUrl(url)}
                  className="block w-full text-left text-xs text-brand-600 hover:text-brand-700 py-0.5 font-mono truncate cursor-pointer"
                >
                  {url}
                </button>
              ))}
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'pr' && (
        <div>
          <label className="text-xs font-semibold text-ink-400 tracking-wide block mb-2">GITHUB PULL REQUEST URL</label>
          <div className="relative mb-3">
            <GitPullRequest size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
            <Input
              value={prUrl}
              onChange={e => setPrUrl(e.target.value)}
              placeholder="https://github.com/owner/repo/pull/42"
              className="pl-9 font-mono"
            />
          </div>
          <Card className="bg-ink-50/60">
            <CardBody className="py-3 space-y-2">
              <div className="text-[10px] font-semibold text-ink-400 tracking-wide">HOW IT WORKS</div>
              <p className="text-xs text-ink-500 leading-relaxed">
                Paste any public GitHub Pull Request URL. We fetch only the <strong className="text-brand-600">changed lines</strong> across all files and run the full review pipeline on each file.
              </p>
              <p className="text-xs text-ink-400 flex items-start gap-1.5">
                <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
                Larger PRs may take 1-3 minutes since each file runs the complete agent and debate pipeline.
              </p>
            </CardBody>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {ENGINES.map((e) => (
          <div
            key={e.name}
            className={clsx(
              'rounded-lg px-2.5 py-2.5 border transition-colors',
              loading && step === 1 ? clsx(e.bg, 'border-current', e.text) : 'bg-surface border-ink-200'
            )}
          >
            <div className={clsx('flex items-center gap-1.5 mb-0.5', loading && step === 1 ? e.text : 'text-ink-600')}>
              <e.icon size={12} />
              <span className="text-xs font-semibold">{e.name}</span>
            </div>
            <span className="text-[10px] text-ink-400">{e.desc}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2.5 bg-brand-50 border border-brand-200 rounded-lg px-3.5 py-2.5">
        <Brain size={14} className="text-brand-600 flex-shrink-0" />
        <span className="text-xs text-brand-700"><strong>Debate round enabled</strong> — agents argue before the orchestrator decides</span>
      </div>

      <Button onClick={handleReview} disabled={!canSubmit} loading={loading} size="lg" className="w-full">
        {loading ? (STEPS(tab).find(s => s.n === step)?.label || 'Running...') : (
          <>
            <Brain size={16} /> {tab === 'pr' ? 'Review Pull Request' : 'Run Multi-Agent Review'}
          </>
        )}
      </Button>

      {error && (
        <div className="flex items-start gap-2 text-sm text-critical bg-critical-bg border border-critical-border rounded-lg px-3.5 py-3">
          <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {loading && (
        <Card className="bg-ink-50/50">
          <CardBody className="space-y-3">
            {STEPS(tab).map((s) => (
              <div key={s.n} className="flex items-center gap-3">
                <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  {step === s.n ? (
                    <Spinner size={16} />
                  ) : (
                    <div className={clsx(
                      'w-5 h-5 rounded-full border flex items-center justify-center text-[10px]',
                      step > s.n ? 'bg-low-bg border-low-border text-low' : 'bg-surface border-ink-200 text-ink-300'
                    )}>
                      {step > s.n ? '✓' : s.n}
                    </div>
                  )}
                </div>
                <span className={clsx('text-sm', step === s.n ? 'text-ink-900 font-medium' : step > s.n ? 'text-low' : 'text-ink-300')}>
                  {s.label}
                </span>
              </div>
            ))}
          </CardBody>
        </Card>
      )}
    </div>
  )
}

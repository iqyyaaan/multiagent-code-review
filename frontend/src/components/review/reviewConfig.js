import { Shield, Zap, Code2, FileText, TestTube, Brain, Terminal } from 'lucide-react'

export const SEVERITY_CONFIG = {
  critical: { label: 'Critical', text: 'text-critical', bg: 'bg-critical-bg', border: 'border-critical-border', dot: 'bg-critical' },
  high: { label: 'High', text: 'text-high', bg: 'bg-high-bg', border: 'border-high-border', dot: 'bg-high' },
  medium: { label: 'Medium', text: 'text-medium', bg: 'bg-medium-bg', border: 'border-medium-border', dot: 'bg-medium' },
  low: { label: 'Low', text: 'text-low', bg: 'bg-low-bg', border: 'border-low-border', dot: 'bg-low' },
}

export const AGENT_CONFIG = {
  'Security Auditor': { icon: Shield, text: 'text-sec', bg: 'bg-sec/10' },
  'Performance Engineer': { icon: Zap, text: 'text-perf', bg: 'bg-perf/10' },
  'Code Quality Reviewer': { icon: Code2, text: 'text-qual', bg: 'bg-qual/10' },
  'Documentation Agent': { icon: FileText, text: 'text-docs', bg: 'bg-docs/10' },
  'Test Generator': { icon: TestTube, text: 'text-test', bg: 'bg-test/10' },
  'Semgrep': { icon: Terminal, text: 'text-semgrep', bg: 'bg-semgrep/10' },
  'Multiple Agents': { icon: Brain, text: 'text-brand-600', bg: 'bg-brand-600/10' },
  'Debate Round': { icon: Brain, text: 'text-brand-600', bg: 'bg-brand-600/10' },
}

export function agentConfig(name) {
  return AGENT_CONFIG[name] || AGENT_CONFIG['Multiple Agents']
}

export function scoreColor(score) {
  if (score >= 80) return 'text-low'
  if (score >= 60) return 'text-medium'
  if (score >= 40) return 'text-high'
  return 'text-critical'
}

export function scoreBarColor(score) {
  if (score >= 80) return 'bg-low'
  if (score >= 60) return 'bg-medium'
  if (score >= 40) return 'bg-high'
  return 'bg-critical'
}

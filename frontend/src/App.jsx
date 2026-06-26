import { useState, useRef, useCallback } from 'react'
import axios from 'axios'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { motion, AnimatePresence } from 'framer-motion'
import { Shield, Zap, Code, Brain, ChevronDown, ChevronUp, Loader, Upload, FileCode, X, GitBranch, Link, FileText, TestTube, History, Trash2, Clock, GitPullRequest } from 'lucide-react'
const API_URL = 'http://localhost:8000'

const SEVERITY_CONFIG = {
  critical: { color: '#ff4757', bg: 'rgba(255,71,87,0.08)',   border: 'rgba(255,71,87,0.25)',  label: 'CRITICAL', icon: '🔴', glow: '0 0 20px rgba(255,71,87,0.3)' },
  high:     { color: '#ff8c42', bg: 'rgba(255,140,66,0.08)',  border: 'rgba(255,140,66,0.25)', label: 'HIGH',     icon: '🟠', glow: '0 0 20px rgba(255,140,66,0.3)' },
  medium:   { color: '#ffd32a', bg: 'rgba(255,211,42,0.08)',  border: 'rgba(255,211,42,0.25)', label: 'MEDIUM',   icon: '🟡', glow: '0 0 20px rgba(255,211,42,0.3)' },
  low:      { color: '#2ed573', bg: 'rgba(46,213,115,0.08)',  border: 'rgba(46,213,115,0.25)', label: 'LOW',      icon: '🟢', glow: '0 0 20px rgba(46,213,115,0.3)' },
}

const AGENT_CONFIG = {
  'Security Auditor':      { icon: <Shield size={14}/>,   color: '#ff4757', glow: 'rgba(255,71,87,0.4)'   },
  'Performance Engineer':  { icon: <Zap size={14}/>,      color: '#a78bfa', glow: 'rgba(167,139,250,0.4)' },
  'Code Quality Reviewer': { icon: <Code size={14}/>,     color: '#38bdf8', glow: 'rgba(56,189,248,0.4)'  },
  'Documentation Agent':   { icon: <FileText size={14}/>, color: '#22d3ee', glow: 'rgba(34,211,238,0.4)'  },
  'Test Generator':        { icon: <TestTube size={14}/>, color: '#2ed573', glow: 'rgba(46,213,115,0.4)'  },
  'Multiple Agents':       { icon: <Brain size={14}/>,    color: '#c4b5fd', glow: 'rgba(196,181,253,0.4)' },
  'Debate Round':          { icon: <Brain size={14}/>,    color: '#a78bfa', glow: 'rgba(167,139,250,0.4)' },
}

const ALLOWED_EXTENSIONS = ['.py','.js','.ts','.jsx','.tsx','.java','.go','.rs','.cpp','.c','.cs','.rb','.php','.swift','.kt','.sql']

const SAMPLE_CODE = `import sqlite3
import hashlib

def get_user(username, password):
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    query = "SELECT * FROM users WHERE username = '" + username + "' AND password = '" + password + "'"
    cursor.execute(query)
    user = cursor.fetchone()
    return user

def process_users(user_list):
    results = []
    for user in user_list:
        for i in range(len(user_list)):
            if user_list[i]['id'] == user['id']:
                results.append(user)
    return results

def hash_password(password):
    return hashlib.md5(password.encode()).hexdigest()

API_KEY = "sk-1234567890abcdef"
SECRET = "mysecretpassword123"

def login(username, password):
    hashed = hash_password(password)
    user = get_user(username, hashed)
    if user:
        return {"status": "ok", "user": user}
`

// ── ANIMATIONS ────────────────────────────────────────────────────────────────
const fadeUp = {
  initial:  { opacity: 0, y: 24 },
  animate:  { opacity: 1, y: 0  },
  exit:     { opacity: 0, y: -12 },
  transition: { type: 'spring', stiffness: 300, damping: 28 },
}

const fadeIn = {
  initial:  { opacity: 0 },
  animate:  { opacity: 1 },
  exit:     { opacity: 0 },
  transition: { duration: 0.25 },
}

const stagger = {
  animate: { transition: { staggerChildren: 0.07 } }
}

const scaleIn = {
  initial:  { opacity: 0, scale: 0.92 },
  animate:  { opacity: 1, scale: 1    },
  transition: { type: 'spring', stiffness: 320, damping: 26 },
}

// ── ANIMATED SCORE ────────────────────────────────────────────────────────────
function AnimatedScore({ score }) {
  const [display, setDisplay] = useState(0)

  useState(() => {
    let start = 0
    const end = score
    const duration = 1200
    const step = 16
    const increment = end / (duration / step)
    const timer = setInterval(() => {
      start += increment
      if (start >= end) { setDisplay(end); clearInterval(timer) }
      else setDisplay(Math.floor(start))
    }, step)
    return () => clearInterval(timer)
  }, [score])

  const color = score >= 80 ? '#2ed573' : score >= 60 ? '#ffd32a' : score >= 40 ? '#ff8c42' : '#ff4757'

  return (
    <motion.div
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.2 }}
    >
      <div style={{ fontSize: 64, fontWeight: 900, color, lineHeight: 1, letterSpacing: -3, fontVariantNumeric: 'tabular-nums' }}>
        {display}
        <span style={{ fontSize: 22, color: 'rgba(255,255,255,0.25)', fontWeight: 400 }}>/100</span>
      </div>
    </motion.div>
  )
}

// ── CODE DIFF ─────────────────────────────────────────────────────────────────
function CodeDiff({ before, after }) {
  if (!before && !after) return null
  return (
    <motion.div {...scaleIn} style={{ marginTop: 12, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.06)' }}>
      {before && (
        <div>
          <div style={{ fontSize: 9, fontWeight: 700, color: '#ff4757', background: 'rgba(255,71,87,0.08)', padding: '5px 12px', letterSpacing: 1 }}>
            ✗  BEFORE
          </div>
          <pre style={{ margin: 0, padding: '12px 14px', background: 'rgba(255,71,87,0.04)', color: '#fca5a5', fontSize: 12, fontFamily: "'Fira Code', monospace", overflowX: 'auto', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
            {before}
          </pre>
        </div>
      )}
      {after && (
        <div>
          <div style={{ fontSize: 9, fontWeight: 700, color: '#2ed573', background: 'rgba(46,213,115,0.08)', padding: '5px 12px', letterSpacing: 1 }}>
            ✓  AFTER
          </div>
          <pre style={{ margin: 0, padding: '12px 14px', background: 'rgba(46,213,115,0.04)', color: '#86efac', fontSize: 12, fontFamily: "'Fira Code', monospace", overflowX: 'auto', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
            {after}
          </pre>
        </div>
      )}
    </motion.div>
  )
}

// ── GLASS CARD ────────────────────────────────────────────────────────────────
function Glass({ children, style = {}, ...props }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      border: '1px solid rgba(255,255,255,0.07)',
      borderRadius: 16,
      ...style,
    }} {...props}>
      {children}
    </div>
  )
}

// ── AGENT PULSE ───────────────────────────────────────────────────────────────
function AgentCard({ icon, name, desc, color, active }) {
  return (
    <motion.div
      whileHover={{ scale: 1.03, y: -2 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      style={{
        background: active ? `rgba(${hexToRgb(color)},0.12)` : 'rgba(255,255,255,0.03)',
        borderRadius: 12,
        padding: '11px 12px',
        border: `1px solid ${active ? color + '40' : 'rgba(255,255,255,0.07)'}`,
        cursor: 'default',
        transition: 'all 0.3s ease',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {active && (
        <motion.div
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          style={{
            position: 'absolute', inset: 0,
            background: `radial-gradient(circle at 50% 50%, ${color}15, transparent 70%)`,
          }}
        />
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color, marginBottom: 3, position: 'relative' }}>
        {active ? (
          <motion.div animate={{ rotate: [0, 10, -10, 0] }} transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 0.5 }}>
            {icon}
          </motion.div>
        ) : icon}
        <span style={{ fontSize: 11, fontWeight: 700 }}>{name}</span>
        {active && (
          <motion.div
            animate={{ opacity: [1, 0, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
            style={{ width: 6, height: 6, borderRadius: '50%', background: color, marginLeft: 'auto' }}
          />
        )}
      </div>
      <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', position: 'relative' }}>{desc}</span>
    </motion.div>
  )
}

function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result ? `${parseInt(result[1],16)},${parseInt(result[2],16)},${parseInt(result[3],16)}` : '255,255,255'
}

// ── MAIN APP ──────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab]             = useState('paste')
  const [code, setCode]           = useState('')
  const [file, setFile]           = useState(null)
  const [githubUrl, setGithubUrl] = useState('')
  const [prUrl, setPrUrl]         = useState('')
  const [prReport, setPrReport]   = useState(null)
  const [expandedFile, setExpandedFile] = useState(null)
  const [dragging, setDragging]   = useState(false)
  const [loading, setLoading]     = useState(false)
  const [report, setReport]       = useState(null)
  const [error, setError]         = useState(null)
  const [expanded, setExpanded]   = useState({})
  const [step, setStep]           = useState(0)
  const [copied, setCopied]       = useState(false)
  const [fixedCode, setFixedCode] = useState('')
  const [appliedFixes, setAppliedFixes] = useState(new Set())
  const [exporting, setExporting] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState([])
  const [historyStats, setHistoryStats] = useState({ total_reviews: 0, average_score: 0 })
  const [loadingHistory, setLoadingHistory] = useState(false)
  const fileInputRef              = useRef(null)

  const toggle = (key) => setExpanded(p => ({ ...p, [key]: !p[key] }))

  const handleFile = useCallback((f) => {
    if (!f) return
    const ext = '.' + f.name.split('.').pop().toLowerCase()
    if (!ALLOWED_EXTENSIONS.includes(ext)) { setError(`File type '${ext}' not supported.`); return }
    setFile(f); setError(null)
  }, [])

  const onDrop      = useCallback((e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]) }, [handleFile])
  const onDragOver  = (e) => { e.preventDefault(); setDragging(true) }
  const onDragLeave = () => setDragging(false)

  function copyFixed() {
    const toCopy = fixedCode || report?.fixed_code
    if (!toCopy) return
    navigator.clipboard.writeText(toCopy)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function applyFix(findingKey, before, after) {
    if (!before || !after) return
    if (appliedFixes.has(findingKey)) return
    setFixedCode(prev => {
      const current = prev || code
      if (current.includes(before.trim())) {
        return current.replace(before.trim(), after.trim())
      }
      return prev
    })
    setAppliedFixes(prev => new Set([...prev, findingKey]))
  }

  // ── HISTORY ────────────────────────────────────────────────────────────────
  async function fetchHistory() {
    setLoadingHistory(true)
    try {
      const res = await axios.get(`${API_URL}/history`)
      setHistory(res.data.reviews)
      setHistoryStats(res.data.stats)
    } catch (e) {
      console.error('Failed to fetch history:', e)
    } finally {
      setLoadingHistory(false)
    }
  }

  async function loadReviewFromHistory(id) {
    try {
      const res = await axios.get(`${API_URL}/history/${id}`)
      setReport(res.data)
      setPrReport(null)
      setFixedCode(res.data.fixed_code || '')
      setAppliedFixes(new Set())
      setShowHistory(false)
    } catch (e) {
      console.error('Failed to load review:', e)
    }
  }

  async function deleteFromHistory(id, e) {
    e.stopPropagation()
    try {
      await axios.delete(`${API_URL}/history/${id}`)
      setHistory(prev => prev.filter(h => h.id !== id))
    } catch (e) {
      console.error('Failed to delete:', e)
    }
  }

  function openHistory() {
    setShowHistory(true)
    fetchHistory()
  }

  // ── EXPORT PDF ────────────────────────────────────────────────────────────
  async function exportPDF() {
    setExporting(true)
    try {
      const reportEl = document.getElementById('report-panel')
      if (!reportEl) return

      const canvas = await html2canvas(reportEl, {
        backgroundColor: '#080b14',
        scale: 2,
        useCORS: true,
        logging: false,
        windowWidth: reportEl.scrollWidth,
        windowHeight: reportEl.scrollHeight,
      })

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      })

      const pageWidth  = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const imgWidth   = pageWidth
      const imgHeight  = (canvas.height * imgWidth) / canvas.width

      let heightLeft = imgHeight
      let position   = 0

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      while (heightLeft > 0) {
        position -= pageHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      const filename = `code-review-${(report?.language_detected || 'pr-report').toLowerCase()}-${new Date().toISOString().slice(0,10)}.pdf`
      pdf.save(filename)

    } catch (e) {
      console.error('PDF export failed:', e)
    } finally {
      setExporting(false)
    }
  }

  async function handleReview() {
    setLoading(true)
    setError(null)
    setReport(null)
    setPrReport(null)
    setStep(1)
    setFixedCode('')
    setAppliedFixes(new Set())
    const t1 = setTimeout(() => setStep(2), 10000)
    const t2 = setTimeout(() => setStep(3), 22000)
    try {
      let res
      if (tab === 'upload' && file) {
        const fd = new FormData(); fd.append('file', file)
        res = await axios.post(`${API_URL}/review/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        setReport(res.data)
        setFixedCode(res.data.fixed_code || code || '')
      } else if (tab === 'github') {
        if (!githubUrl.trim()) { setLoading(false); return }
        res = await axios.post(`${API_URL}/review/github`, { url: githubUrl })
        setReport(res.data)
        setFixedCode(res.data.fixed_code || code || '')
      } else if (tab === 'pr') {
        if (!prUrl.trim()) { setLoading(false); return }
        res = await axios.post(`${API_URL}/review/pr`, { url: prUrl })
        setPrReport(res.data)
      } else {
        if (!code.trim()) { setLoading(false); return }
        res = await axios.post(`${API_URL}/review`, { code })
        setReport(res.data)
        setFixedCode(res.data.fixed_code || code || '')
      }
      setStep(0)
    } catch (e) {
      setError(e.response?.data?.detail || 'Something went wrong. Is the backend running?')
      setStep(0)
    } finally {
      clearTimeout(t1); clearTimeout(t2); setLoading(false)
    }
  }

  const canSubmit  = tab === 'paste'  ? !!code.trim()
                   : tab === 'upload' ? !!file
                   : tab === 'github' ? !!githubUrl.trim()
                   : !!prUrl.trim()
  const scoreColor = !report ? '#fff' : report.overall_score >= 80 ? '#2ed573' : report.overall_score >= 60 ? '#ffd32a' : report.overall_score >= 40 ? '#ff8c42' : '#ff4757'

  const STEPS = [
    { n: 1, label: tab === 'pr' ? 'Fetching PR and reviewing changed files' : '5 agents reviewing in parallel' },
    { n: 2, label: 'Agents debating each other\'s findings' },
    { n: 3, label: 'Orchestrator synthesising final report' },
  ]

  const AGENTS = [
    { icon: <Shield size={14}/>,   name: 'Security',      desc: 'Vulnerabilities', color: '#ff4757' },
    { icon: <Zap size={14}/>,      name: 'Performance',   desc: 'Bottlenecks',     color: '#a78bfa' },
    { icon: <Code size={14}/>,     name: 'Quality',       desc: 'Code smells',     color: '#38bdf8' },
    { icon: <FileText size={14}/>, name: 'Documentation', desc: 'Doc gaps',        color: '#22d3ee' },
    { icon: <TestTube size={14}/>, name: 'Tests',         desc: 'Test cases',      color: '#2ed573' },
  ]

  const prScoreColor = !prReport ? '#fff' : prReport.average_score >= 80 ? '#2ed573' : prReport.average_score >= 60 ? '#ffd32a' : prReport.average_score >= 40 ? '#ff8c42' : '#ff4757'

  return (
    <div style={{ minHeight: '100vh', background: '#080b14', color: '#f1f5f9', fontFamily: "'Inter', sans-serif", position: 'relative', overflow: 'hidden' }}>

      {/* ── BACKGROUND GLOW ──────────────────────────────────────────────────── */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
        <motion.div
          animate={{ opacity: [0.4, 0.6, 0.4], scale: [1, 1.1, 1] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          style={{ position: 'absolute', top: -200, left: -200, width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(124,58,237,0.15) 0%, transparent 70%)' }}
        />
        <motion.div
          animate={{ opacity: [0.3, 0.5, 0.3], scale: [1, 1.15, 1] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          style={{ position: 'absolute', top: -100, right: -200, width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(56,189,248,0.12) 0%, transparent 70%)' }}
        />
        <motion.div
          animate={{ opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut', delay: 4 }}
          style={{ position: 'absolute', bottom: -200, left: '40%', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(46,213,115,0.08) 0%, transparent 70%)' }}
        />
      </div>

      {/* ── HEADER ───────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        style={{
          position: 'relative', zIndex: 10,
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          padding: '16px 32px',
          display: 'flex', alignItems: 'center', gap: 14,
          background: 'rgba(8,11,20,0.8)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {[
            { icon: <Shield size={16}/>, color: '#ff4757' },
            { icon: <Zap size={16}/>,    color: '#a78bfa' },
            { icon: <Code size={16}/>,   color: '#38bdf8' },
          ].map((a, i) => (
            <motion.div
              key={i}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', delay: i * 0.1 + 0.2 }}
              style={{ color: a.color, filter: `drop-shadow(0 0 6px ${a.color}60)` }}
            >
              {a.icon}
            </motion.div>
          ))}
        </div>
        <h1 style={{ fontSize: 16, fontWeight: 700, margin: 0, letterSpacing: -0.3 }}>
          Multi-Agent Code Reviewer
        </h1>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <motion.button
            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={openHistory}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 12, color: 'rgba(255,255,255,0.6)',
              background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 20, padding: '6px 14px', cursor: 'pointer',
            }}
          >
            <History size={13}/> History
          </motion.button>
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.05)', padding: '4px 12px', borderRadius: 20, border: '1px solid rgba(255,255,255,0.08)' }}
          >
            5 Agents · Debate · Diff · GPT-4o
          </motion.span>
        </div>
      </motion.div>

      {/* ── MAIN ─────────────────────────────────────────────────────────────── */}
      <div style={{
        position: 'relative', zIndex: 1,
        maxWidth: 1400, margin: '0 auto', padding: '32px 24px',
        display: 'grid',
        gridTemplateColumns: (report || prReport) ? '480px 1fr' : '600px',
        justifyContent: (report || prReport) ? undefined : 'center',
        gap: 24,
      }}>

        {/* ── LEFT ───────────────────────────────────────────────────────────── */}
        <motion.div layout transition={{ type: 'spring', stiffness: 200, damping: 30 }}>

          {/* Tab switcher */}
          <motion.div {...fadeUp} style={{ display: 'flex', gap: 3, background: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: 4, marginBottom: 18, border: '1px solid rgba(255,255,255,0.06)' }}>
            {[
              { id: 'paste',  label: 'Paste',  icon: <Code size={13}/> },
              { id: 'upload', label: 'Upload', icon: <Upload size={13}/> },
              { id: 'github', label: 'GitHub', icon: <GitBranch size={13}/> },
              { id: 'pr',     label: 'PR',      icon: <GitPullRequest size={13}/> },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); setError(null) }}
                style={{
                  flex: 1, padding: '8px 0', borderRadius: 9, border: 'none', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  background: tab === t.id ? 'rgba(255,255,255,0.09)' : 'transparent',
                  color: tab === t.id ? '#f1f5f9' : 'rgba(255,255,255,0.35)',
                  fontSize: 13, fontWeight: tab === t.id ? 600 : 400,
                  transition: 'all 0.2s',
                  boxShadow: tab === t.id ? '0 1px 3px rgba(0,0,0,0.3)' : 'none',
                }}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </motion.div>

          {/* ── PASTE ──────────────────────────────────────────────────────────── */}
          <AnimatePresence mode="wait">
            {tab === 'paste' && (
              <motion.div key="paste" {...fadeIn}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.35)', letterSpacing: 0.8 }}>YOUR CODE</label>
                  <motion.button
                    whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                    onClick={() => setCode(SAMPLE_CODE)}
                    style={{ fontSize: 11, color: '#a78bfa', background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.25)', borderRadius: 8, padding: '5px 12px', cursor: 'pointer' }}
                  >
                    Load buggy sample
                  </motion.button>
                </div>
                <textarea
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  placeholder="Paste any code — Python, JavaScript, Java, Go..."
                  style={{
                    width: '100%', height: 340,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: 14, padding: 16, color: '#e2e8f0', fontSize: 13,
                    fontFamily: "'Fira Code', monospace", resize: 'none',
                    outline: 'none', lineHeight: 1.7, boxSizing: 'border-box',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={e => { e.target.style.borderColor = 'rgba(167,139,250,0.4)'; e.target.style.boxShadow = '0 0 0 3px rgba(167,139,250,0.08)' }}
                  onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.boxShadow = 'none' }}
                />
              </motion.div>
            )}

            {/* ── UPLOAD ─────────────────────────────────────────────────────────── */}
            {tab === 'upload' && (
              <motion.div key="upload" {...fadeIn}>
                <motion.div
                  onDrop={onDrop} onDragOver={onDragOver} onDragLeave={onDragLeave}
                  onClick={() => !file && fileInputRef.current?.click()}
                  animate={{ borderColor: dragging ? 'rgba(167,139,250,0.6)' : 'rgba(255,255,255,0.1)', background: dragging ? 'rgba(167,139,250,0.06)' : 'rgba(255,255,255,0.02)' }}
                  style={{ height: 260, borderRadius: 16, border: '2px dashed rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, cursor: file ? 'default' : 'pointer' }}
                >
                  {file ? (
                    <>
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300 }}
                        style={{ width: 60, height: 60, background: 'rgba(167,139,250,0.12)', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(167,139,250,0.2)' }}
                      >
                        <FileCode size={28} color="#a78bfa"/>
                      </motion.div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 15, fontWeight: 600, color: '#f1f5f9', marginBottom: 4 }}>{file.name}</div>
                        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>{(file.size / 1024).toFixed(1)} KB</div>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={e => { e.stopPropagation(); setFile(null) }}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#ff4757', background: 'rgba(255,71,87,0.08)', border: '1px solid rgba(255,71,87,0.2)', borderRadius: 8, padding: '6px 14px', cursor: 'pointer' }}
                      >
                        <X size={12}/> Remove
                      </motion.button>
                    </>
                  ) : (
                    <>
                      <motion.div
                        animate={{ y: dragging ? -8 : 0 }}
                        style={{ width: 56, height: 56, background: 'rgba(255,255,255,0.04)', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(255,255,255,0.08)' }}
                      >
                        <Upload size={24} color={dragging ? '#a78bfa' : 'rgba(255,255,255,0.3)'}/>
                      </motion.div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 14, fontWeight: 500, color: 'rgba(255,255,255,0.7)', marginBottom: 4 }}>
                          {dragging ? 'Release to drop' : 'Drag & drop your file'}
                        </div>
                        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>or click to browse</div>
                      </div>
                      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.2)', textAlign: 'center' }}>
                        {ALLOWED_EXTENSIONS.join(' · ')}
                      </div>
                    </>
                  )}
                </motion.div>
                <input ref={fileInputRef} type="file" accept={ALLOWED_EXTENSIONS.join(',')} onChange={e => handleFile(e.target.files[0])} style={{ display: 'none' }}/>
              </motion.div>
            )}

            {/* ── GITHUB ─────────────────────────────────────────────────────────── */}
            {tab === 'github' && (
              <motion.div key="github" {...fadeIn}>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.35)', letterSpacing: 0.8, display: 'block', marginBottom: 10 }}>GITHUB FILE URL</label>
                <div style={{ position: 'relative', marginBottom: 14 }}>
                  <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.25)' }}>
                    <Link size={15}/>
                  </div>
                  <input
                    value={githubUrl}
                    onChange={e => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/user/repo/blob/main/file.py"
                    style={{
                      width: '100%', padding: '13px 14px 13px 42px',
                      background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 12, color: '#e2e8f0', fontSize: 13,
                      fontFamily: "'Fira Code', monospace", outline: 'none', boxSizing: 'border-box',
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                    }}
                    onFocus={e => { e.target.style.borderColor = 'rgba(167,139,250,0.4)'; e.target.style.boxShadow = '0 0 0 3px rgba(167,139,250,0.08)' }}
                    onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.boxShadow = 'none' }}
                  />
                </div>
                <Glass style={{ padding: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.25)', marginBottom: 10, letterSpacing: 0.8 }}>EXAMPLE URLS</div>
                  {[
                    'https://github.com/psf/requests/blob/main/src/requests/api.py',
                    'https://github.com/pallets/flask/blob/main/src/flask/app.py',
                    'https://github.com/django/django/blob/main/django/db/models/query.py',
                  ].map(url => (
                    <motion.button
                      key={url} whileHover={{ x: 4 }}
                      onClick={() => setGithubUrl(url)}
                      style={{ display: 'block', width: '100%', textAlign: 'left', fontSize: 11, color: '#a78bfa', background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer', fontFamily: "'Fira Code', monospace", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {url}
                    </motion.button>
                  ))}
                </Glass>
              </motion.div>
            )}

            {/* ── PR REVIEW ──────────────────────────────────────────────────────── */}
            {tab === 'pr' && (
              <motion.div key="pr" {...fadeIn}>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.35)', letterSpacing: 0.8, display: 'block', marginBottom: 10 }}>GITHUB PULL REQUEST URL</label>
                <div style={{ position: 'relative', marginBottom: 14 }}>
                  <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.25)' }}>
                    <GitPullRequest size={15}/>
                  </div>
                  <input
                    value={prUrl}
                    onChange={e => setPrUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo/pull/42"
                    style={{
                      width: '100%', padding: '13px 14px 13px 42px',
                      background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 12, color: '#e2e8f0', fontSize: 13,
                      fontFamily: "'Fira Code', monospace", outline: 'none', boxSizing: 'border-box',
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                    }}
                    onFocus={e => { e.target.style.borderColor = 'rgba(167,139,250,0.4)'; e.target.style.boxShadow = '0 0 0 3px rgba(167,139,250,0.08)' }}
                    onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.boxShadow = 'none' }}
                  />
                </div>
                <Glass style={{ padding: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.25)', marginBottom: 10, letterSpacing: 0.8 }}>HOW IT WORKS</div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', lineHeight: 1.7 }}>
                    Paste any public GitHub Pull Request URL. We fetch only the <strong style={{ color: '#a78bfa' }}>changed lines</strong> across all files in the PR and run the full 5-agent review on each file separately.
                  </div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', marginTop: 10, lineHeight: 1.6 }}>
                    ⚠ Larger PRs may take 1-3 minutes since each file runs the complete agent and debate pipeline.
                  </div>
                </Glass>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── AGENT CARDS ────────────────────────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, margin: '16px 0' }}>
            {AGENTS.map((a, i) => (
              <AgentCard key={a.name} {...a} active={loading && step === 1}/>
            ))}
          </div>

          {/* Debate badge */}
          <motion.div
            {...fadeUp}
            style={{ background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 10, padding: '10px 14px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <motion.div animate={{ rotate: loading && step === 2 ? 360 : 0 }} transition={{ duration: 2, repeat: loading && step === 2 ? Infinity : 0, ease: 'linear' }}>
              <Brain size={14} color="#a78bfa"/>
            </motion.div>
            <span style={{ fontSize: 12, color: '#a78bfa' }}>
              <strong>Debate round enabled</strong> — agents argue before the orchestrator decides
            </span>
          </motion.div>

          {/* Submit button */}
          <motion.button
            whileHover={!loading && canSubmit ? { scale: 1.01, boxShadow: '0 8px 32px rgba(124,58,237,0.35)' } : {}}
            whileTap={!loading && canSubmit ? { scale: 0.98 } : {}}
            onClick={handleReview}
            disabled={loading || !canSubmit}
            style={{
              width: '100%', padding: '15px 0', borderRadius: 13, border: 'none',
              background: loading || !canSubmit
                ? 'rgba(255,255,255,0.06)'
                : 'linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)',
              color: loading || !canSubmit ? 'rgba(255,255,255,0.25)' : '#fff',
              fontSize: 15, fontWeight: 600, cursor: loading || !canSubmit ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              boxShadow: loading || !canSubmit ? 'none' : '0 4px 20px rgba(124,58,237,0.25)',
              transition: 'all 0.3s',
            }}
          >
            {loading ? (
              <>
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <Loader size={17}/>
                </motion.div>
                {STEPS.find(s => s.n === step)?.label || 'Running...'}
              </>
            ) : (
              <>
                <Brain size={17}/>
                {tab === 'pr' ? 'Review Pull Request' : 'Run Multi-Agent Review'}
              </>
            )}
          </motion.button>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                style={{ marginTop: 12, padding: 14, background: 'rgba(255,71,87,0.08)', borderRadius: 10, border: '1px solid rgba(255,71,87,0.2)', color: '#ff4757', fontSize: 13 }}
              >
                ⚠ {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Step progress */}
          <AnimatePresence>
            {loading && (
              <motion.div
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                style={{ marginTop: 14, padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}
              >
                {STEPS.map((s) => (
                  <div key={s.n} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: s.n < 3 ? 12 : 0 }}>
                    <div style={{ position: 'relative', width: 22, height: 22, flexShrink: 0 }}>
                      {step === s.n ? (
                        <motion.div
                          animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                          style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid rgba(167,139,250,0.2)', borderTopColor: '#a78bfa', position: 'absolute' }}
                        />
                      ) : (
                        <div style={{ width: 22, height: 22, borderRadius: '50%', background: step > s.n ? 'rgba(46,213,115,0.2)' : 'rgba(255,255,255,0.05)', border: `1px solid ${step > s.n ? 'rgba(46,213,115,0.4)' : 'rgba(255,255,255,0.1)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 }}>
                          {step > s.n ? '✓' : s.n}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: 12, color: step === s.n ? '#f1f5f9' : step > s.n ? 'rgba(46,213,115,0.8)' : 'rgba(255,255,255,0.25)' }}>
                      {s.label}
                    </span>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* ── RIGHT: SINGLE-FILE REPORT ──────────────────────────────────────── */}
        <AnimatePresence>
          {report && (
            <motion.div
              id="report-panel"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 28 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >

              {/* Export button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
                <motion.button
                  whileHover={{ scale: 1.04, boxShadow: '0 4px 20px rgba(124,58,237,0.3)' }}
                  whileTap={{ scale: 0.96 }}
                  onClick={exportPDF}
                  disabled={exporting}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '9px 18px', borderRadius: 10, border: 'none',
                    background: exporting
                      ? 'rgba(255,255,255,0.05)'
                      : 'linear-gradient(135deg, #7c3aed, #2563eb)',
                    color: exporting ? 'rgba(255,255,255,0.3)' : '#fff',
                    fontSize: 13, fontWeight: 600,
                    cursor: exporting ? 'not-allowed' : 'pointer',
                    boxShadow: exporting ? 'none' : '0 2px 12px rgba(124,58,237,0.25)',
                    transition: 'all 0.2s',
                  }}
                >
                  {exporting ? (
                    <>
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                        <Loader size={14}/>
                      </motion.div>
                      Generating PDF...
                    </>
                  ) : (
                    <>↓ Export Report as PDF</>
                  )}
                </motion.button>
              </div>

              {/* ── LIVE PATCHED CODE ─────────────────────────────────────────── */}
              {appliedFixes.size > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{ background: 'rgba(46,213,115,0.04)', borderRadius: 14, border: '1px solid rgba(46,213,115,0.2)', overflow: 'hidden' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid rgba(46,213,115,0.1)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <motion.div
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 0.4 }}
                        style={{ color: '#2ed573', filter: 'drop-shadow(0 0 6px rgba(46,213,115,0.5))' }}
                      >
                        <Code size={13}/>
                      </motion.div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#2ed573', letterSpacing: 0.8 }}>LIVE PATCHED CODE</span>
                      <span style={{ fontSize: 10, color: 'rgba(46,213,115,0.5)', background: 'rgba(46,213,115,0.08)', padding: '2px 8px', borderRadius: 10, border: '1px solid rgba(46,213,115,0.15)' }}>
                        {appliedFixes.size} fix{appliedFixes.size > 1 ? 'es' : ''} applied
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <motion.button
                        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={copyFixed}
                        style={{ fontSize: 11, color: copied ? '#2ed573' : 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.04)', border: `1px solid ${copied ? 'rgba(46,213,115,0.3)' : 'rgba(255,255,255,0.08)'}`, borderRadius: 8, padding: '5px 12px', cursor: 'pointer', transition: 'all 0.2s' }}
                      >
                        {copied ? '✓ Copied!' : 'Copy'}
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={() => { setAppliedFixes(new Set()); setFixedCode(report?.fixed_code || code) }}
                        style={{ fontSize: 11, color: '#ff4757', background: 'rgba(255,71,87,0.06)', border: '1px solid rgba(255,71,87,0.15)', borderRadius: 8, padding: '5px 12px', cursor: 'pointer' }}
                      >
                        Reset
                      </motion.button>
                    </div>
                  </div>
                  <textarea
                    value={fixedCode}
                    onChange={e => setFixedCode(e.target.value)}
                    style={{ width: '100%', minHeight: 220, maxHeight: 360, background: 'transparent', border: 'none', outline: 'none', padding: 16, color: 'rgba(255,255,255,0.75)', fontSize: 12, fontFamily: "'Fira Code', monospace", lineHeight: 1.7, resize: 'vertical', boxSizing: 'border-box' }}
                  />
                </motion.div>
              )}

              {/* Score card */}
              <Glass style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', letterSpacing: 1, marginBottom: 8 }}>OVERALL SCORE</div>
                    <AnimatedScore score={report.overall_score}/>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 }}
                      style={{ display: 'inline-block', background: 'rgba(255,255,255,0.05)', borderRadius: 20, padding: '5px 14px', border: '1px solid rgba(255,255,255,0.08)', marginBottom: 8 }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9' }}>{report.language_detected}</span>
                    </motion.div>
                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>{report.total_findings} findings</div>
                  </div>
                </div>
                <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden', marginBottom: 16 }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${report.overall_score}%` }}
                    transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
                    style={{ height: '100%', background: `linear-gradient(90deg, ${scoreColor}80, ${scoreColor})`, borderRadius: 99, boxShadow: `0 0 8px ${scoreColor}60` }}
                  />
                </div>
                <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.7, margin: 0 }}>{report.overall_summary}</p>
              </Glass>

              {/* Finding counts */}
              <motion.div variants={stagger} initial="initial" animate="animate" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
                {['critical','high','medium','low'].map(s => {
                  const cfg = SEVERITY_CONFIG[s]
                  return (
                    <motion.div key={s} variants={scaleIn}
                      whileHover={{ scale: 1.04, boxShadow: cfg.glow }}
                      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 12, padding: '12px', textAlign: 'center', transition: 'box-shadow 0.2s' }}
                    >
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.1 }}
                        style={{ fontSize: 28, fontWeight: 800, color: cfg.color, lineHeight: 1 }}>
                        {report[s]?.length || 0}
                      </motion.div>
                      <div style={{ fontSize: 9, fontWeight: 700, color: cfg.color, letterSpacing: 0.8, marginTop: 4 }}>{s.toUpperCase()}</div>
                    </motion.div>
                  )
                })}
              </motion.div>

              {/* Findings */}
              {['critical','high','medium','low'].map(severity => {
                const findings = report[severity] || []
                if (!findings.length) return null
                const cfg = SEVERITY_CONFIG[severity]
                return (
                  <motion.div key={severity} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: cfg.color, letterSpacing: 1, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {cfg.icon} {cfg.label} — {findings.length} finding{findings.length > 1 ? 's' : ''}
                    </div>
                    <motion.div variants={stagger} initial="initial" animate="animate">
                      {findings.map((f, i) => {
                        const key = `${severity}-${i}`
                        const agentCfg = AGENT_CONFIG[f.agent] || AGENT_CONFIG['Multiple Agents']
                        return (
                          <motion.div
                            key={key}
                            variants={fadeUp}
                            whileHover={{ y: -1 }}
                            style={{ background: 'rgba(255,255,255,0.025)', border: `1px solid ${cfg.border}`, borderRadius: 12, marginBottom: 8, overflow: 'hidden', transition: 'box-shadow 0.2s' }}
                          >
                            <button
                              onClick={() => toggle(key)}
                              style={{ width: '100%', padding: '12px 14px', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}
                            >
                              <span style={{ fontSize: 13 }}>{cfg.icon}</span>
                              <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: '#f1f5f9' }}>{f.title}</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: agentCfg.color, background: `rgba(${hexToRgb(agentCfg.color)},0.1)`, padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap', border: `1px solid rgba(${hexToRgb(agentCfg.color)},0.2)` }}>
                                {agentCfg.icon} {f.agent}
                              </span>
                              <motion.div animate={{ rotate: expanded[key] ? 180 : 0 }} transition={{ duration: 0.2 }}>
                                <ChevronDown size={14} color="rgba(255,255,255,0.3)"/>
                              </motion.div>
                            </button>

                            <AnimatePresence>
                              {expanded[key] && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                                  style={{ overflow: 'hidden' }}
                                >
                                  <div style={{ padding: '0 14px 14px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                                    {f.line_reference && (
                                      <div style={{ fontSize: 11, color: '#a78bfa', margin: '10px 0 8px', fontFamily: 'monospace' }}>
                                        📍 {f.line_reference}
                                      </div>
                                    )}
                                    <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.7, margin: '10px 0' }}>{f.description}</p>

                                    <CodeDiff before={f.code_before} after={f.code_after}/>

                                    {/* ── APPLY FIX BUTTON ───────────────────── */}
                                    {f.code_before && f.code_after && (
                                      <motion.button
                                        whileHover={{ scale: appliedFixes.has(key) ? 1 : 1.02 }}
                                        whileTap={{ scale: 0.97 }}
                                        onClick={() => applyFix(key, f.code_before, f.code_after)}
                                        disabled={appliedFixes.has(key)}
                                        style={{
                                          marginTop: 10, width: '100%', padding: '9px 0',
                                          borderRadius: 10, border: `1px solid ${appliedFixes.has(key) ? 'rgba(46,213,115,0.15)' : 'rgba(46,213,115,0.25)'}`,
                                          cursor: appliedFixes.has(key) ? 'not-allowed' : 'pointer',
                                          background: appliedFixes.has(key) ? 'rgba(46,213,115,0.08)' : 'rgba(46,213,115,0.12)',
                                          color: appliedFixes.has(key) ? 'rgba(46,213,115,0.5)' : '#2ed573',
                                          fontSize: 13, fontWeight: 600,
                                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                                          transition: 'all 0.2s',
                                        }}
                                      >
                                        {appliedFixes.has(key)
                                          ? <><span>✓</span> Fix applied</>
                                          : <><span>⚡</span> Apply this fix</>
                                        }
                                      </motion.button>
                                    )}

                                    <motion.div
                                      initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}
                                      style={{ background: 'rgba(46,213,115,0.05)', borderRadius: 10, padding: '10px 14px', borderLeft: '3px solid rgba(46,213,115,0.5)', marginTop: 12 }}
                                    >
                                      <div style={{ fontSize: 9, fontWeight: 700, color: '#2ed573', marginBottom: 5, letterSpacing: 0.8 }}>✓ FIX</div>
                                      <p style={{ fontSize: 12, color: 'rgba(46,213,115,0.8)', margin: 0, lineHeight: 1.6 }}>{f.suggestion}</p>
                                    </motion.div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.div>
                        )
                      })}
                    </motion.div>
                  </motion.div>
                )
              })}

              {/* ── GENERATED TEST CASES PANEL ────────────────────────────────── */}
              {(() => {
                const allFindings = [
                  ...(report.critical || []),
                  ...(report.high     || []),
                  ...(report.medium   || []),
                  ...(report.low      || []),
                ]
                const testFindings = allFindings.filter(f => f.agent === 'Test Generator')
                if (!testFindings.length) return null
                return (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{ background: 'rgba(46,213,115,0.04)', border: '1px solid rgba(46,213,115,0.2)', borderRadius: 14, overflow: 'hidden' }}
                  >
                    <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(46,213,115,0.1)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <TestTube size={14} color="#2ed573" style={{ filter: 'drop-shadow(0 0 6px rgba(46,213,115,0.5))' }}/>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#2ed573', letterSpacing: 0.8 }}>GENERATED TEST CASES</span>
                      <span style={{ fontSize: 10, color: 'rgba(46,213,115,0.5)', background: 'rgba(46,213,115,0.08)', padding: '2px 8px', borderRadius: 10, border: '1px solid rgba(46,213,115,0.15)' }}>
                        {testFindings.length} test suite{testFindings.length > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div style={{ padding: 14 }}>
                      {testFindings.map((f, i) => {
                        const key = `test-panel-${i}`
                        return (
                          <motion.div
                            key={key}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.08 }}
                            style={{ marginBottom: 10 }}
                          >
                            <button
                              onClick={() => toggle(key)}
                              style={{ width: '100%', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(46,213,115,0.15)', borderRadius: 10, padding: '10px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}
                            >
                              <TestTube size={13} color="#2ed573"/>
                              <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: '#f1f5f9' }}>{f.title}</span>
                              <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)' }}>{f.line_reference || ''}</span>
                              <motion.div animate={{ rotate: expanded[key] ? 180 : 0 }} transition={{ duration: 0.2 }}>
                                <ChevronDown size={13} color="rgba(255,255,255,0.25)"/>
                              </motion.div>
                            </button>
                            <AnimatePresence>
                              {expanded[key] && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.22 }}
                                  style={{ overflow: 'hidden' }}
                                >
                                  <div style={{ padding: '12px 4px 4px' }}>
                                    <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, margin: '0 0 10px' }}>{f.description}</p>
                                    {f.code_after && (
                                      <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(46,213,115,0.2)' }}>
                                        <div style={{ fontSize: 9, fontWeight: 700, color: '#2ed573', background: 'rgba(46,213,115,0.08)', padding: '5px 12px', letterSpacing: 1 }}>
                                          ✓ GENERATED TEST CODE
                                        </div>
                                        <pre style={{ margin: 0, padding: '12px 14px', background: 'rgba(46,213,115,0.03)', color: '#86efac', fontSize: 12, fontFamily: "'Fira Code', monospace", overflowX: 'auto', lineHeight: 1.7, whiteSpace: 'pre-wrap', maxHeight: 320, overflowY: 'auto' }}>
                                          {f.code_after}
                                        </pre>
                                      </div>
                                    )}
                                    {f.code_before && (
                                      <div style={{ marginTop: 8, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(255,71,87,0.15)' }}>
                                        <div style={{ fontSize: 9, fontWeight: 700, color: '#ff4757', background: 'rgba(255,71,87,0.06)', padding: '5px 12px', letterSpacing: 1 }}>
                                          UNTESTED FUNCTION
                                        </div>
                                        <pre style={{ margin: 0, padding: '12px 14px', background: 'rgba(255,71,87,0.03)', color: '#fca5a5', fontSize: 12, fontFamily: "'Fira Code', monospace", overflowX: 'auto', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                                          {f.code_before}
                                        </pre>
                                      </div>
                                    )}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.div>
                        )
                      })}
                    </div>
                  </motion.div>
                )
              })()}

              {/* Debate round */}
              {report.debate_rounds?.length > 0 && (
                <Glass style={{ padding: 18, border: '1px solid rgba(124,58,237,0.2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                    <motion.div animate={{ rotate: [0, 360] }} transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}>
                      <Brain size={14} color="#a78bfa"/>
                    </motion.div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#a78bfa', letterSpacing: 0.8 }}>AGENT DEBATE ROUND</span>
                  </div>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', lineHeight: 1.7, margin: '0 0 14px' }}>{report.debate_summary}</p>
                  {report.debate_rounds.map((d, i) => {
                    const agentCfg = AGENT_CONFIG[d.agent_name] || AGENT_CONFIG['Multiple Agents']
                    const key = `debate-${i}`
                    return (
                      <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                        style={{ background: 'rgba(255,255,255,0.02)', borderRadius: 10, padding: 12, marginBottom: 8, border: '1px solid rgba(255,255,255,0.05)' }}
                      >
                        <button onClick={() => toggle(key)} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, padding: 0 }}>
                          <span style={{ color: agentCfg.color, filter: `drop-shadow(0 0 4px ${agentCfg.glow})` }}>{agentCfg.icon}</span>
                          <span style={{ fontSize: 12, fontWeight: 600, color: agentCfg.color, flex: 1, textAlign: 'left' }}>{d.agent_name}</span>
                          <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)' }}>
                            {d.disagrees_with?.length || 0} disputes · {d.agrees_with?.length || 0} agreements
                          </span>
                          <motion.div animate={{ rotate: expanded[key] ? 180 : 0 }} transition={{ duration: 0.2 }}>
                            <ChevronDown size={12} color="rgba(255,255,255,0.25)"/>
                          </motion.div>
                        </button>

                        <AnimatePresence>
                          {expanded[key] && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
                              <div style={{ marginTop: 12 }}>
                                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '0 0 10px', lineHeight: 1.6 }}>{d.debate_comment}</p>
                                {d.disagrees_with?.length > 0 && (
                                  <div style={{ marginBottom: 8 }}>
                                    <div style={{ fontSize: 9, fontWeight: 700, color: '#ff8c42', marginBottom: 6, letterSpacing: 0.8 }}>DISPUTES</div>
                                    {d.disagrees_with.map((dis, j) => (
                                      <div key={j} style={{ fontSize: 11, color: '#ff8c42', background: 'rgba(255,140,66,0.06)', borderRadius: 8, padding: '6px 10px', marginBottom: 4, border: '1px solid rgba(255,140,66,0.15)' }}>
                                        ✗ <strong>{typeof dis === 'object' ? dis.finding : dis}</strong>
                                        {typeof dis === 'object' && dis.reason && <span style={{ color: 'rgba(255,140,66,0.7)' }}> — {dis.reason}</span>}
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {d.agrees_with?.length > 0 && (
                                  <div style={{ marginBottom: 8 }}>
                                    <div style={{ fontSize: 9, fontWeight: 700, color: '#2ed573', marginBottom: 6, letterSpacing: 0.8 }}>AGREEMENTS</div>
                                    {d.agrees_with.map((a, j) => (
                                      <div key={j} style={{ fontSize: 11, color: '#2ed573', background: 'rgba(46,213,115,0.05)', borderRadius: 8, padding: '5px 10px', marginBottom: 4, border: '1px solid rgba(46,213,115,0.15)' }}>
                                        ✓ {a}
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {d.new_findings?.length > 0 && (
                                  <div>
                                    <div style={{ fontSize: 9, fontWeight: 700, color: '#818cf8', marginBottom: 6, letterSpacing: 0.8 }}>NEW FROM DEBATE</div>
                                    {d.new_findings.map((nf, j) => (
                                      <div key={j} style={{ fontSize: 11, color: '#a5b4fc', background: 'rgba(129,140,248,0.06)', borderRadius: 8, padding: '5px 10px', marginBottom: 4, border: '1px solid rgba(129,140,248,0.15)' }}>
                                        [{nf.severity?.toUpperCase()}] {nf.title}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    )
                  })}
                </Glass>
              )}

              {/* Individual agent reviews */}
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.25)', letterSpacing: 1, marginBottom: 10 }}>INDIVIDUAL AGENT REVIEWS</div>
                {report.agent_reviews?.map((review, idx) => {
                  const agentCfg = AGENT_CONFIG[review.agent_name] || AGENT_CONFIG['Multiple Agents']
                  const key = `agent-${review.agent_name}`
                  return (
                    <motion.div
                      key={key}
                      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.08 }}
                      style={{ background: 'rgba(255,255,255,0.025)', borderRadius: 12, marginBottom: 6, border: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden' }}
                    >
                      <button onClick={() => toggle(key)} style={{ width: '100%', padding: '11px 14px', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ color: agentCfg.color, filter: `drop-shadow(0 0 4px ${agentCfg.glow})` }}>{agentCfg.icon}</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9', flex: 1, textAlign: 'left' }}>{review.agent_name}</span>
                        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)' }}>{review.findings.length} findings</span>
                        <motion.div animate={{ rotate: expanded[key] ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown size={13} color="rgba(255,255,255,0.25)"/>
                        </motion.div>
                      </button>
                      <AnimatePresence>
                        {expanded[key] && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
                            <div style={{ padding: '0 14px 14px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', lineHeight: 1.7, margin: '12px 0 0' }}>{review.summary}</p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )
                })}
              </div>

              {/* Fixed code */}
              {report.fixed_code && (
                <Glass style={{ border: '1px solid rgba(46,213,115,0.15)', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ color: '#2ed573', filter: 'drop-shadow(0 0 6px rgba(46,213,115,0.5))' }}>
                        <Code size={13}/>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#2ed573', letterSpacing: 0.8 }}>FULLY FIXED CODE</span>
                    </div>
                    <motion.button
                      whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                      onClick={copyFixed}
                      style={{ fontSize: 11, color: copied ? '#2ed573' : 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.04)', border: `1px solid ${copied ? 'rgba(46,213,115,0.3)' : 'rgba(255,255,255,0.08)'}`, borderRadius: 8, padding: '5px 12px', cursor: 'pointer', transition: 'all 0.2s' }}
                    >
                      {copied ? '✓ Copied!' : 'Copy'}
                    </motion.button>
                  </div>
                  <pre style={{ margin: 0, padding: 16, color: 'rgba(255,255,255,0.7)', fontSize: 12, fontFamily: "'Fira Code', monospace", overflowX: 'auto', lineHeight: 1.7, maxHeight: 380, overflowY: 'auto', whiteSpace: 'pre-wrap' }}>
                    {report.fixed_code}
                  </pre>
                </Glass>
              )}

            </motion.div>
          )}
        </AnimatePresence>

        {/* ── RIGHT: PR REPORT ───────────────────────────────────────────────── */}
        <AnimatePresence>
          {prReport && (
            <motion.div
              id="report-panel"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 28 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              {/* Export button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
                <motion.button
                  whileHover={{ scale: 1.04, boxShadow: '0 4px 20px rgba(124,58,237,0.3)' }}
                  whileTap={{ scale: 0.96 }}
                  onClick={exportPDF}
                  disabled={exporting}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '9px 18px', borderRadius: 10, border: 'none',
                    background: exporting ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, #7c3aed, #2563eb)',
                    color: exporting ? 'rgba(255,255,255,0.3)' : '#fff',
                    fontSize: 13, fontWeight: 600,
                    cursor: exporting ? 'not-allowed' : 'pointer',
                    boxShadow: exporting ? 'none' : '0 2px 12px rgba(124,58,237,0.25)',
                    transition: 'all 0.2s',
                  }}
                >
                  {exporting ? (
                    <>
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                        <Loader size={14}/>
                      </motion.div>
                      Generating PDF...
                    </>
                  ) : (<>↓ Export Report as PDF</>)}
                </motion.button>
              </div>

              {/* PR header card */}
              <Glass style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <GitPullRequest size={16} color="#a78bfa"/>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#a78bfa', letterSpacing: 0.8 }}>
                    {prReport.owner}/{prReport.repo} #{prReport.pr_number}
                  </span>
                </div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', marginBottom: 6 }}>{prReport.pr_title}</h2>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 16 }}>
                  by <strong style={{ color: 'rgba(255,255,255,0.6)' }}>{prReport.pr_author}</strong>
                  {' '}· <span style={{ fontFamily: 'monospace' }}>{prReport.head_branch}</span> → <span style={{ fontFamily: 'monospace' }}>{prReport.base_branch}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', letterSpacing: 1, marginBottom: 8 }}>AVERAGE SCORE</div>
                    <AnimatedScore score={prReport.average_score}/>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9', marginBottom: 4 }}>{prReport.files_reviewed} files reviewed</div>
                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>{prReport.total_findings} total findings</div>
                  </div>
                </div>

                <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden', marginBottom: 14 }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${prReport.average_score}%` }}
                    transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
                    style={{ height: '100%', background: `linear-gradient(90deg, ${prScoreColor}80, ${prScoreColor})`, borderRadius: 99, boxShadow: `0 0 8px ${prScoreColor}60` }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <span style={{ fontSize: 11, color: '#ff4757', background: 'rgba(255,71,87,0.08)', padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(255,71,87,0.2)' }}>
                    {prReport.total_critical} critical
                  </span>
                  <span style={{ fontSize: 11, color: '#ff8c42', background: 'rgba(255,140,66,0.08)', padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(255,140,66,0.2)' }}>
                    {prReport.total_high} high
                  </span>
                </div>
              </Glass>

              {/* Per-file reports */}
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.25)', letterSpacing: 1, marginBottom: 10 }}>FILES CHANGED</div>
                {prReport.file_reports.map((fr, idx) => {
                  const fileKey = `pr-file-${idx}`
                  const fScoreColor = fr.report.overall_score >= 80 ? '#2ed573' : fr.report.overall_score >= 60 ? '#ffd32a' : fr.report.overall_score >= 40 ? '#ff8c42' : '#ff4757'
                  return (
                    <motion.div
                      key={fileKey}
                      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.08 }}
                      style={{ background: 'rgba(255,255,255,0.025)', borderRadius: 14, marginBottom: 10, border: '1px solid rgba(255,255,255,0.07)', overflow: 'hidden' }}
                    >
                      <button
                        onClick={() => setExpandedFile(expandedFile === fileKey ? null : fileKey)}
                        style={{ width: '100%', padding: '14px 16px', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}
                      >
                        <div style={{
                          width: 38, height: 38, borderRadius: 10, flexShrink: 0,
                          background: `${fScoreColor}15`, border: `1px solid ${fScoreColor}30`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 13, fontWeight: 800, color: fScoreColor,
                        }}>
                          {fr.report.overall_score}
                        </div>
                        <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: 'monospace' }}>
                            {fr.filename}
                          </div>
                          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 3 }}>
                            <span style={{ color: '#2ed573' }}>+{fr.additions}</span>{' '}
                            <span style={{ color: '#ff4757' }}>-{fr.deletions}</span>
                            {' '}· {fr.report.total_findings} findings
                          </div>
                        </div>
                        <motion.div animate={{ rotate: expandedFile === fileKey ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown size={16} color="rgba(255,255,255,0.3)"/>
                        </motion.div>
                      </button>

                      <AnimatePresence>
                        {expandedFile === fileKey && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            style={{ overflow: 'hidden' }}
                          >
                            <div style={{ padding: '0 16px 16px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', lineHeight: 1.7, margin: '12px 0' }}>
                                {fr.report.overall_summary}
                              </p>

                              {['critical','high','medium','low'].map(severity => {
                                const findings = fr.report[severity] || []
                                if (!findings.length) return null
                                const cfg = SEVERITY_CONFIG[severity]
                                return (
                                  <div key={severity} style={{ marginBottom: 10 }}>
                                    <div style={{ fontSize: 9, fontWeight: 700, color: cfg.color, letterSpacing: 0.8, marginBottom: 6 }}>
                                      {cfg.icon} {cfg.label} ({findings.length})
                                    </div>
                                    {findings.map((f, fi) => {
                                      const findingKey = `${fileKey}-${severity}-${fi}`
                                      const agentCfg = AGENT_CONFIG[f.agent] || AGENT_CONFIG['Multiple Agents']
                                      return (
                                        <div key={findingKey} style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${cfg.border}`, borderRadius: 10, marginBottom: 6, overflow: 'hidden' }}>
                                          <button
                                            onClick={() => toggle(findingKey)}
                                            style={{ width: '100%', padding: '10px 12px', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left' }}
                                          >
                                            <span style={{ fontSize: 11, flex: 1, color: '#f1f5f9', fontWeight: 500 }}>{f.title}</span>
                                            <span style={{ fontSize: 9, color: agentCfg.color, background: `rgba(${hexToRgb(agentCfg.color)},0.1)`, padding: '2px 7px', borderRadius: 16 }}>{f.agent}</span>
                                            <motion.div animate={{ rotate: expanded[findingKey] ? 180 : 0 }} transition={{ duration: 0.2 }}>
                                              <ChevronDown size={11} color="rgba(255,255,255,0.25)"/>
                                            </motion.div>
                                          </button>
                                          <AnimatePresence>
                                            {expanded[findingKey] && (
                                              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
                                                <div style={{ padding: '0 12px 12px' }}>
                                                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', lineHeight: 1.6, margin: '4px 0 8px' }}>{f.description}</p>
                                                  <CodeDiff before={f.code_before} after={f.code_after}/>
                                                  <div style={{ background: 'rgba(46,213,115,0.05)', borderRadius: 8, padding: '8px 10px', borderLeft: '3px solid rgba(46,213,115,0.5)', marginTop: 8 }}>
                                                    <div style={{ fontSize: 8, fontWeight: 700, color: '#2ed573', marginBottom: 3, letterSpacing: 0.8 }}>✓ FIX</div>
                                                    <p style={{ fontSize: 11, color: 'rgba(46,213,115,0.8)', margin: 0, lineHeight: 1.5 }}>{f.suggestion}</p>
                                                  </div>
                                                </div>
                                              </motion.div>
                                            )}
                                          </AnimatePresence>
                                        </div>
                                      )
                                    })}
                                  </div>
                                )
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── HISTORY PANEL ──────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowHistory(false)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(4px)', zIndex: 100,
              display: 'flex', justifyContent: 'flex-end',
            }}
          >
            <motion.div
              initial={{ x: 420 }}
              animate={{ x: 0 }}
              exit={{ x: 420 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              onClick={e => e.stopPropagation()}
              style={{
                width: 420, height: '100%', background: '#0d1120',
                borderLeft: '1px solid rgba(255,255,255,0.08)',
                display: 'flex', flexDirection: 'column',
                boxShadow: '-20px 0 60px rgba(0,0,0,0.5)',
              }}
            >
              {/* Header */}
              <div style={{ padding: '20px 20px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <History size={16} color="#a78bfa"/>
                    <span style={{ fontSize: 15, fontWeight: 700 }}>Review History</span>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                    onClick={() => setShowHistory(false)}
                    style={{ background: 'rgba(255,255,255,0.05)', border: 'none', borderRadius: 8, padding: 6, cursor: 'pointer', color: 'rgba(255,255,255,0.5)' }}
                  >
                    <X size={16}/>
                  </motion.button>
                </div>

                {/* Stats */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1, background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)', borderRadius: 10, padding: '10px 12px' }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#a78bfa' }}>{historyStats.total_reviews}</div>
                    <div style={{ fontSize: 10, color: 'rgba(167,139,250,0.6)', letterSpacing: 0.5 }}>TOTAL REVIEWS</div>
                  </div>
                  <div style={{ flex: 1, background: 'rgba(46,213,115,0.08)', border: '1px solid rgba(46,213,115,0.2)', borderRadius: 10, padding: '10px 12px' }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#2ed573' }}>{historyStats.average_score}</div>
                    <div style={{ fontSize: 10, color: 'rgba(46,213,115,0.6)', letterSpacing: 0.5 }}>AVG SCORE</div>
                  </div>
                </div>
              </div>

              {/* List */}
              <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
                {loadingHistory ? (
                  <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                    <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                      <Loader size={20} color="rgba(255,255,255,0.3)"/>
                    </motion.div>
                  </div>
                ) : history.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 40, color: 'rgba(255,255,255,0.25)', fontSize: 13 }}>
                    No reviews yet. Run your first review to see it here.
                  </div>
                ) : (
                  history.map((h, i) => {
                    const hScoreColor = h.overall_score >= 80 ? '#2ed573' : h.overall_score >= 60 ? '#ffd32a' : h.overall_score >= 40 ? '#ff8c42' : '#ff4757'
                    const sourceIcon = h.source_type === 'upload' ? <FileCode size={12}/> : h.source_type === 'github' ? <GitBranch size={12}/> : h.source_type === 'pr' ? <GitPullRequest size={12}/> : <Code size={12}/>
                    const timeAgo = (() => {
                      const diff = (Date.now() - new Date(h.created_at + 'Z').getTime()) / 1000
                      if (diff < 60) return 'just now'
                      if (diff < 3600) return `${Math.floor(diff/60)}m ago`
                      if (diff < 86400) return `${Math.floor(diff/3600)}h ago`
                      return `${Math.floor(diff/86400)}d ago`
                    })()
                    return (
                      <motion.div
                        key={h.id}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.03 }}
                        whileHover={{ x: -2 }}
                        onClick={() => loadReviewFromHistory(h.id)}
                        style={{
                          background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)',
                          borderRadius: 12, padding: 14, marginBottom: 8, cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <div style={{
                            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                            background: `${hScoreColor}15`, border: `1px solid ${hScoreColor}30`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 13, fontWeight: 800, color: hScoreColor,
                          }}>
                            {h.overall_score}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {h.source_name || h.language || 'Pasted code'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 2 }}>
                              {sourceIcon} {h.language} · <Clock size={10}/> {timeAgo}
                            </div>
                          </div>
                          <motion.button
                            whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.9 }}
                            onClick={(e) => deleteFromHistory(h.id, e)}
                            style={{ background: 'rgba(255,71,87,0.08)', border: '1px solid rgba(255,71,87,0.15)', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#ff4757', flexShrink: 0 }}
                          >
                            <Trash2 size={12}/>
                          </motion.button>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {h.critical_count > 0 && <span style={{ fontSize: 10, color: '#ff4757', background: 'rgba(255,71,87,0.1)', padding: '2px 7px', borderRadius: 8 }}>{h.critical_count} crit</span>}
                          {h.high_count > 0 && <span style={{ fontSize: 10, color: '#ff8c42', background: 'rgba(255,140,66,0.1)', padding: '2px 7px', borderRadius: 8 }}>{h.high_count} high</span>}
                          {h.medium_count > 0 && <span style={{ fontSize: 10, color: '#ffd32a', background: 'rgba(255,211,42,0.1)', padding: '2px 7px', borderRadius: 8 }}>{h.medium_count} med</span>}
                          {h.low_count > 0 && <span style={{ fontSize: 10, color: '#2ed573', background: 'rgba(46,213,115,0.1)', padding: '2px 7px', borderRadius: 8 }}>{h.low_count} low</span>}
                        </div>
                      </motion.div>
                    )
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Fira+Code:wght@400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
        ::placeholder { color: rgba(255,255,255,0.2) !important; }
        input, textarea { color-scheme: dark; }
      `}</style>
    </div>
  )
}
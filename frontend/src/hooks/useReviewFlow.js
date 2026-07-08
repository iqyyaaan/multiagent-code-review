import { useCallback, useRef, useState } from 'react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import api from '../api/client'

export const ALLOWED_EXTENSIONS = ['.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.go', '.rs', '.cpp', '.c', '.cs', '.rb', '.php', '.swift', '.kt', '.sql']

export const SAMPLE_CODE = `import sqlite3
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

export function useReviewFlow() {
  const [tab, setTab] = useState('paste')
  const [code, setCode] = useState('')
  const [file, setFile] = useState(null)
  const [githubUrl, setGithubUrl] = useState('')
  const [prUrl, setPrUrl] = useState('')
  const [prReport, setPrReport] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState(null)
  const [error, setError] = useState(null)
  const [step, setStep] = useState(0)
  const [copied, setCopied] = useState(false)
  const [fixedCode, setFixedCode] = useState('')
  const [appliedFixes, setAppliedFixes] = useState(new Set())
  const [exporting, setExporting] = useState(false)
  const fileInputRef = useRef(null)

  const handleFile = useCallback((f) => {
    if (!f) return
    const ext = '.' + f.name.split('.').pop().toLowerCase()
    if (!ALLOWED_EXTENSIONS.includes(ext)) { setError(`File type '${ext}' not supported.`); return }
    setFile(f); setError(null)
  }, [])

  const onDrop = useCallback((e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]) }, [handleFile])
  const onDragOver = (e) => { e.preventDefault(); setDragging(true) }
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

  function resetFixes() {
    setAppliedFixes(new Set())
    setFixedCode(report?.fixed_code || code)
  }

  async function exportPDF() {
    setExporting(true)
    try {
      const reportEl = document.getElementById('report-panel')
      if (!reportEl) return

      const canvas = await html2canvas(reportEl, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
        windowWidth: reportEl.scrollWidth,
        windowHeight: reportEl.scrollHeight,
      })

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const imgWidth = pageWidth
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      let heightLeft = imgHeight
      let position = 0

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      while (heightLeft > 0) {
        position -= pageHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      const filename = `code-review-${(report?.language_detected || 'pr-report').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`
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
        res = await api.post('/review/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        setReport(res.data)
        setFixedCode(res.data.fixed_code || code || '')
      } else if (tab === 'github') {
        if (!githubUrl.trim()) { setLoading(false); return }
        res = await api.post('/review/github', { url: githubUrl })
        setReport(res.data)
        setFixedCode(res.data.fixed_code || code || '')
      } else if (tab === 'pr') {
        if (!prUrl.trim()) { setLoading(false); return }
        res = await api.post('/review/pr', { url: prUrl })
        setPrReport(res.data)
      } else {
        if (!code.trim()) { setLoading(false); return }
        res = await api.post('/review', { code })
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

  const canSubmit = tab === 'paste' ? !!code.trim()
    : tab === 'upload' ? !!file
    : tab === 'github' ? !!githubUrl.trim()
    : !!prUrl.trim()

  return {
    tab, setTab, code, setCode, file, setFile, githubUrl, setGithubUrl, prUrl, setPrUrl,
    prReport, setPrReport, dragging, loading, report, setReport, error, setError, step,
    copied, fixedCode, setFixedCode, appliedFixes, exporting, fileInputRef,
    handleFile, onDrop, onDragOver, onDragLeave, copyFixed, applyFix, resetFixes,
    exportPDF, handleReview, canSubmit,
  }
}

import { Fragment, useEffect, useState } from 'react'
import { Code2, FileCode, GitBranch, GitPullRequest, Trash2, History as HistoryIcon, X } from 'lucide-react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import { Card, CardBody } from '../../components/ui/Card'
import { Table, THead, TH, TBody, TR, TD } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import Spinner from '../../components/ui/Spinner'
import ReportView from '../../components/review/ReportView'
import { scoreColor } from '../../components/review/reviewConfig'

const SOURCE_ICON = { upload: FileCode, github: GitBranch, pr: GitPullRequest, paste: Code2 }

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

// A minimal flow-shaped object so ReportView's export/copy/apply-fix actions work for a
// historical (read-only) report — only the fields ReportView actually reads are provided.
function readOnlyFlow(report) {
  return {
    appliedFixes: new Set(),
    fixedCode: report.fixed_code || '',
    setFixedCode: () => {},
    copied: false,
    copyFixed: () => navigator.clipboard.writeText(report.fixed_code || ''),
    resetFixes: () => {},
    applyFix: () => {},
    exportPDF: () => {},
    exporting: false,
  }
}

export default function History() {
  const [history, setHistory] = useState([])
  const [stats, setStats] = useState({ total_reviews: 0, average_score: 0 })
  const [loading, setLoading] = useState(true)
  const [openId, setOpenId] = useState(null)
  const [openReport, setOpenReport] = useState(null)
  const [loadingReport, setLoadingReport] = useState(false)

  useEffect(() => {
    api.get('/history')
      .then(res => { setHistory(res.data.reviews); setStats(res.data.stats) })
      .finally(() => setLoading(false))
  }, [])

  async function openRow(id) {
    if (openId === id) { setOpenId(null); setOpenReport(null); return }
    setOpenId(id)
    setLoadingReport(true)
    try {
      const res = await api.get(`/history/${id}`)
      setOpenReport(res.data)
    } finally {
      setLoadingReport(false)
    }
  }

  async function deleteRow(id, e) {
    e.stopPropagation()
    await api.delete(`/history/${id}`)
    setHistory(prev => prev.filter(h => h.id !== id))
    if (openId === id) { setOpenId(null); setOpenReport(null) }
  }

  return (
    <div>
      <PageHeader title="Review history" description="Every review you've run, all in one place" />
      <div className="p-8 space-y-5">
        <div className="grid grid-cols-2 gap-4 max-w-md">
          <Card>
            <CardBody>
              <div className="text-2xl font-bold text-ink-900">{stats.total_reviews}</div>
              <div className="text-xs text-ink-400 mt-1">Total reviews</div>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <div className="text-2xl font-bold text-ink-900">{stats.average_score}</div>
              <div className="text-xs text-ink-400 mt-1">Average score</div>
            </CardBody>
          </Card>
        </div>

        <Card>
          {loading ? (
            <div className="flex justify-center py-16"><Spinner size={22} /></div>
          ) : history.length === 0 ? (
            <EmptyState
              icon={HistoryIcon}
              title="No reviews yet"
              description="Run your first review to see it show up here."
            />
          ) : (
            <Table>
              <THead>
                <TH>Score</TH>
                <TH>Source</TH>
                <TH>Language</TH>
                <TH>Findings</TH>
                <TH>Date</TH>
                <TH></TH>
              </THead>
              <TBody>
                {history.map(h => {
                  const Icon = SOURCE_ICON[h.source_type] || Code2
                  const isOpen = openId === h.id
                  return (
                    <Fragment key={h.id}>
                      <TR
                        onClick={() => openRow(h.id)}
                        className="cursor-pointer hover:bg-ink-50/60"
                      >
                        <TD>
                          <span className={`font-bold text-base ${scoreColor(h.overall_score)}`}>{h.overall_score}</span>
                        </TD>
                        <TD>
                          <div className="flex items-center gap-1.5 text-ink-900 font-medium">
                            <Icon size={13} className="text-ink-400" />
                            <span className="truncate max-w-[220px]">{h.source_name || 'Pasted code'}</span>
                          </div>
                        </TD>
                        <TD>{h.language}</TD>
                        <TD>
                          <div className="flex gap-1.5">
                            {h.critical_count > 0 && <Badge severity="critical">{h.critical_count}</Badge>}
                            {h.high_count > 0 && <Badge severity="high">{h.high_count}</Badge>}
                            {h.medium_count > 0 && <Badge severity="medium">{h.medium_count}</Badge>}
                            {h.low_count > 0 && <Badge severity="low">{h.low_count}</Badge>}
                          </div>
                        </TD>
                        <TD className="text-ink-400">{timeAgo(h.created_at)}</TD>
                        <TD>
                          <button
                            type="button"
                            onClick={(e) => deleteRow(h.id, e)}
                            className="p-1.5 rounded-lg text-ink-300 hover:text-critical hover:bg-critical-bg transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </TD>
                      </TR>
                      {isOpen && (
                        <tr>
                          <td colSpan={6} className="bg-ink-50/50 px-4 py-5">
                            <div className="flex justify-end mb-2">
                              <button onClick={() => { setOpenId(null); setOpenReport(null) }} className="text-ink-400 hover:text-ink-700 cursor-pointer">
                                <X size={16} />
                              </button>
                            </div>
                            {loadingReport ? (
                              <div className="flex justify-center py-10"><Spinner size={20} /></div>
                            ) : openReport ? (
                              <ReportView report={openReport} flow={readOnlyFlow(openReport)} />
                            ) : null}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </TBody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  )
}

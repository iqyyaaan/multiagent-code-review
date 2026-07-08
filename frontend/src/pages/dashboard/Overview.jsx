import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, LabelList, ResponsiveContainer, AreaChart, Area, CartesianGrid } from 'recharts'
import { SquarePlus, TrendingUp, Sparkles, ArrowRight, Code2, FileCode, GitBranch, GitPullRequest } from 'lucide-react'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Spinner from '../../components/ui/Spinner'
import { scoreColor } from '../../components/review/reviewConfig'

const SEVERITY_BARS = [
  { key: 'critical_count', label: 'Critical', color: '#FF5C38' },
  { key: 'high_count', label: 'High', color: '#FFB454' },
  { key: 'medium_count', label: 'Medium', color: '#F5D742' },
  { key: 'low_count', label: 'Low', color: '#7BE07B' },
]

const SOURCE_ICON = { upload: FileCode, github: GitBranch, pr: GitPullRequest, paste: Code2 }

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface border border-ink-200 text-ink-900 text-xs rounded-lg px-2.5 py-1.5 shadow-lg">
      <div className="font-semibold">{label}</div>
      <div>{payload[0].value}</div>
    </div>
  )
}

export default function Overview() {
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ total_reviews: 0, average_score: 0 })
  const [thisWeekCount, setThisWeekCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/history')
      .then(res => {
        setHistory(res.data.reviews)
        setStats(res.data.stats)
        const weekAgo = Date.now() - 7 * 86400 * 1000
        setThisWeekCount(res.data.reviews.filter(h => new Date(h.created_at).getTime() > weekAgo).length)
      })
      .finally(() => setLoading(false))
  }, [])

  const severityTotals = useMemo(() => (
    SEVERITY_BARS.map(s => ({
      name: s.label,
      value: history.reduce((sum, h) => sum + (h[s.key] || 0), 0),
      color: s.color,
    }))
  ), [history])

  const scoreTrend = useMemo(() => (
    [...history].slice(0, 10).reverse().map((h, i) => ({
      name: `#${i + 1}`,
      score: h.overall_score,
    }))
  ), [history])

  if (loading) {
    return <div className="flex justify-center items-center h-96"><Spinner size={24} /></div>
  }

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Your code review activity at a glance"
        actions={
          <Link to="/dashboard/review">
            <Button size="sm"><SquarePlus size={14} /> New review</Button>
          </Link>
        }
      />

      <div className="p-8 space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardBody>
              <div className="text-xs text-ink-400 mb-2">Total reviews</div>
              <div className="text-3xl font-bold text-ink-900">{stats.total_reviews}</div>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <div className="text-xs text-ink-400 mb-2">Average score</div>
              <div className={`text-3xl font-bold ${scoreColor(stats.average_score)}`}>{stats.average_score}</div>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <div className="text-xs text-ink-400 mb-2">This week</div>
              <div className="text-3xl font-bold text-ink-900">{thisWeekCount}</div>
            </CardBody>
          </Card>
        </div>

        {history.length === 0 ? (
          <Card>
            <EmptyState
              icon={Sparkles}
              title="No reviews yet"
              description="Run your first multi-agent code review to see your stats and trends here."
              action={
                <Link to="/dashboard/review">
                  <Button size="sm">Run your first review <ArrowRight size={14} /></Button>
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Findings by severity</CardTitle>
              </CardHeader>
              <CardBody style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityTotals} layout="vertical" margin={{ left: 8, right: 24 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={64} tick={{ fontSize: 12, fill: '#8A8F98' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: '#14171C' }} />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={18}>
                      {severityTotals.map((s) => <Cell key={s.name} fill={s.color} />)}
                      <LabelList dataKey="value" position="right" style={{ fill: '#EDEDE6', fontSize: 12, fontWeight: 600 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Score trend</CardTitle>
                <span className="text-xs text-ink-400 flex items-center gap-1"><TrendingUp size={12} /> last {scoreTrend.length} reviews</span>
              </CardHeader>
              <CardBody style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={scoreTrend} margin={{ left: -20, right: 8, top: 8 }}>
                    <defs>
                      <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FF5C38" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#FF5C38" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="#22262E" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#8A8F98' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#8A8F98' }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#FF5C38', strokeWidth: 1 }} />
                    <Area type="monotone" dataKey="score" stroke="#FF5C38" strokeWidth={2} fill="url(#scoreFill)" dot={{ r: 3, fill: '#FF5C38' }} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>
          </div>
        )}

        {history.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recent reviews</CardTitle>
              <Link to="/dashboard/history" className="text-xs font-medium text-brand-600 hover:text-brand-700">View all</Link>
            </CardHeader>
            <CardBody className="divide-y divide-ink-100 !p-0">
              {history.slice(0, 5).map(h => {
                const Icon = SOURCE_ICON[h.source_type] || Code2
                return (
                  <div key={h.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className={`w-9 h-9 rounded-lg bg-ink-50 border border-ink-200 flex items-center justify-center text-sm font-bold ${scoreColor(h.overall_score)}`}>
                      {h.overall_score}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-ink-900 truncate">
                        <Icon size={12} className="text-ink-400 flex-shrink-0" />
                        {h.source_name || 'Pasted code'}
                      </div>
                      <div className="text-xs text-ink-400">{h.language} · {timeAgo(h.created_at)}</div>
                    </div>
                  </div>
                )
              })}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  )
}

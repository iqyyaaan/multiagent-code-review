import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import api from '../../api/client'
import AuthSplitLayout from './AuthSplitLayout'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
    } catch (err) {
      setError(err.response?.data?.detail || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout title="Reset your password" subtitle="We'll email you a link to reset it">
      {sent ? (
        <div className="flex items-start gap-2 text-sm text-low bg-low-bg border border-low-border rounded-lg px-3 py-2.5">
          <CheckCircle2 size={15} className="flex-shrink-0 mt-0.5" />
          If that email exists, a reset link is on its way. Check the backend console if running in dev mode without SMTP configured.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
          {error && (
            <div className="flex items-start gap-2 text-sm text-critical bg-critical-bg border border-critical-border rounded-lg px-3 py-2.5">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}
          <Button type="submit" loading={loading} className="w-full" size="lg">Send reset link</Button>
        </form>
      )}
      <p className="text-sm text-ink-500 text-center mt-6">
        <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">Back to sign in</Link>
      </p>
    </AuthSplitLayout>
  )
}

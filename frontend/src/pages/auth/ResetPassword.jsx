import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import api from '../../api/client'
import AuthSplitLayout from './AuthSplitLayout'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await api.post('/auth/reset-password', { token, new_password: password })
      setDone(true)
      setTimeout(() => navigate('/login'), 2000)
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not reset password. The link may have expired.')
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <AuthSplitLayout title="Invalid link" subtitle="No reset token was found in the URL">
        <Link to="/forgot-password" className="text-sm font-semibold text-brand-600 hover:text-brand-700">Request a new link</Link>
      </AuthSplitLayout>
    )
  }

  return (
    <AuthSplitLayout title="Choose a new password" subtitle="Make it a strong one">
      {done ? (
        <div className="flex items-start gap-2 text-sm text-low bg-low-bg border border-low-border rounded-lg px-3 py-2.5">
          <CheckCircle2 size={15} className="flex-shrink-0 mt-0.5" />
          Password reset. Redirecting to sign in...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input type="password" placeholder="New password (min 8 characters)" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} autoFocus />
          {error && (
            <div className="flex items-start gap-2 text-sm text-critical bg-critical-bg border border-critical-border rounded-lg px-3 py-2.5">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}
          <Button type="submit" loading={loading} className="w-full" size="lg">Reset password</Button>
        </form>
      )}
    </AuthSplitLayout>
  )
}

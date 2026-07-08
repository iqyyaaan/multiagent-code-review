import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'
import api from '../../api/client'
import AuthSplitLayout from './AuthSplitLayout'
import Spinner from '../../components/ui/Spinner'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [status, setStatus] = useState(token ? 'loading' : 'error')

  useEffect(() => {
    if (!token) return
    api.get(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(() => setStatus('success'))
      .catch(() => setStatus('error'))
  }, [token])

  return (
    <AuthSplitLayout title="Email verification">
      <div className="flex flex-col items-center gap-3 py-4">
        {status === 'loading' && <Spinner size={28} />}
        {status === 'success' && (
          <>
            <CheckCircle2 size={32} className="text-low" />
            <p className="text-sm text-ink-500 text-center">Your email has been verified.</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle size={32} className="text-critical" />
            <p className="text-sm text-ink-500 text-center">This verification link is invalid or has expired.</p>
          </>
        )}
        <Link to="/dashboard" className="text-sm font-semibold text-brand-600 hover:text-brand-700">Continue to the app</Link>
      </div>
    </AuthSplitLayout>
  )
}

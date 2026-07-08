import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { XCircle } from 'lucide-react'
import { useAuth } from '../../context/useAuth'
import AuthSplitLayout from './AuthSplitLayout'
import Spinner from '../../components/ui/Spinner'

function readTokensFromHash() {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  return { access: hash.get('access_token'), refresh: hash.get('refresh_token') }
}

export default function GithubCallback() {
  const { loginWithTokens } = useAuth()
  const navigate = useNavigate()
  const [{ access, refresh }] = useState(readTokensFromHash)
  const [error, setError] = useState(!access || !refresh)
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current || !access || !refresh) return
    ran.current = true

    loginWithTokens(access, refresh)
      .then(() => navigate('/dashboard'))
      .catch(() => setError(true))
  }, [access, refresh, loginWithTokens, navigate])

  return (
    <AuthSplitLayout title="Signing you in...">
      <div className="flex flex-col items-center gap-3 py-4">
        {error ? (
          <>
            <XCircle size={32} className="text-critical" />
            <p className="text-sm text-ink-500 text-center">GitHub sign-in failed. Please try again.</p>
          </>
        ) : (
          <Spinner size={28} />
        )}
      </div>
    </AuthSplitLayout>
  )
}

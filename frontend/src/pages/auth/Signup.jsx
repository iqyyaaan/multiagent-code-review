import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/useAuth'
import { API_URL } from '../../api/client'
import AuthSplitLayout from './AuthSplitLayout'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import GithubIcon from '../../components/GithubIcon'

export default function Signup() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await signup(email, password)
      navigate('/dashboard')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(Array.isArray(detail) ? detail[0]?.msg : detail || 'Signup failed. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout title="Create your account" subtitle="Five AI agents, ready to review your code">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
        <Input type="password" placeholder="Password (min 8 characters)" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} />

        {error && (
          <div className="flex items-start gap-2 text-sm text-critical bg-critical-bg border border-critical-border rounded-lg px-3 py-2.5">
            <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        <Button type="submit" loading={loading} className="w-full" size="lg">Create account</Button>
      </form>

      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-ink-200" />
        <span className="text-xs text-ink-400">OR</span>
        <div className="flex-1 h-px bg-ink-200" />
      </div>

      <a href={`${API_URL}/auth/github/login`} className="block">
        <Button variant="secondary" size="lg" className="w-full">
          <GithubIcon size={16} /> Continue with GitHub
        </Button>
      </a>

      <p className="text-sm text-ink-500 text-center mt-6">
        Already have an account? <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">Sign in</Link>
      </p>
    </AuthSplitLayout>
  )
}

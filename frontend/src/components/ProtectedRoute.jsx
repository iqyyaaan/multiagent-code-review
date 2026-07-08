import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import Spinner from './ui/Spinner'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-50">
        <Spinner size={24} />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  return children
}

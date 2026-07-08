import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, AlertCircle, Mail } from 'lucide-react'
import { useAuth } from '../../context/useAuth'
import api from '../../api/client'
import PageHeader from '../../components/PageHeader'
import GithubIcon from '../../components/GithubIcon'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import Avatar from '../../components/ui/Avatar'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'

export default function Settings() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [resent, setResent] = useState(false)

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  async function resendVerification() {
    await api.post('/auth/resend-verification', { email: user.email })
    setResent(true)
  }

  return (
    <div>
      <PageHeader title="Settings" description="Manage your account" />
      <div className="p-8 max-w-2xl space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardBody className="flex items-center gap-4">
            <Avatar src={user?.avatar_url} name={user?.github_username || user?.email} size={48} />
            <div>
              <div className="font-semibold text-ink-900">{user?.github_username || user?.email}</div>
              <div className="text-sm text-ink-400 flex items-center gap-1.5 mt-0.5">
                <Mail size={12} /> {user?.email}
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Email verification</CardTitle>
            {user?.is_verified ? (
              <Badge tone="success">Verified</Badge>
            ) : (
              <Badge tone="warning">Unverified</Badge>
            )}
          </CardHeader>
          {!user?.is_verified && (
            <CardBody>
              {resent ? (
                <div className="flex items-center gap-2 text-sm text-low">
                  <CheckCircle2 size={15} /> Verification email sent — check the backend console if SMTP isn't configured.
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-ink-500 flex items-center gap-1.5">
                    <AlertCircle size={14} className="text-medium" /> Your email address hasn't been verified yet.
                  </p>
                  <Button variant="secondary" size="sm" onClick={resendVerification}>Resend email</Button>
                </div>
              )}
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Connected accounts</CardTitle>
          </CardHeader>
          <CardBody className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <GithubIcon size={18} className="text-ink-700" />
              <span className="text-sm text-ink-700">GitHub</span>
            </div>
            {user?.github_username ? (
              <Badge tone="success">Connected as {user.github_username}</Badge>
            ) : (
              <Badge tone="neutral">Not connected</Badge>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Session</CardTitle>
          </CardHeader>
          <CardBody>
            <Button variant="destructive" onClick={handleLogout}>Log out</Button>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

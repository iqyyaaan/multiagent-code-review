import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { LayoutDashboard, SquarePlus, History, Settings, LogOut } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import Avatar from '../components/ui/Avatar'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/review', label: 'New Review', icon: SquarePlus },
  { to: '/dashboard/history', label: 'History', icon: History },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
]

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen flex bg-ink-50">
      <aside className="w-64 flex-shrink-0 border-r border-ink-200 bg-surface flex flex-col">
        <div className="h-16 flex items-center px-5 border-b border-ink-100">
          <span className="font-black text-base tracking-tight text-ink-900">PANEL<span className="text-brand-600">.</span></span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors',
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
                )
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-ink-100">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <Avatar src={user?.avatar_url} name={user?.github_username || user?.email} size={30} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink-900 truncate">
                {user?.github_username || user?.email}
              </p>
              {!user?.is_verified && (
                <p className="text-xs text-medium">Email unverified</p>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              className="p-1.5 rounded-lg text-ink-400 hover:text-critical hover:bg-critical-bg transition-colors cursor-pointer"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <Outlet />
      </div>
    </div>
  )
}

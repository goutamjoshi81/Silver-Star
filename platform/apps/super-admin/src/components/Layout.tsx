import { useState, useEffect, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Users, Clock, MapPin,
  Truck, CreditCard, FileText, BarChart2, Receipt, Shield,
  Bell, Settings, ChevronLeft, ChevronRight, LogOut, Menu,
  Building2, Moon, Briefcase, UserPlus, CheckSquare
} from 'lucide-react'
import { api } from '@mock/mockData'

const navGroups = [
  {
    title: 'Overview',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
    ],
  },
  {
    title: 'Field & Operations',
    items: [
      { icon: Building2, label: 'Clients', path: '/clients' },
      { icon: Truck, label: 'Deployment', path: '/deployment' },
      { icon: Clock, label: 'Attendance', path: '/attendance' },
      { icon: MapPin, label: 'Geofencing & Sites', path: '/geofencing' },
      { icon: Moon, label: 'Night Patrolling', path: '/night-patrolling' },
      { icon: CheckSquare, label: 'Tasks & Reminders', path: '/tasks' },
    ],
  },
  {
    title: 'Workforce & KYC',
    items: [
      { icon: Users, label: 'Employees', path: '/employees' },
      { icon: UserPlus, label: 'Onboarding', path: '/onboarding' },
      { icon: CreditCard, label: 'ID Cards', path: '/idcards' },
      { icon: FileText, label: 'Documents', path: '/documents' },
    ],
  },
  {
    title: 'Commercial & System',
    items: [
      { icon: Receipt, label: 'Billing & Contracts', path: '/billing' },
      { icon: BarChart2, label: 'Reports & Analytics', path: '/reports' },
      { icon: Briefcase, label: 'Services', path: '/services' },
      { icon: Shield, label: 'User & Roles', path: '/user-roles' },
      { icon: Bell, label: 'Notifications', path: '/notifications' },
      { icon: Settings, label: 'Settings', path: '/settings' },
    ],
  },
]

const flatNavItems = navGroups.flatMap(g => g.items)

interface LayoutProps {
  children: ReactNode
  onLogout: () => void
}

export default function Layout({ children, onLogout }: LayoutProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const location = useLocation()

  useEffect(() => {
    const fetchUnread = () => {
      api.getNotifications({ unreadOnly: true, limit: 30 })
        .then(res => setUnreadCount(Array.isArray(res) ? res.length : 0))
        .catch(() => {})
    }
    fetchUnread()
    const timer = setInterval(fetchUnread, 30000)
    return () => clearInterval(timer)
  }, [location.pathname])

  const currentPage = flatNavItems.find(n => n.path === location.pathname)?.label || 'Dashboard'
  const currentGroup = navGroups.find(g => g.items.some(i => i.path === location.pathname))?.title || 'Super Admin'

  return (
    <div className="flex h-screen bg-[#f4f6fb] overflow-hidden">
      {mobileOpen && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px] z-30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-40
          ${collapsed ? 'w-[72px]' : 'w-64'}
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          bg-white flex flex-col transition-all duration-200 border-r border-slate-200 shadow-xl lg:shadow-none
        `}
      >
        <div className="flex items-center justify-center px-3 py-3 border-b border-slate-200 bg-white min-h-[78px] flex-shrink-0">
          {collapsed ? (
            <img
              src="/silverstar-icon-1024.png"
              alt="Silver Star"
              className="h-11 w-11 object-contain mx-auto"
            />
          ) : (
            <div className="w-full flex items-center justify-center overflow-hidden">
              <img
                src="/silverstar-logo-since2012.png"
                alt="Silver Star — Your True Business Partners · Since 2012"
                className="w-full max-w-[218px] h-auto object-contain"
              />
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {navGroups.map(group => (
            <div key={group.title} className="space-y-0.5">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.title}
                </div>
              )}
              {group.items.map(({ icon: Icon, label, path }) => {
                const active = location.pathname === path
                return (
                  <Link
                    key={path}
                    to={path}
                    onClick={() => setMobileOpen(false)}
                    className={`
                      flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors
                      ${active
                        ? 'bg-[#202B75] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#202B75] hover:bg-slate-100'
                      }
                    `}
                    title={collapsed ? label : undefined}
                  >
                    <Icon className={`flex-shrink-0 ${active ? 'text-[#26BCEE]' : ''}`} size={17} />
                    {!collapsed && <span className="truncate">{label}</span>}
                    {!collapsed && label === 'Notifications' && unreadCount > 0 && (
                      <span className="ml-auto bg-red-500 text-white text-[10px] rounded-full px-1.5 py-0.5 leading-none tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="p-2 border-t border-slate-200 bg-white">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center gap-2 text-slate-500 hover:text-[#202B75] py-2 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            {!collapsed && <span className="text-xs font-medium">Collapse Sidebar</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 h-14 flex items-center px-4 sm:px-6 gap-4 flex-shrink-0 sticky top-0 z-20">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[#202B75] font-bold text-sm sm:text-base truncate">{currentPage}</h1>
              <span className="hidden md:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                {currentGroup}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">Super Admin Control Center · Silver Star FM</p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link to="/notifications" className="relative text-slate-500 hover:text-[#202B75] p-2 rounded-lg hover:bg-slate-100 transition-colors">
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
              )}
            </Link>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 bg-[#202B75] rounded-full flex items-center justify-center shadow-xs">
                <span className="text-white text-xs font-bold">SA</span>
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-slate-800">Admin User</p>
                <p className="text-[10px] text-slate-400">Super Admin</p>
              </div>
            </div>

            <button
              onClick={onLogout}
              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-[1520px] mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}

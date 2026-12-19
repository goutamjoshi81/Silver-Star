import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, ClipboardList, Clock, Radio, AlertTriangle, FileText,
  Truck, Receipt, LogOut, ChevronLeft, ChevronRight, Menu, Building2, Users, Moon
} from 'lucide-react'

const navGroups = [
  {
    title: 'Overview',
    items: [
      { icon: LayoutDashboard, label: 'Ops Dashboard', path: '/dashboard' },
    ],
  },
  {
    title: 'Field & Deployment',
    items: [
      { icon: Building2, label: 'Clients', path: '/clients' },
      { icon: Truck, label: 'Staff Deployment', path: '/deployment' },
      { icon: Clock, label: 'Attendance Monitor', path: '/attendance' },
      { icon: ClipboardList, label: 'Site Rosters', path: '/rosters' },
      { icon: Radio, label: 'Geofence Control', path: '/geofence-alerts' },
      { icon: Moon, label: 'Night Patrolling', path: '/night-patrolling' },
    ],
  },
  {
    title: 'Workforce & Logs',
    items: [
      { icon: Users, label: 'Staff & Employees', path: '/employees' },
      { icon: AlertTriangle, label: 'Incident Management', path: '/incidents' },
      { icon: FileText, label: 'Daily Work Reports', path: '/daily-reports' },
    ],
  },
  {
    title: 'Commercial',
    items: [
      { icon: Receipt, label: 'Client Billing', path: '/billing' },
    ],
  },
]

const flatNavItems = navGroups.flatMap(g => g.items)

export default function Layout({ children, onLogout }: { children: ReactNode; onLogout: () => void }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const currentPage = flatNavItems.find(n => n.path === location.pathname)?.label || 'Operations'
  const currentGroup = navGroups.find(g => g.items.some(i => i.path === location.pathname))?.title || 'Operations'

  return (
    <div className="flex h-screen bg-[#f4f6fb] overflow-hidden">
      {mobileOpen && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px] z-30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={`fixed lg:static inset-y-0 left-0 z-40 ${collapsed ? 'w-[68px]' : 'w-60'} ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} bg-[#202B75] flex flex-col transition-all duration-200 border-r border-white/10 shadow-xl lg:shadow-none`}>
        <div className="flex items-center justify-center px-3 py-2.5 border-b border-white/10 h-16 flex-shrink-0">
          {collapsed ? (
            <div className="w-9 h-9 bg-white rounded-xl p-1 shadow-sm flex items-center justify-center mx-auto">
              <img
                src="/silverstar-icon-512.png"
                alt="Silver Star"
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-full bg-white rounded-xl px-2.5 py-1.5 shadow-sm flex items-center justify-center overflow-hidden">
              <img
                src="/silverstar-logo.png"
                alt="Silver Star — Your True Business Partners"
                className="h-8 w-auto object-contain max-w-full"
              />
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {navGroups.map(group => (
            <div key={group.title} className="space-y-0.5">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">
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
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors ${active ? 'bg-[#26BCEE] text-white shadow-sm' : 'text-white/75 hover:text-white hover:bg-white/10'}`}
                    title={collapsed ? label : undefined}
                  >
                    <Icon size={17} className="flex-shrink-0" />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="p-2 border-t border-white/10">
          <button onClick={() => setCollapsed(!collapsed)} className="w-full flex items-center justify-center gap-2 text-white/65 hover:text-white py-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer">
            {collapsed ? <ChevronRight size={16} /> : <><ChevronLeft size={16} /><span className="text-xs font-medium">Collapse Sidebar</span></>}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 h-14 flex items-center px-4 sm:px-6 gap-4 flex-shrink-0 sticky top-0 z-20">
          <button onClick={() => setMobileOpen(true)} className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[#202B75] font-bold text-sm sm:text-base truncate">{currentPage}</h1>
              <span className="hidden md:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                {currentGroup}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">Operations Management Panel · Silver Star FM</p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-[#202B75] rounded-full flex items-center justify-center shadow-xs"><span className="text-white text-xs font-bold">OM</span></div>
              <div className="hidden sm:block leading-tight"><p className="text-xs font-semibold text-slate-800">Ops Manager</p><p className="text-[10px] text-slate-400">Operations</p></div>
            </div>
            <button onClick={onLogout} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer" title="Logout"><LogOut size={17} /></button>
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

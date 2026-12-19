import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useState, lazy, Suspense } from 'react'
import Login from './pages/Login'
import Layout from './components/Layout'

const OpsDashboard = lazy(() => import('./pages/OpsDashboard'))
const OpsClients = lazy(() => import('./pages/OpsClients'))
const OpsEmployees = lazy(() => import('./pages/OpsEmployees'))
const SiteRosters = lazy(() => import('./pages/SiteRosters'))
const AttendanceMonitor = lazy(() => import('./pages/AttendanceMonitor'))
const GeofenceAlerts = lazy(() => import('./pages/GeofenceAlerts'))
const NightPatrolling = lazy(() => import('./pages/NightPatrolling'))
const IncidentManagement = lazy(() => import('./pages/IncidentManagement'))
const DailyWorkReports = lazy(() => import('./pages/DailyWorkReports'))
const OpsDeployment = lazy(() => import('./pages/OpsDeployment'))
const OpsBilling = lazy(() => import('./pages/OpsBilling'))
const TaskReminders = lazy(() => import('./pages/TaskReminders'))
const Notifications = lazy(() => import('./pages/Notifications'))
const EmployeeVerificationPage = lazy(() => import('./pages/EmployeeVerificationPage'))

const KNOWN_APP_ROUTES = [
  '/dashboard',
  '/clients',
  '/employees',
  '/rosters',
  '/attendance',
  '/geofence-alerts',
  '/night-patrolling',
  '/incidents',
  '/daily-reports',
  '/deployment',
  '/billing',
  '/tasks',
  '/notifications',
]

function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-[#202B75]/20 border-t-[#26BCEE] animate-spin" />
      <span className="text-xs font-medium tracking-wide">Loading workspace...</span>
    </div>
  )
}

function isEmployeeVerificationPath(pathname: string): boolean {
  const lower = pathname.toLowerCase()
  if (KNOWN_APP_ROUTES.some(route => lower === route || lower.startsWith(route + '/'))) {
    return false
  }
  if (lower.startsWith('/verify/') || lower === '/verify') return true
  if (lower.startsWith('/emp/')) return true
  if (/^\/ss-[a-z0-9_-]+$/i.test(pathname)) return true
  return false
}

export default function App() {
  const [auth, setAuth] = useState(() => {
    return Boolean(sessionStorage.getItem('silverstar_ops_user'))
  })
  const location = useLocation()

  if (isEmployeeVerificationPath(location.pathname)) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/verify/:id" element={<EmployeeVerificationPage />} />
          <Route path="/verify" element={<EmployeeVerificationPage />} />
          <Route path="/emp/:id" element={<EmployeeVerificationPage />} />
          <Route path="/:id" element={<EmployeeVerificationPage />} />
        </Routes>
      </Suspense>
    )
  }

  const handleLogout = () => {
    sessionStorage.removeItem('silverstar_ops_user')
    setAuth(false)
  }

  if (!auth) return <Login onLogin={() => setAuth(true)} />

  return (
    <Layout onLogout={handleLogout}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<OpsDashboard />} />
          <Route path="/clients" element={<OpsClients />} />
          <Route path="/employees" element={<OpsEmployees />} />
          <Route path="/rosters" element={<SiteRosters />} />
          <Route path="/attendance" element={<AttendanceMonitor />} />
          <Route path="/geofence-alerts" element={<GeofenceAlerts />} />
          <Route path="/night-patrolling" element={<NightPatrolling />} />
          <Route path="/incidents" element={<IncidentManagement />} />
          <Route path="/daily-reports" element={<DailyWorkReports />} />
          <Route path="/deployment" element={<OpsDeployment />} />
          <Route path="/billing" element={<OpsBilling />} />
          <Route path="/tasks" element={<TaskReminders />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/verify/:id" element={<EmployeeVerificationPage />} />
          <Route path="/emp/:id" element={<EmployeeVerificationPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}

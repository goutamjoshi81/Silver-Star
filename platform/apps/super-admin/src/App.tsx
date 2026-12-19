import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useState, lazy, Suspense } from 'react'
import Login from './pages/Login'
import Layout from './components/Layout'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Clients = lazy(() => import('./pages/Clients'))
const Employees = lazy(() => import('./pages/Employees'))
const Onboarding = lazy(() => import('./pages/Onboarding'))
const Attendance = lazy(() => import('./pages/Attendance'))
const Geofencing = lazy(() => import('./pages/Geofencing'))
const NightPatrolling = lazy(() => import('./pages/NightPatrolling'))
const Deployment = lazy(() => import('./pages/Deployment'))
const IDCards = lazy(() => import('./pages/IDCards'))
const Documents = lazy(() => import('./pages/Documents'))
const Reports = lazy(() => import('./pages/Reports'))
const Billing = lazy(() => import('./pages/Billing'))
const UserRoles = lazy(() => import('./pages/UserRoles'))
const Notifications = lazy(() => import('./pages/Notifications'))
const TaskReminders = lazy(() => import('./pages/TaskReminders'))
const Settings = lazy(() => import('./pages/Settings'))
const ServicesManagement = lazy(() => import('./pages/ServicesManagement'))
const EmployeeVerificationPage = lazy(() => import('./pages/EmployeeVerificationPage'))

const KNOWN_APP_ROUTES = [
  '/dashboard',
  '/clients',
  '/services',
  '/employees',
  '/onboarding',
  '/attendance',
  '/geofencing',
  '/night-patrolling',
  '/deployment',
  '/idcards',
  '/documents',
  '/reports',
  '/billing',
  '/user-roles',
  '/tasks',
  '/notifications',
  '/settings',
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
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return Boolean(sessionStorage.getItem('silverstar_admin_user'))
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
    sessionStorage.removeItem('silverstar_admin_user')
    setIsAuthenticated(false)
  }

  if (!isAuthenticated) {
    return <Login onLogin={() => setIsAuthenticated(true)} />
  }

  return (
    <Layout onLogout={handleLogout}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/services" element={<ServicesManagement />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/geofencing" element={<Geofencing />} />
          <Route path="/night-patrolling" element={<NightPatrolling />} />
          <Route path="/deployment" element={<Deployment />} />
          <Route path="/idcards" element={<IDCards />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/user-roles" element={<UserRoles />} />
          <Route path="/tasks" element={<TaskReminders />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/verify/:id" element={<EmployeeVerificationPage />} />
          <Route path="/emp/:id" element={<EmployeeVerificationPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}

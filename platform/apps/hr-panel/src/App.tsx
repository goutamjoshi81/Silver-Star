import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useState, lazy, Suspense } from 'react'
import Login from './pages/Login'
import Layout from './components/Layout'

const HRDashboard = lazy(() => import('./pages/HRDashboard'))
const EmployeeOnboarding = lazy(() => import('./pages/EmployeeOnboarding'))
const OnboardingForm = lazy(() => import('./pages/OnboardingForm'))
const KYCVerification = lazy(() => import('./pages/KYCVerification'))
const DocumentReview = lazy(() => import('./pages/DocumentReview'))
const EmployeeDirectory = lazy(() => import('./pages/EmployeeDirectory'))
const IDCardGeneration = lazy(() => import('./pages/IDCardGeneration'))
const HRReports = lazy(() => import('./pages/HRReports'))
const EmployeeVerificationPage = lazy(() => import('./pages/EmployeeVerificationPage'))

const KNOWN_APP_ROUTES = [
  '/dashboard',
  '/onboarding',
  '/kyc',
  '/documents',
  '/employees',
  '/idcards',
  '/reports',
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
    return Boolean(sessionStorage.getItem('silverstar_hr_user'))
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
    sessionStorage.removeItem('silverstar_hr_user')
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
          <Route path="/dashboard" element={<HRDashboard />} />
          <Route path="/onboarding" element={<EmployeeOnboarding />} />
          <Route path="/onboarding/new" element={<OnboardingForm />} />
          <Route path="/kyc" element={<KYCVerification />} />
          <Route path="/documents" element={<DocumentReview />} />
          <Route path="/employees" element={<EmployeeDirectory />} />
          <Route path="/idcards" element={<IDCardGeneration />} />
          <Route path="/reports" element={<HRReports />} />
          <Route path="/verify/:id" element={<EmployeeVerificationPage />} />
          <Route path="/emp/:id" element={<EmployeeVerificationPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}

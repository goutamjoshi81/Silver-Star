import { useState, useEffect, useCallback, useMemo } from 'react'
import { api } from '@mock/mockData'
import { Users, UserPlus, Clock, ShieldCheck, CheckCircle, FileText, RefreshCw } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

export default function HRDashboard() {
  const [employees, setEmployees] = useState<any[]>([])
  const [documents, setDocuments] = useState<any[]>([])
  const [departments, setDepartments] = useState<any[]>([])
  const [kpis, setKpis] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [empRes, docRes, deptRes, kpiRes] = await Promise.all([
        api.getEmployees().catch(() => []),
        api.getDocuments().catch(() => []),
        api.getDepartments().catch(() => []),
        api.getKpis().catch(() => null),
      ])
      setEmployees(Array.isArray(empRes) ? empRes : [])
      setDocuments(Array.isArray(docRes) ? docRes : [])
      setDepartments(Array.isArray(deptRes) ? deptRes : [])
      setKpis(kpiRes)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const metrics = useMemo(() => {
    const now = new Date()
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    const newMTD = employees.filter(e => {
      const d = (e.joiningDate || e.createdAt || '').toString()
      return d.startsWith(currentMonthKey)
    }).length

    const pendingOnboarding = employees.filter(
      e => e.onboardingStatus === 'Pending' || e.onboardingStatus === 'In Progress'
    ).length
    const kycPending = employees.filter(e => e.kycStatus !== 'Verified').length
    const approvedEmployees = employees.filter(e => e.onboardingStatus === 'Approved').length
    const docsPending = documents.filter(d => d.status === 'Pending').length

    return {
      totalEmployees: employees.length,
      newMTD: kpis?.newRegistrationsMTD || newMTD,
      pendingOnboarding,
      kycPending: kpis?.kycPending ?? kycPending,
      approvedEmployees,
      docsPending: kpis?.pendingApprovals ?? docsPending,
    }
  }, [employees, documents, kpis])

  const onboardingChart = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const counts = new Map<string, number>()
    const now = new Date()
    // Build last 6 months in chronological order
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      counts.set(key, 0)
    }
    employees.forEach(e => {
      const raw = (e.joiningDate || e.createdAt || '').toString().slice(0, 7)
      if (counts.has(raw)) {
        counts.set(raw, (counts.get(raw) || 0) + 1)
      }
    })
    return Array.from(counts.entries()).map(([ym, hired]) => {
      const [, m] = ym.split('-')
      return {
        month: monthNames[Math.max(0, parseInt(m, 10) - 1)] || ym,
        hired,
      }
    })
  }, [employees])

  const deptHeadcounts = useMemo(() => {
    const total = employees.length || 1
    return departments.map(dept => {
      const count = employees.filter(
        e => e.departmentId === dept.id || e.departmentName === dept.name
      ).length
      return {
        ...dept,
        count,
        pct: Math.round((count / total) * 100),
      }
    })
  }, [departments, employees])

  const cards = [
    { label: 'Total Employees', value: metrics.totalEmployees, icon: Users, color: 'text-blue-600 bg-blue-50 border-blue-100' },
    { label: 'New Registrations (MTD)', value: metrics.newMTD, icon: UserPlus, color: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
    { label: 'Pending Onboarding', value: metrics.pendingOnboarding, icon: Clock, color: 'text-amber-600 bg-amber-50 border-amber-100' },
    { label: 'KYC Pending', value: metrics.kycPending, icon: ShieldCheck, color: 'text-red-600 bg-red-50 border-red-100' },
    { label: 'Approved Employees', value: metrics.approvedEmployees, icon: CheckCircle, color: 'text-teal-600 bg-teal-50 border-teal-100' },
    { label: 'Documents Pending', value: metrics.docsPending, icon: FileText, color: 'text-indigo-600 bg-indigo-50 border-indigo-100' },
  ]

  const recentEmployees = useMemo(() => {
    return [...employees]
      .sort((a, b) => (b.joiningDate || '').localeCompare(a.joiningDate || ''))
      .slice(0, 8)
  }, [employees])

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#202B75] tracking-tight">HR & Onboarding Overview</h2>
          <p className="text-xs text-slate-500">
            Workforce onboarding throughput, Aadhaar KYC pipeline, and department distribution
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="h-9 inline-flex items-center gap-1.5 px-3.5 bg-white hover:bg-slate-50 text-[#202B75] border border-slate-200 rounded-xl text-xs font-semibold shadow-2xs cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        {cards.map(c => {
          const Icon = c.icon
          return (
            <div key={c.label} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center mb-3 ${c.color}`}>
                <Icon size={18} />
              </div>
              <p className="text-2xl font-bold text-[#202B75] tabular-nums">{c.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{c.label}</p>
            </div>
          )
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-[#202B75] mb-4">Monthly Onboarding Trend</h3>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={onboardingChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="hired" fill="#202B75" radius={[6, 6, 0, 0]} name="Onboarded" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-[#202B75] mb-4">Department Headcount</h3>
          {deptHeadcounts.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {loading ? 'Loading department metrics...' : 'No department distribution available.'}
            </div>
          ) : (
            <div className="space-y-3">
              {deptHeadcounts.map(dept => (
                <div key={dept.id}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>{dept.name}</span>
                    <span className="font-bold text-[#202B75] tabular-nums">{dept.count} staff</span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#26BCEE] rounded-full transition-all" style={{ width: `${dept.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Onboarding */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#202B75]">Recent Onboarding Activity</h3>
          <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
            Showing {recentEmployees.length} of {employees.length}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/70 text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Joining Date</th>
                <th className="px-4 py-3 font-semibold">KYC</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentEmployees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                    {loading ? 'Loading employee records...' : 'No employee onboarding records found.'}
                  </td>
                </tr>
              ) : (
                recentEmployees.map(emp => {
                  const dept = departments.find(d => d.id === emp.departmentId)
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{emp.name}</p>
                        <p className="text-xs font-mono text-slate-400">{emp.employeeCode}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {emp.departmentName || dept?.name || '-'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">{emp.joiningDate || '-'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            emp.kycStatus === 'Verified'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {emp.kycStatus || 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            emp.onboardingStatus === 'Approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : emp.onboardingStatus === 'Pending'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {emp.onboardingStatus || 'Pending'}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

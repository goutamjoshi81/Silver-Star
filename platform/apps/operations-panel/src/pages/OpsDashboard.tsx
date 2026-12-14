import { useState, useEffect, useCallback, useMemo } from 'react'
import { api } from '@mock/mockData'
import { Building2, Users, UserCheck, AlertTriangle, RefreshCw, MapPin } from 'lucide-react'

export default function OpsDashboard() {
  const [kpis, setKpis] = useState<any>(null)
  const [sites, setSites] = useState<any[]>([])
  const [clients, setClients] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [attendance, setAttendance] = useState<any[]>([])
  const [incidents, setIncidents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const today = new Date().toISOString().split('T')[0]
      const [kpisRes, sitesRes, clientsRes, empRes, attRes, incRes] = await Promise.all([
        api.getKpis().catch(() => null),
        api.getSites().catch(() => []),
        api.getClients().catch(() => []),
        api.getEmployees().catch(() => []),
        api.getAttendance({ date: today, includeDeployed: 'true' }).catch(() => []),
        api.getIncidents().catch(() => []),
      ])
      setKpis(kpisRes)
      setSites(Array.isArray(sitesRes) ? sitesRes : [])
      setClients(Array.isArray(clientsRes) ? clientsRes : [])
      setEmployees(Array.isArray(empRes) ? empRes : [])
      setAttendance(Array.isArray(attRes) ? attRes : [])
      setIncidents(Array.isArray(incRes) ? incRes : [])
    } catch (err: any) {
      setError(err?.message || 'Failed to load operations dashboard')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const activeSites = useMemo(
    () => sites.filter(s => (s.status || 'Active') === 'Active'),
    [sites]
  )

  const presentTodayCount = useMemo(() => {
    const presentFromList = attendance.filter(
      a => a.status === 'Present' || a.status === 'Late'
    ).length
    return presentFromList || kpis?.presentToday || 0
  }, [attendance, kpis])

  const totalDeployedCount = useMemo(() => {
    const deployedEmp = employees.filter(e => e.deployedSiteId).length
    return deployedEmp || kpis?.employeesDeployed || 0
  }, [employees, kpis])

  const openIncidents = useMemo(
    () => incidents.filter(i => i.status !== 'Resolved'),
    [incidents]
  )

  const cards = [
    {
      label: 'Active Sites',
      value: kpis?.activeWorkLocations ?? activeSites.length,
      icon: Building2,
      color: 'text-blue-600 bg-blue-50 border-blue-100',
    },
    {
      label: 'Staff Deployed',
      value: totalDeployedCount,
      icon: Users,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    },
    {
      label: 'Present Today',
      value: presentTodayCount,
      icon: UserCheck,
      color: 'text-teal-600 bg-teal-50 border-teal-100',
    },
    {
      label: 'Open Incidents',
      value: openIncidents.length,
      icon: AlertTriangle,
      color: 'text-red-600 bg-red-50 border-red-100',
    },
  ]

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#202B75] tracking-tight">Live Operations Overview</h2>
          <p className="text-xs text-slate-500">
            Real-time site deployment strength, today&apos;s attendance, and open operational incidents
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="h-9 inline-flex items-center gap-1.5 px-3.5 bg-white hover:bg-slate-50 text-[#202B75] border border-slate-200 rounded-xl text-xs font-semibold shadow-2xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-xl">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {cards.map(c => {
          const Icon = c.icon
          return (
            <div key={c.label} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-3 ${c.color}`}>
                <Icon size={20} />
              </div>
              <p className="text-2xl font-bold text-[#202B75] tabular-nums">{c.value}</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5">{c.label}</p>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#202B75]">Live Site Strength Overview</h3>
            <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
              {sites.length} Sites
            </span>
          </div>

          {loading && sites.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading live site rosters...</div>
          ) : sites.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No active client sites registered yet.</div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {sites.map(site => {
                const client = clients.find(c => c.id === site.clientId)
                const deployedCount = employees.filter(e => e.deployedSiteId === site.id).length
                const sanctioned = Number(site.sanctionedStrength) || 0
                const pct = sanctioned > 0 ? Math.min(100, Math.round((deployedCount / sanctioned) * 100)) : 0
                return (
                  <div key={site.id} className="p-3 bg-slate-50/70 rounded-xl border border-slate-100">
                    <div className="flex justify-between items-start gap-2 mb-1.5">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{site.name}</p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                          <MapPin size={10} className="shrink-0" />
                          {site.clientName || client?.name || 'Corporate Client'}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold tabular-nums shrink-0 ${
                          sanctioned > 0 && deployedCount < sanctioned ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      >
                        {deployedCount}/{sanctioned}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          sanctioned > 0 && deployedCount < sanctioned ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#202B75]">Open Incidents</h3>
            <span className="text-[11px] font-semibold text-red-600 bg-red-50 border border-red-100 px-2 py-0.5 rounded-full tabular-nums">
              {openIncidents.length} Open
            </span>
          </div>

          {loading && incidents.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading incidents...</div>
          ) : openIncidents.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">All sites clear — no open incidents.</div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {openIncidents.map(inc => (
                <div key={inc.id} className="p-3 bg-slate-50/70 rounded-xl border border-slate-100 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800">{inc.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {inc.siteName || 'Site'} • {inc.reportedBy || 'Staff'} • {inc.reportedAt || ''}
                    </p>
                    {inc.description && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{inc.description}</p>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      inc.priority === 'Critical'
                        ? 'bg-red-100 text-red-700'
                        : inc.priority === 'High'
                        ? 'bg-orange-100 text-orange-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {inc.priority || 'Medium'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

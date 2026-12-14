import { useState, useEffect, useCallback, useMemo } from 'react'
import { api } from '@mock/mockData'
import { Building2, MapPin, Shield, Users, Search, RefreshCw } from 'lucide-react'

export default function SiteRosters() {
  const [sites, setSites] = useState<any[]>([])
  const [clients, setClients] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [departments, setDepartments] = useState<any[]>([])
  const [designations, setDesignations] = useState<any[]>([])
  const [deployments, setDeployments] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [sitesRes, clientsRes, empRes, deptRes, desigRes, depRes] = await Promise.all([
        api.getSites().catch(() => []),
        api.getClients().catch(() => []),
        api.getEmployees().catch(() => []),
        api.getDepartments().catch(() => []),
        api.getDesignations().catch(() => []),
        api.getDeployments({ status: 'Active' }).catch(() => []),
      ])
      setSites(Array.isArray(sitesRes) ? sitesRes : [])
      setClients(Array.isArray(clientsRes) ? clientsRes : [])
      setEmployees(Array.isArray(empRes) ? empRes : [])
      setDepartments(Array.isArray(deptRes) ? deptRes : [])
      setDesignations(Array.isArray(desigRes) ? desigRes : [])
      setDeployments(Array.isArray(depRes) ? depRes : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredSites = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return sites
    return sites.filter(site => {
      const client = clients.find(c => c.id === site.clientId)
      const siteText = `${site.name || ''} ${site.address || ''} ${site.clientName || ''} ${client?.name || ''}`.toLowerCase()
      if (siteText.includes(q)) return true
      return employees.some(
        e => e.deployedSiteId === site.id && `${e.name || ''} ${e.employeeCode || ''}`.toLowerCase().includes(q)
      )
    })
  }, [sites, clients, employees, search])

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#202B75] tracking-tight">Site Rosters & Deployed Staff</h2>
          <p className="text-xs text-slate-500">
            Live site-wise roster overview, sanctioned strength fulfillment, and assigned inspecting supervisors
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search site, client or staff..."
              className="h-9 pl-8 pr-3 w-56 sm:w-64 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#26BCEE]"
            />
          </div>
          <button
            onClick={loadData}
            disabled={loading}
            className="h-9 inline-flex items-center gap-1.5 px-3 bg-white hover:bg-slate-50 text-[#202B75] border border-slate-200 rounded-xl text-xs font-semibold shadow-2xs cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {loading && sites.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-xs text-slate-400">
          Loading live site rosters...
        </div>
      ) : filteredSites.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-xs text-slate-400">
          No matching client sites found.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSites.map(site => {
            const client = clients.find(c => c.id === site.clientId)
            const supervisor = employees.find(
              e => e.id === site.supervisorId || e.id === site.fieldOfficerId
            )

            // Combine employees matching deployedSiteId and active deployment records
            const siteDeployedMap = new Map<string, any>()
            employees
              .filter(e => e.deployedSiteId === site.id)
              .forEach(e => siteDeployedMap.set(e.id, e))

            deployments
              .filter(d => d.siteId === site.id && (d.status || 'Active') === 'Active')
              .forEach(d => {
                if (d.employeeId && !siteDeployedMap.has(d.employeeId)) {
                  const matched = employees.find(e => e.id === d.employeeId)
                  siteDeployedMap.set(
                    d.employeeId,
                    matched || {
                      id: d.employeeId,
                      name: d.employeeName || 'Deployed Staff',
                      employeeCode: d.employeeCode || '-',
                      designation: d.designation || 'Security Guard',
                      employeeType: d.employeeType || 'Staff',
                      status: 'Active',
                    }
                  )
                }
              })

            const deployed = Array.from(siteDeployedMap.values())
            const sanctioned = Number(site.sanctionedStrength) || 0

            return (
              <div key={site.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-50 border border-blue-100 rounded-xl flex items-center justify-center text-[#202B75]">
                      <Building2 size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#202B75]">{site.name}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin size={11} /> {site.clientName || client?.name || 'Corporate Client'} • {site.address || 'Address not set'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    {supervisor && (
                      <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                        <Shield size={13} className="text-blue-600" />
                        <span className="font-semibold text-slate-700">
                          Supervisor: {supervisor.name} ({supervisor.employeeCode})
                        </span>
                      </div>
                    )}
                    <div
                      className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 tabular-nums ${
                        sanctioned > 0 && deployed.length < sanctioned
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      <Users size={13} /> {deployed.length}/{sanctioned} Deployed
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100 bg-white">
                        <th className="px-4 py-2.5 font-semibold">Employee</th>
                        <th className="px-4 py-2.5 font-semibold">Designation</th>
                        <th className="px-4 py-2.5 font-semibold">Type</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {deployed.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-400">
                            No personnel currently assigned to this site.
                          </td>
                        </tr>
                      ) : (
                        deployed.map(emp => {
                          const desig = designations.find(d => d.id === emp.designationId)
                          const dept = departments.find(d => d.id === emp.departmentId)
                          return (
                            <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="px-4 py-2.5">
                                <span className="font-semibold text-slate-800">{emp.name}</span>{' '}
                                <span className="text-xs font-mono text-slate-400">({emp.employeeCode})</span>
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-600">
                                {emp.designation || desig?.name || 'Security Staff'}
                                {(emp.departmentName || dept?.name) ? ` • ${emp.departmentName || dept?.name}` : ''}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-600">{emp.employeeType || 'Permanent'}</td>
                              <td className="px-4 py-2.5">
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                                  {emp.status || 'Active'}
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
            )
          })}
        </div>
      )}
    </div>
  )
}

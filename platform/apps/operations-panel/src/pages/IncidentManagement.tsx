import { useState, useEffect, useCallback, useMemo } from 'react'
import { api } from '@mock/mockData'
import { Plus, RefreshCw, Search, X, AlertTriangle, CheckCircle2 } from 'lucide-react'

export default function IncidentManagement() {
  const [incidents, setIncidents] = useState<any[]>([])
  const [sites, setSites] = useState<any[]>([])
  const [clients, setClients] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showLogModal, setShowLogModal] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [form, setForm] = useState({
    title: '',
    siteId: '',
    category: 'Security',
    priority: 'Medium',
    reportedBy: '',
    description: '',
  })

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [incRes, sitesRes, clientsRes, empRes] = await Promise.all([
        api.getIncidents().catch(() => []),
        api.getSites().catch(() => []),
        api.getClients().catch(() => []),
        api.getEmployees().catch(() => []),
      ])
      setIncidents(Array.isArray(incRes) ? incRes : [])
      setSites(Array.isArray(sitesRes) ? sitesRes : [])
      setClients(Array.isArray(clientsRes) ? clientsRes : [])
      setEmployees(Array.isArray(empRes) ? empRes : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return incidents.filter(i => {
      if (filter !== 'all' && (i.status || '').toLowerCase() !== filter) return false
      if (!q) return true
      return (
        (i.title || '').toLowerCase().includes(q) ||
        (i.siteName || '').toLowerCase().includes(q) ||
        (i.clientName || '').toLowerCase().includes(q) ||
        (i.reportedBy || '').toLowerCase().includes(q) ||
        (i.description || '').toLowerCase().includes(q)
      )
    })
  }, [incidents, filter, search])

  const handleLogIncident = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim() || !form.siteId) {
      alert('Please select a site and enter an incident title.')
      return
    }
    setSubmitting(true)
    try {
      await api.createIncident({
        title: form.title.trim(),
        siteId: form.siteId,
        category: form.category,
        priority: form.priority,
        reportedBy: form.reportedBy.trim() || 'Operations Desk',
        status: 'Open',
        description: form.description.trim(),
      })
      setShowLogModal(false)
      setForm({
        title: '',
        siteId: '',
        category: 'Security',
        priority: 'Medium',
        reportedBy: '',
        description: '',
      })
      setFeedback('Incident logged and persisted to database.')
      setTimeout(() => setFeedback(null), 4000)
      await loadData()
    } catch (err: any) {
      alert(err?.message || 'Failed to create incident')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateIncident = async (id: string, updates: { status?: string; priority?: string }, msg: string) => {
    try {
      await api.updateIncident(id, updates)
      setIncidents(prev => prev.map(item => (item.id === id ? { ...item, ...updates } : item)))
      setFeedback(msg)
      setTimeout(() => setFeedback(null), 3500)
    } catch (err: any) {
      alert(err?.message || 'Failed to update incident')
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#202B75] tracking-tight">Incident Management</h2>
          <p className="text-xs text-slate-500">
            Track, escalate, and resolve security, safety, and operational incidents across client sites
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search incidents..."
              className="h-9 pl-8 pr-3 w-48 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#26BCEE]"
            />
          </div>

          <div className="inline-flex bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 gap-1">
            {['all', 'open', 'in progress', 'resolved'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                  filter === f
                    ? 'bg-[#202B75] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-[#202B75] hover:bg-white/70'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="h-9 inline-flex items-center gap-1.5 px-3 bg-white hover:bg-slate-50 text-[#202B75] border border-slate-200 rounded-xl text-xs font-semibold shadow-2xs cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>

          <button
            onClick={() => {
              if (!form.siteId && sites[0]?.id) {
                setForm(prev => ({ ...prev, siteId: sites[0].id }))
              }
              setShowLogModal(true)
            }}
            className="h-9 bg-red-600 hover:bg-red-700 text-white px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus size={14} /> Log New Incident
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl flex items-center justify-between">
          <span className="font-semibold flex items-center gap-2">
            <CheckCircle2 size={15} className="text-emerald-600" />
            {feedback}
          </span>
          <button onClick={() => setFeedback(null)} className="text-[11px] underline">Dismiss</button>
        </div>
      )}

      {loading && incidents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-xs text-slate-400">
          Loading incidents...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-xs text-slate-400">
          No incidents found for the selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(inc => {
            const site = sites.find(s => s.id === inc.siteId)
            const client = clients.find(c => c.id === site?.clientId)
            return (
              <div key={inc.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          inc.priority === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : inc.priority === 'High'
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {inc.priority}
                      </span>
                      <span className="text-xs font-mono text-slate-400">{inc.id}</span>
                      <span className="text-xs text-slate-500">• {inc.category}</span>
                    </div>
                    <h4 className="font-bold text-[#202B75]">{inc.title}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {inc.siteName || site?.name || 'Site'} ({inc.clientName || client?.name || 'Client'}) • Reported by {inc.reportedBy} at {inc.reportedAt}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      inc.status === 'Resolved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : inc.status === 'In Progress'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {inc.status}
                  </span>
                </div>
                {inc.description && (
                  <p className="text-xs text-slate-600 mt-3 bg-slate-50/80 border border-slate-100 p-3 rounded-xl">
                    {inc.description}
                  </p>
                )}
                {inc.status !== 'Resolved' && (
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100">
                    <button
                      onClick={() =>
                        handleUpdateIncident(
                          inc.id,
                          { status: 'In Progress', priority: 'Critical' },
                          `Incident ${inc.id} escalated to Critical (In Progress).`
                        )
                      }
                      className="text-xs bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
                    >
                      Escalate
                    </button>
                    <button
                      onClick={() =>
                        handleUpdateIncident(
                          inc.id,
                          { status: 'Resolved' },
                          `Incident ${inc.id} marked as Resolved.`
                        )
                      }
                      className="text-xs bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showLogModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                  <AlertTriangle size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#202B75]">Log New Incident</h3>
                  <p className="text-[11px] text-slate-500">Creates a live incident record on the selected site</p>
                </div>
              </div>
              <button
                onClick={() => setShowLogModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleLogIncident} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Incident Title *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Perimeter gate lock damage"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#26BCEE]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Work Site *</label>
                <select
                  required
                  value={form.siteId}
                  onChange={e => setForm(prev => ({ ...prev, siteId: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#26BCEE]"
                >
                  <option value="">Select Site...</option>
                  {sites.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.clientName || 'Client'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={e => setForm(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#26BCEE]"
                  >
                    <option value="Security">Security</option>
                    <option value="Safety">Safety</option>
                    <option value="Housekeeping">Housekeeping</option>
                    <option value="Attendance">Attendance</option>
                    <option value="Equipment">Equipment</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={e => setForm(prev => ({ ...prev, priority: e.target.value }))}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#26BCEE]"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reported By</label>
                <input
                  type="text"
                  list="ops-incident-reporters"
                  value={form.reportedBy}
                  onChange={e => setForm(prev => ({ ...prev, reportedBy: e.target.value }))}
                  placeholder="Officer or supervisor name"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#26BCEE]"
                />
                <datalist id="ops-incident-reporters">
                  {employees.slice(0, 40).map(emp => (
                    <option key={emp.id} value={`${emp.name} (${emp.employeeCode})`} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe details, action required, and immediate containment..."
                  className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#26BCEE]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="h-9 px-4 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

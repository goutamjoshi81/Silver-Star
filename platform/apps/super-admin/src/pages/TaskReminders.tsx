import { useState, useEffect, useMemo } from 'react'
import { api } from '@mock/mockData'
import {
  Bell, CheckCircle2, Clock, Plus, Search, Send, Trash2, Users,
  AlertTriangle, RefreshCw, Calendar, X, Building2, Check
} from 'lucide-react'
import { ClientSearchSelect, EmployeeSearchSelect, SiteSearchSelect } from '../components/SearchableSelect'

export default function TaskReminders() {
  const [tasks, setTasks] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [clients, setClients] = useState<any[]>([])
  const [sites, setSites] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'In Progress' | 'Completed'>('All')
  const [employeeFilter, setEmployeeFilter] = useState('All')
  const [sendingAll, setSendingAll] = useState(false)

  // Assign Task Modal
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [assignTo, setAssignTo] = useState<'all_employees' | 'field_officers' | 'single'>('all_employees')
  const [targetEmployeeId, setTargetEmployeeId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [clientId, setClientId] = useState('')
  const [siteId, setSiteId] = useState('')
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('Medium')
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split('T')[0])
  const [dueTime, setDueTime] = useState('18:00')
  const [reminderFrequency, setReminderFrequency] = useState('Daily')

  const notify = (msg: string) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(null), 4500)
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const [tsks, emps, cls, sts] = await Promise.all([
        api.getEmployeeTasks().catch(() => []),
        api.getEmployees().catch(() => []),
        api.getClients().catch(() => []),
        api.getSites().catch(() => []),
      ])
      setTasks(Array.isArray(tsks) ? tsks : [])
      const empList = Array.isArray(emps) ? emps : []
      setEmployees(empList)
      if (empList.length > 0 && !targetEmployeeId) setTargetEmployeeId(empList[0].id)
      setClients(Array.isArray(cls) ? cls : [])
      setSites(Array.isArray(sts) ? sts : [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || creating) return
    setCreating(true)
    try {
      const res = await api.createEmployeeTask({
        assignTo,
        employeeId: assignTo === 'single' ? targetEmployeeId : undefined,
        title: title.trim(),
        description: description.trim(),
        clientId: clientId || undefined,
        siteId: siteId || undefined,
        priority,
        dueDate,
        dueTime,
        reminderFrequency,
        assignedBy: 'Super Admin',
      })
      setShowCreate(false)
      setTitle('')
      setDescription('')
      await loadData()
      notify(res.message || 'Task assigned and reminders enabled.')
    } catch (err: any) {
      notify(`Error: ${err.message}`)
    } finally {
      setCreating(false)
    }
  }

  const handleSendAllReminders = async (employeeId?: string) => {
    if (sendingAll) return
    setSendingAll(true)
    try {
      const res = await api.sendEmployeeTaskReminders(employeeId)
      await loadData()
      notify(res.message || `Sent ${res.sentCount} task reminder notification(s).`)
    } catch (err: any) {
      notify(`Error sending reminders: ${err.message}`)
    } finally {
      setSendingAll(false)
    }
  }

  const handleUpdateTask = async (taskId: string, patch: any) => {
    try {
      await api.updateEmployeeTask(taskId, patch)
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...patch } : t))
      notify('Task updated.')
    } catch (err: any) {
      notify(`Error updating task: ${err.message}`)
    }
  }

  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm('Delete this task?')) return
    try {
      await api.deleteEmployeeTask(taskId)
      setTasks(prev => prev.filter(t => t.id !== taskId))
      notify('Task deleted.')
    } catch (err: any) {
      notify(`Error deleting task: ${err.message}`)
    }
  }

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false
      if (employeeFilter !== 'All' && t.employeeId !== employeeFilter && t.employeeCode !== employeeFilter) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.employeeName || '').toLowerCase().includes(q) ||
        (t.employeeCode || '').toLowerCase().includes(q) ||
        (t.clientName || '').toLowerCase().includes(q) ||
        (t.siteName || '').toLowerCase().includes(q)
      )
    })
  }, [tasks, statusFilter, employeeFilter, search])

  const pendingCount = tasks.filter(t => t.status === 'Pending' || t.status === 'In Progress').length
  const completedCount = tasks.filter(t => t.status === 'Completed').length
  const highPriorityCount = tasks.filter(t => t.priority === 'High' && t.status !== 'Completed').length
  const totalRemindersSent = tasks.reduce((s, t) => s + Number(t.reminderCount || 0), 0)

  const filteredSites = clientId ? sites.filter(s => s.clientId === clientId) : sites

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#202B75]">Employee Tasks &amp; Automated Reminders</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Assign tasks to all employees or specific staff and send regular app notification reminders on open duties
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sendingAll}
            onClick={() => handleSendAllReminders()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60"
          >
            <Bell size={14} className={sendingAll ? 'animate-bounce' : ''} />
            <span>{sendingAll ? 'Sending Reminders...' : 'Remind All Employees Now'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#202B75] hover:bg-[#161f56] text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus size={14} className="text-[#26BCEE]" />
            <span>Assign Task &amp; Reminder</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-emerald-600 hover:text-emerald-900">
            <X size={14} />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>Open Tasks</span>
            <Clock size={15} className="text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-[#202B75] tabular-nums">{pendingCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Active reminders enabled</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>Completed Tasks</span>
            <CheckCircle2 size={15} className="text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums">{completedCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Finished by employees</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>High Priority Open</span>
            <AlertTriangle size={15} className="text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-600 tabular-nums">{highPriorityCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Urgent task alerts</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>Reminders Dispatched</span>
            <Send size={15} className="text-[#26BCEE]" />
          </div>
          <p className="text-2xl font-bold text-[#202B75] tabular-nums">{totalRemindersSent}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Plus night patrol &amp; roll-call alerts</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search task title, employee, badge ID, site..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-8 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#202B75]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-56">
            <EmployeeSearchSelect
              employees={employees}
              value={employeeFilter}
              onChange={setEmployeeFilter}
              includeAllOption={true}
              allOptionLabel={`All Employees (${employees.length})`}
              buttonClassName="!py-2"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="h-9 border border-slate-200 rounded-xl px-3 text-xs font-semibold text-slate-700 bg-white"
          >
            <option value="All">All Status</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
          <button
            type="button"
            onClick={loadData}
            className="h-9 w-9 flex items-center justify-center border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-gray-500">Loading employee tasks &amp; reminder schedules...</div>
        ) : filteredTasks.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-400 space-y-2">
            <Users size={28} className="mx-auto text-gray-300" />
            <p className="font-semibold text-gray-600">No tasks assigned yet.</p>
            <p>Click <strong>Assign Task &amp; Reminder</strong> above to assign tasks to all employees or specific staff.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 text-[10px] uppercase font-bold">
                <tr>
                  <th className="px-4 py-3 text-left">Employee</th>
                  <th className="px-4 py-3 text-left">Task &amp; Site</th>
                  <th className="px-4 py-3 text-left">Due Schedule</th>
                  <th className="px-4 py-3 text-left">Reminder Cadence</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredTasks.map(t => (
                  <tr key={t.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-bold text-gray-900">{t.employeeName}</p>
                      <p className="text-[10px] text-gray-500 font-mono">{t.employeeCode} · {t.designationName}</p>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          t.priority === 'High' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                          t.priority === 'Low' ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-700'
                        }`}>
                          {t.priority}
                        </span>
                        <span className="font-bold text-gray-900">{t.title}</span>
                      </div>
                      {t.description && <p className="text-[11px] text-gray-500 mt-0.5 truncate">{t.description}</p>}
                      {(t.siteName || t.clientName) && (
                        <p className="text-[10px] text-indigo-700 mt-0.5 flex items-center gap-1">
                          <Building2 size={10} /> {t.clientName || ''} {t.siteName ? `· ${t.siteName}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-mono font-semibold text-gray-800 flex items-center gap-1">
                        <Calendar size={11} className="text-gray-400" />
                        {t.dueDate || 'Today'} {t.dueTime ? `· ${t.dueTime}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <select
                        value={t.reminderFrequency || 'Daily'}
                        onChange={e => handleUpdateTask(t.id, { reminderFrequency: e.target.value })}
                        className="border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-semibold bg-white text-gray-700"
                      >
                        <option value="Daily">Daily</option>
                        <option value="Hourly">Hourly</option>
                        <option value="Every 4 Hours">Every 4 Hours</option>
                        <option value="Shift Start">Shift Start (12h)</option>
                        <option value="Once">Once</option>
                        <option value="Off">Off</option>
                      </select>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        Sent {t.reminderCount || 0}x
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <select
                        value={t.status}
                        onChange={e => handleUpdateTask(t.id, { status: e.target.value })}
                        className={`border rounded-lg px-2 py-1 text-[11px] font-bold ${
                          t.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          t.status === 'In Progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {t.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => handleSendAllReminders(t.employeeId)}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Send Reminder Now"
                          >
                            <Bell size={11} /> Remind
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(t.id)}
                          className="p-1 text-gray-400 hover:text-rose-600 rounded cursor-pointer"
                          title="Delete Task"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create & Assign Task Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl border border-gray-100 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Bell size={18} className="text-[#202B75]" />
                <h3 className="text-sm font-bold text-[#202B75]">Assign Employee Task &amp; Reminder</h3>
              </div>
              <button type="button" onClick={() => setShowCreate(false)} className="text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Assign To *</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'all_employees', label: 'All Employees' },
                    { id: 'field_officers', label: 'Field Officers' },
                    { id: 'single', label: 'Single Employee' },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAssignTo(opt.id as any)}
                      className={`py-2 px-2 rounded-xl font-bold border text-[11px] cursor-pointer ${
                        assignTo === opt.id
                          ? 'bg-[#202B75] text-white border-[#202B75]'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {assignTo === 'single' && (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Select Employee *</label>
                  <EmployeeSearchSelect
                    employees={employees}
                    value={targetEmployeeId}
                    onChange={setTargetEmployeeId}
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-gray-700 mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Complete Site Safety Check & Uniform Verification"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Instructions / Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Detailed checklist or instructions for assigned staff..."
                  className="w-full border border-gray-200 rounded-xl px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Client (Optional)</label>
                  <ClientSearchSelect
                    clients={clients}
                    value={clientId || 'All'}
                    onChange={v => {
                      setClientId(v === 'All' ? '' : v)
                      setSiteId('')
                    }}
                    includeAllOption={true}
                    allOptionLabel="All / General"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Site (Optional)</label>
                  <SiteSearchSelect
                    sites={filteredSites}
                    value={siteId || 'All'}
                    onChange={v => setSiteId(v === 'All' ? '' : v)}
                    includeAllOption={true}
                    allOptionLabel="Any / General"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={e => setPriority(e.target.value as any)}
                    className="w-full border border-gray-200 rounded-xl px-2.5 py-2 font-semibold bg-white"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Due Time</label>
                  <input
                    type="time"
                    value={dueTime}
                    onChange={e => setDueTime(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-2.5 py-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">App Reminder Schedule *</label>
                <select
                  value={reminderFrequency}
                  onChange={e => setReminderFrequency(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 font-semibold bg-white"
                >
                  <option value="Daily">Daily Reminder until Completed</option>
                  <option value="Hourly">Hourly Reminder</option>
                  <option value="Every 4 Hours">Every 4 Hours</option>
                  <option value="Shift Start">Every Shift (12 Hours)</option>
                  <option value="Once">One-Time Alert</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 border border-gray-200 rounded-xl font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 bg-[#202B75] hover:bg-[#161f56] text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={14} />
                  <span>{creating ? 'Assigning...' : 'Assign Task & Set Reminder'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

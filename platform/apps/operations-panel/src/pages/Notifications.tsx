import { useState, useEffect } from 'react'
import { api } from '@mock/mockData'
import {
  Bell, AlertTriangle, AlertCircle, Info, Check, Send, RefreshCw, X
} from 'lucide-react'
import { ClientSearchSelect, EmployeeSearchSelect } from '../components/SearchableSelect'

export default function Notifications() {
  const [list, setList] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [clients, setClients] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  // Broadcast form
  const [showCompose, setShowCompose] = useState(false)
  const [sending, setSending] = useState(false)
  const [targetScope, setTargetScope] = useState<'all' | 'all_employees' | 'all_clients' | 'employee' | 'client'>('all_employees')
  const [recipientId, setRecipientId] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState<'info' | 'warning' | 'error' | 'success'>('info')

  const notify = (msg: string) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(null), 4000)
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const [ntfs, emps, cls] = await Promise.all([
        api.getNotifications({ limit: 100 }).catch(() => []),
        api.getEmployees().catch(() => []),
        api.getClients().catch(() => []),
      ])
      setList(Array.isArray(ntfs) ? ntfs : [])
      const empList = Array.isArray(emps) ? emps : []
      const cliList = Array.isArray(cls) ? cls : []
      setEmployees(empList)
      setClients(cliList)
      if (!recipientId && empList.length > 0) setRecipientId(empList[0].id)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const markAllRead = async () => {
    try {
      await api.markAllNotificationsRead()
      setList(prev => prev.map(n => ({ ...n, read: true })))
      notify('All notifications marked as read.')
    } catch {}
  }

  const toggleRead = async (n: any) => {
    const nextRead = !n.read
    setList(prev => prev.map(item => item.id === n.id ? { ...item, read: nextRead } : item))
    try {
      await api.markNotificationRead(n.id, nextRead)
    } catch {}
  }

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !message.trim() || sending) return
    setSending(true)
    try {
      const res = await api.broadcastNotification({
        targetScope,
        recipientId: (targetScope === 'employee' || targetScope === 'client') ? recipientId : undefined,
        title: title.trim(),
        message: message.trim(),
        type,
      })
      setShowCompose(false)
      setTitle('')
      setMessage('')
      await loadData()
      notify(res.message || 'App notification sent.')
    } catch (err: any) {
      notify(`Error sending notification: ${err.message}`)
    } finally {
      setSending(false)
    }
  }

  const filtered = list.filter(n => categoryFilter === 'all' || (n.category || 'system') === categoryFilter)

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#202B75]">App Notifications &amp; Reminder Log</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Live employee task reminders, regular client payment reminders, and direct mobile app alerts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCompose(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#202B75] hover:bg-[#161f56] text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
          >
            <Send size={13} className="text-[#26BCEE]" /> Send App Notification
          </button>
          <button
            type="button"
            onClick={markAllRead}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 cursor-pointer"
          >
            <Check size={14} /> Mark All Read
          </button>
          <button
            type="button"
            onClick={loadData}
            className="p-2 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)}><X size={14} /></button>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'all', label: `All Alerts (${list.length})` },
          { id: 'task_reminder', label: 'Employee Task Reminders' },
          { id: 'payment_reminder', label: 'Client Payment Reminders' },
          { id: 'billing', label: 'Billing Updates' },
          { id: 'system', label: 'Broadcast / System' },
        ].map(cat => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              categoryFilter === cat.id
                ? 'bg-[#202B75] text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {loading ? (
          <div className="bg-white rounded-2xl p-8 text-center text-xs text-gray-500 border border-gray-100">Loading app notifications...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-xs text-gray-400 border border-gray-100">No notifications in this category yet.</div>
        ) : filtered.map(n => {
          const isError = n.type === 'error'
          const isWarning = n.type === 'warning'
          return (
            <div
              key={n.id}
              onClick={() => toggleRead(n)}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                n.read
                  ? 'bg-white border-gray-100 opacity-75'
                  : 'bg-white border-blue-200 shadow-sm ring-1 ring-blue-50'
              }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                isError ? 'bg-red-50 text-red-600' :
                isWarning ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-[#202B75]'
              }`}>
                {isError ? <AlertCircle size={16} /> :
                 isWarning ? <AlertTriangle size={16} /> : <Info size={16} />}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-gray-900">{n.title}</h4>
                    {n.category && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                        {String(n.category).replace(/_/g, ' ')}
                      </span>
                    )}
                    {n.recipientType && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                        {n.recipientType}{n.recipientId ? `: ${n.recipientId}` : ''}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : ''}
                  </span>
                </div>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">{n.message}</p>
              </div>

              {!n.read && (
                <div className="w-2 h-2 rounded-full bg-[#26BCEE] self-center flex-shrink-0" />
              )}
            </div>
          )
        })}
      </div>

      {/* Broadcast App Notification Modal */}
      {showCompose && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Bell size={18} className="text-[#202B75]" />
                <h3 className="text-sm font-bold text-[#202B75]">Send App Notification</h3>
              </div>
              <button type="button" onClick={() => setShowCompose(false)} className="text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleBroadcast} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Target Audience *</label>
                <select
                  value={targetScope}
                  onChange={e => {
                    const next = e.target.value as any
                    setTargetScope(next)
                    if (next === 'employee' && employees.length > 0) setRecipientId(employees[0].id)
                    if (next === 'client' && clients.length > 0) setRecipientId(clients[0].id)
                  }}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 font-semibold bg-white"
                >
                  <option value="all_employees">All Employees &amp; Field Officers</option>
                  <option value="all_clients">All Corporate Clients</option>
                  <option value="all">Everyone (All Mobile &amp; Web Users)</option>
                  <option value="employee">Specific Employee</option>
                  <option value="client">Specific Client</option>
                </select>
              </div>
              {targetScope === 'employee' && (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Select Employee</label>
                  <EmployeeSearchSelect employees={employees} value={recipientId} onChange={setRecipientId} />
                </div>
              )}
              {targetScope === 'client' && (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Select Client</label>
                  <ClientSearchSelect clients={clients} value={recipientId} onChange={setRecipientId} />
                </div>
              )}
              <div>
                <label className="block font-bold text-gray-700 mb-1">Notification Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Important Shift Briefing / Billing Notice"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 font-medium"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Message *</label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder="Enter message to display in user's mobile app..."
                  className="w-full border border-gray-200 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Alert Severity</label>
                <select
                  value={type}
                  onChange={e => setType(e.target.value as any)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 font-semibold bg-white"
                >
                  <option value="info">Info</option>
                  <option value="warning">Important / Warning</option>
                  <option value="success">Confirmation / Good News</option>
                  <option value="error">Urgent Alert</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowCompose(false)} className="px-4 py-2 border border-gray-200 rounded-xl font-semibold text-gray-600">Cancel</button>
                <button type="submit" disabled={sending} className="px-5 py-2 bg-[#202B75] text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer">
                  <Send size={13} /> {sending ? 'Sending...' : 'Send Notification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

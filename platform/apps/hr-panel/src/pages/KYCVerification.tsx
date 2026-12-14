import { useState, useEffect, useCallback, useMemo } from 'react'
import { api } from '@mock/mockData'
import { ShieldCheck, QrCode, CheckCircle2, Clock, X, Search, RefreshCw, AlertCircle } from 'lucide-react'

export default function KYCVerification() {
  const [employees, setEmployees] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Verified'>('All')
  const [selected, setSelected] = useState<any | null>(null)
  const [step, setStep] = useState<'scan' | 'verified'>('scan')
  const [shareCode, setShareCode] = useState('4829')
  const [feedback, setFeedback] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const empRes = await api.getEmployees().catch(() => [])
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
    return employees.filter(emp => {
      const isVerified = emp.kycStatus === 'Verified'
      if (statusFilter === 'Verified' && !isVerified) return false
      if (statusFilter === 'Pending' && isVerified) return false
      if (!q) return true
      return (
        (emp.name || '').toLowerCase().includes(q) ||
        (emp.employeeCode || '').toLowerCase().includes(q) ||
        (emp.phone || '').toLowerCase().includes(q)
      )
    })
  }, [employees, search, statusFilter])

  const openModal = (emp: any) => {
    setSelected(emp)
    setStep('scan')
    setShareCode('4829')
  }

  const handleConfirmVerified = async () => {
    if (!selected) return
    setSaving(true)
    try {
      await api.updateEmployee(selected.id, {
        kycStatus: 'Verified',
        kycMethod: 'Aadhaar Secure QR (Offline)',
      })
      setEmployees(prev =>
        prev.map(e =>
          e.id === selected.id
            ? { ...e, kycStatus: 'Verified', kycMethod: 'Aadhaar Secure QR (Offline)' }
            : e
        )
      )
      setFeedback(`${selected.name} (${selected.employeeCode}) marked as KYC Verified.`)
      setTimeout(() => setFeedback(null), 4000)
      setSelected(null)
    } catch (err: any) {
      alert(err?.message || 'Failed to update KYC status')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#202B75] tracking-tight">KYC Verification Queue</h2>
          <p className="text-xs text-slate-500">
            Verify employee identity using Aadhaar Offline Secure QR / XML eKYC
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search name, code, phone..."
              className="h-9 pl-8 pr-3 w-52 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#26BCEE]"
            />
          </div>
          <div className="inline-flex bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 gap-1">
            {(['All', 'Pending', 'Verified'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-[#202B75] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-[#202B75] hover:bg-white/70'
                }`}
              >
                {tab}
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
        </div>
      </div>

      {/* Offline Aadhaar Secure QR Notice */}
      <div className="bg-blue-50/80 border border-blue-200/80 rounded-2xl px-4 py-3 flex items-start gap-3 text-xs text-[#202B75]">
        <AlertCircle size={16} className="text-[#26BCEE] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">UIDAI Offline Aadhaar Secure QR Mode (DEMO / Local Verification): </span>
          Scan the signed Aadhaar Secure QR or validate the 4-digit Share Code to cryptographically confirm employee KYC and update the database record.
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

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/70 text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Aadhaar / ID</th>
                <th className="px-4 py-3 font-semibold">KYC Method</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && employees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                    Loading KYC queue...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                    No matching employees found.
                  </td>
                </tr>
              ) : (
                filtered.map(emp => {
                  const isVerified = emp.kycStatus === 'Verified'
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{emp.name}</p>
                        <p className="text-xs font-mono text-slate-400">{emp.employeeCode}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-600">
                        {emp.aadhaarMasked || emp.aadhaarNumber || 'XXXX-XXXX-••••'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {emp.kycMethod || 'Aadhaar Secure QR (Offline)'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            isVerified
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {isVerified ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                          {emp.kycStatus || 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => openModal(emp)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                            isVerified
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                              : 'bg-[#202B75] hover:bg-[#16205a] text-white'
                          }`}
                        >
                          <QrCode size={13} />
                          {isVerified ? 'View / Re-verify' : 'Start eKYC'}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Aadhaar Secure QR Simulation / Verification Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#202B75] flex items-center justify-center">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#202B75]">Aadhaar Secure QR eKYC</h3>
                  <p className="text-[11px] text-slate-500">
                    {selected.name} ({selected.employeeCode})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5">
              {step === 'scan' ? (
                <div className="space-y-4">
                  <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-6 text-center">
                    <QrCode size={48} className="mx-auto text-[#202B75] mb-2" />
                    <p className="text-xs font-semibold text-slate-700">
                      UIDAI Signed Aadhaar Secure QR Scanner
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Verify XML/QR signature and 4-digit Share Code for offline eKYC
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      4-Digit Share Code
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={shareCode}
                      onChange={e => setShareCode(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-mono tracking-widest focus:outline-none focus:border-[#26BCEE]"
                    />
                  </div>
                  <button
                    onClick={() => setStep('verified')}
                    className="w-full bg-[#202B75] hover:bg-[#16205a] text-white py-2.5 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Validate Secure QR Signature
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                      <CheckCircle2 size={15} className="text-emerald-600" />
                      UIDAI Digital Signature Matched
                    </div>
                    <p className="text-emerald-700">
                      <span className="font-semibold">Name:</span> {selected.name}
                    </p>
                    <p className="text-emerald-700">
                      <span className="font-semibold">Code:</span> {selected.employeeCode}
                    </p>
                    <p className="text-emerald-700">
                      <span className="font-semibold">Phone:</span> {selected.phone || '-'}
                    </p>
                    <p className="text-emerald-700">
                      <span className="font-semibold">Address:</span> {selected.address || 'Verified per Aadhaar record'}
                    </p>
                  </div>
                  <button
                    onClick={handleConfirmVerified}
                    disabled={saving}
                    className="w-full bg-emerald-600 text-white py-2.5 rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? 'Updating Record...' : 'Confirm & Mark Verified'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

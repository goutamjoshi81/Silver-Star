import { useState, useEffect, useMemo } from 'react'
import {
  api,
  exportToCorporateExcel,
  generateTaxInvoicePdf,
} from '@mock/mockData'
import {
  Receipt, CheckCircle2, Clock, FileText, Download,
  Upload, Plus, Building2, Calendar, FileSpreadsheet, X, Check,
  Search, Eye, Trash2, RefreshCw, Zap, Wallet, History, Bell
} from 'lucide-react'
import { ClientSearchSelect } from '../components/SearchableSelect'

export default function OpsBilling() {
  const [clients, setClients] = useState<any[]>([])
  const [contracts, setContracts] = useState<any[]>([])
  const [invoices, setInvoices] = useState<any[]>([])
  const [sites, setSites] = useState<any[]>([])
  const [deployments, setDeployments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<string | null>(null)

  // Filters & Search
  const [activeView, setActiveView] = useState<'clients' | 'ledger'>('clients')
  const [searchQuery, setSearchQuery] = useState('')
  const [clientFilter, setClientFilter] = useState<string>('All')
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Paid' | 'Overdue'>('All')
  const [billTypeFilter, setBillTypeFilter] = useState<'All' | 'Quick Bill' | 'Manual Upload' | 'Generated'>('All')

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [isQuickBillModalOpen, setIsQuickBillModalOpen] = useState(false)
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<any | null>(null)
  const [previousBillsClient, setPreviousBillsClient] = useState<any | null>(null)
  const [previewInvoice, setPreviewInvoice] = useState<any | null>(null)

  const currentMonthLabel = () =>
    new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  const todayIso = () => new Date().toISOString().split('T')[0]
  const plus15DaysIso = () => new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]

  // Manual Bill Upload State
  const [uploadClientId, setUploadClientId] = useState('')
  const [uploadInvNumber, setUploadInvNumber] = useState('')
  const [uploadMonth, setUploadMonth] = useState(currentMonthLabel())
  const [uploadDate, setUploadDate] = useState(todayIso())
  const [uploadDueDate, setUploadDueDate] = useState(plus15DaysIso())
  const [uploadSubtotal, setUploadSubtotal] = useState('')
  const [uploadIncludeGst, setUploadIncludeGst] = useState(true)
  const [uploadNotes, setUploadNotes] = useState('')
  const [uploadFileName, setUploadFileName] = useState('')
  const [uploadFileDataUrl, setUploadFileDataUrl] = useState('')
  const [uploadReminderFreq, setUploadReminderFreq] = useState('Daily')
  const [submittingUpload, setSubmittingUpload] = useState(false)

  // Quick Bill Generator State
  const [quickClientId, setQuickClientId] = useState('')
  const [quickInvNumber, setQuickInvNumber] = useState('')
  const [quickMonth, setQuickMonth] = useState(currentMonthLabel())
  const [quickDate, setQuickDate] = useState(todayIso())
  const [quickDueDate, setQuickDueDate] = useState(plus15DaysIso())
  const [quickSubtotal, setQuickSubtotal] = useState('')
  const [quickIncludeGst, setQuickIncludeGst] = useState(true)
  const [quickIsInterstate, setQuickIsInterstate] = useState(false)
  const [quickNotes, setQuickNotes] = useState('')
  const [quickReminderFreq, setQuickReminderFreq] = useState('Daily')
  const [submittingQuick, setSubmittingQuick] = useState(false)
  const [sendingReminders, setSendingReminders] = useState(false)

  // Confirm Payment Modal State
  const [payAmount, setPayAmount] = useState('')
  const [payDate, setPayDate] = useState(todayIso())
  const [payMode, setPayMode] = useState('Bank Transfer / NEFT')
  const [payRef, setPayRef] = useState('')
  const [payNotes, setPayNotes] = useState('')
  const [submittingPayment, setSubmittingPayment] = useState(false)

  const notify = (msg: string) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(null), 4500)
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const [cls, cons, invs, sts, deps] = await Promise.all([
        api.getClients().catch(() => []),
        api.getContracts().catch(() => []),
        api.getInvoices().catch(() => []),
        api.getSites().catch(() => []),
        api.getDeployments({ status: 'Active' }).catch(() => []),
      ])
      const liveClients = Array.isArray(cls) ? cls : []
      setClients(liveClients)
      setContracts(Array.isArray(cons) ? cons : [])
      setInvoices(Array.isArray(invs) ? invs : [])
      setSites(Array.isArray(sts) ? sts : [])
      setDeployments(Array.isArray(deps) ? deps.filter((d: any) => d.status === 'Active') : [])

      if (liveClients.length > 0 && !uploadClientId) {
        setUploadClientId(liveClients[0].id)
      }
      if (liveClients.length > 0 && !quickClientId) {
        setQuickClientId(liveClients[0].id)
      }
    } catch (err) {
      console.error('Error loading billing data:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const getClient = (clientId: string) => clients.find(c => c.id === clientId)

  const openQuickBillForClient = (client?: any) => {
    const target = client || clients[0]
    const cid = target?.id || ''
    const defaultAmt = Number(target?.monthlyBilling || contracts.find(c => c.clientId === cid)?.monthlyAmount || 0)
    setQuickClientId(cid)
    setQuickInvNumber(`SS-QB-${Date.now().toString().slice(-6)}`)
    setQuickMonth(currentMonthLabel())
    setQuickDate(todayIso())
    setQuickDueDate(plus15DaysIso())
    setQuickSubtotal(defaultAmt > 0 ? String(defaultAmt) : '')
    setQuickIncludeGst(true)
    setQuickIsInterstate(false)
    setQuickNotes(target ? `Monthly facility & security deployment billing for ${target.name}` : '')
    setIsQuickBillModalOpen(true)
  }

  const openUploadModalForClient = (client?: any) => {
    const target = client || clients[0]
    const cid = target?.id || ''
    const defaultAmt = Number(target?.monthlyBilling || 0)
    setUploadClientId(cid)
    setUploadInvNumber(`SS-MB-${Date.now().toString().slice(-6)}`)
    setUploadMonth(currentMonthLabel())
    setUploadDate(todayIso())
    setUploadDueDate(plus15DaysIso())
    setUploadSubtotal(defaultAmt > 0 ? String(defaultAmt) : '')
    setUploadIncludeGst(true)
    setUploadNotes('')
    setUploadFileName('')
    setUploadFileDataUrl('')
    setIsUploadModalOpen(true)
  }

  const handleManualFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      notify('File exceeds 10MB limit. Please choose a smaller PDF or image.')
      return
    }
    setUploadFileName(file.name)
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadFileDataUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleGenerateQuickBill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickClientId || submittingQuick) return
    const client = getClient(quickClientId)
    setSubmittingQuick(true)
    try {
      const created = await api.createInvoice({
        clientId: quickClientId,
        contractId: contracts.find(c => c.clientId === quickClientId)?.id,
        invoiceNumber: quickInvNumber,
        invoiceDate: quickDate,
        dueDate: quickDueDate,
        billingMonth: quickMonth,
        billType: 'Quick Bill',
        subtotal: Number(quickSubtotal) || 0,
        includeGst: quickIncludeGst,
        isInterstate: quickIsInterstate,
        notes: quickNotes || `Monthly manpower & security billing (${quickMonth})`,
        reminderEnabled: quickReminderFreq !== 'Off',
        reminderFrequency: quickReminderFreq,
        createdBy: 'Operations Manager',
      })
      await loadData()
      setIsQuickBillModalOpen(false)
      notify(`Quick Bill ${created.invoiceNumber} generated for ${client?.name || quickClientId} and synced to Client Portal.`)
    } catch (err: any) {
      notify(`Error generating quick bill: ${err.message}`)
    } finally {
      setSubmittingQuick(false)
    }
  }

  const handleUploadManualBill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadClientId || submittingUpload) return
    const client = getClient(uploadClientId)
    setSubmittingUpload(true)
    try {
      const created = await api.createInvoice({
        clientId: uploadClientId,
        contractId: contracts.find(c => c.clientId === uploadClientId)?.id,
        invoiceNumber: uploadInvNumber,
        invoiceDate: uploadDate,
        dueDate: uploadDueDate,
        billingMonth: uploadMonth,
        billType: 'Manual Upload',
        fileName: uploadFileName || 'manual_bill.pdf',
        gstBillFileUrl: uploadFileDataUrl || uploadFileName || 'manual_bill.pdf',
        subtotal: Number(uploadSubtotal) || 0,
        includeGst: uploadIncludeGst,
        notes: uploadNotes || `Manual uploaded bill (${uploadMonth})`,
        reminderEnabled: uploadReminderFreq !== 'Off',
        reminderFrequency: uploadReminderFreq,
        createdBy: 'Operations Manager',
      })
      await loadData()
      setIsUploadModalOpen(false)
      notify(`Manual bill ${created.invoiceNumber} uploaded for ${client?.name || uploadClientId}. Visible in Client Portal.`)
    } catch (err: any) {
      notify(`Error uploading manual bill: ${err.message}`)
    } finally {
      setSubmittingUpload(false)
    }
  }

  const openConfirmPaymentModal = (inv: any) => {
    setPaymentModalInvoice(inv)
    setPayAmount(String(inv.balanceAmount > 0 ? inv.balanceAmount : inv.totalAmount || 0))
    setPayDate(todayIso())
    setPayMode('Bank Transfer / NEFT')
    setPayRef('')
    setPayNotes('')
  }

  const handleConfirmPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!paymentModalInvoice || submittingPayment) return
    setSubmittingPayment(true)
    try {
      const existingPaid = Number(paymentModalInvoice.paidAmount) || 0
      const entered = Number(payAmount) || 0
      const cumulativePaid = existingPaid + entered
      const total = Number(paymentModalInvoice.totalAmount) || 0
      const res = await api.confirmInvoicePayment(paymentModalInvoice.id, {
        paidAmount: cumulativePaid,
        paymentDate: payDate,
        paymentMode: payMode,
        paymentReference: payRef,
        notes: payNotes,
        markAsPaid: cumulativePaid >= total - 0.01,
      })
      await loadData()
      setPaymentModalInvoice(null)
      notify(res.message || 'Payment confirmed successfully.')
    } catch (err: any) {
      notify(`Error confirming payment: ${err.message}`)
    } finally {
      setSubmittingPayment(false)
    }
  }

  const handleSendAllPaymentReminders = async (targetClientId?: string) => {
    if (sendingReminders) return
    setSendingReminders(true)
    try {
      const res = await api.sendAllPaymentReminders(targetClientId)
      await loadData()
      notify(res.message || `Sent ${res.sentCount} payment reminder(s) to client app.`)
    } catch (err: any) {
      notify(`Error sending payment reminders: ${err.message}`)
    } finally {
      setSendingReminders(false)
    }
  }

  const handleSendInvoiceReminder = async (inv: any) => {
    try {
      const res = await api.sendInvoicePaymentReminder(inv.id)
      await loadData()
      notify(res.message || `Payment reminder sent for ${inv.invoiceNumber}.`)
    } catch (err: any) {
      notify(`Reminder note: ${err.message}`)
    }
  }

  const handleUpdateReminderFreq = async (inv: any, freq: string) => {
    try {
      await api.updateInvoiceReminder(inv.id, { reminderEnabled: freq !== 'Off', reminderFrequency: freq })
      setInvoices(prev => prev.map(i => i.id === inv.id ? { ...i, reminderFrequency: freq, reminderEnabled: freq !== 'Off' } : i))
      notify(`Auto payment reminder for ${inv.invoiceNumber} set to "${freq}".`)
    } catch (err: any) {
      notify(`Error updating reminder cadence: ${err.message}`)
    }
  }

  const handleDeleteInvoice = async (inv: any) => {
    if (!window.confirm(`Delete invoice ${inv.invoiceNumber} for ${inv.clientName}?`)) return
    try {
      await api.deleteInvoice(inv.id)
      await loadData()
      notify(`Deleted invoice ${inv.invoiceNumber}.`)
    } catch (err: any) {
      notify(`Error deleting invoice: ${err.message}`)
    }
  }

  const handleDownloadInvoiceFile = (inv: any) => {
    const url = inv.gstBillFileUrl
    if (url && (url.startsWith('data:') || url.startsWith('http'))) {
      const a = document.createElement('a')
      a.href = url
      a.download = inv.fileName || `${inv.invoiceNumber}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      return
    }
    const client = getClient(inv.clientId)
    generateTaxInvoicePdf({
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      clientName: inv.clientName || client?.name || 'Corporate Client',
      clientAddress: inv.clientAddress || client?.address || '',
      subtotal: Number(inv.subtotal) || Number(inv.totalAmount) || 0,
      taxRate: (Number(inv.cgstRate) || 0) + (Number(inv.sgstRate) || 0) + (Number(inv.igstRate) || 0),
      serviceDescription: inv.notes || `Facility Security & Maintenance Services (${inv.billingMonth || inv.invoiceDate})`,
    })
  }

  // Enrich real DB clients with sites, deployments & billing summaries
  const clientCards = useMemo(() => {
    return clients
      .filter(c => {
        if (clientFilter !== 'All' && c.id !== clientFilter) return false
        if (!searchQuery.trim()) return true
        const q = searchQuery.toLowerCase()
        return (
          (c.name || '').toLowerCase().includes(q) ||
          (c.id || '').toLowerCase().includes(q) ||
          (c.contactPerson || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          invoices.some(inv => inv.clientId === c.id && (inv.invoiceNumber || '').toLowerCase().includes(q))
        )
      })
      .map(client => {
        const clientSites = sites.filter(s => s.clientId === client.id)
        const clientDeps = deployments.filter(d => d.clientId === client.id && !(d.designationName || '').toLowerCase().includes('field officer'))
        const clientInvs = invoices.filter(i => i.clientId === client.id)
        const totalBilled = clientInvs.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0)
        const totalPaid = clientInvs.reduce((s, i) => s + (i.status === 'Paid' ? Number(i.totalAmount) || 0 : Number(i.paidAmount) || 0), 0)
        const balanceDue = Math.max(0, totalBilled - totalPaid)
        const contract = contracts.find(cn => cn.clientId === client.id)
        const monthlyRate = Number(client.monthlyBilling || contract?.monthlyAmount || 0)
        return {
          client,
          siteCount: clientSites.length,
          deployedCount: clientDeps.length,
          invoices: clientInvs,
          totalBilled,
          totalPaid,
          balanceDue,
          monthlyRate,
        }
      })
  }, [clients, sites, deployments, invoices, contracts, clientFilter, searchQuery])

  // Filtered invoices ledger
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      if (clientFilter !== 'All' && inv.clientId !== clientFilter) return false
      if (statusFilter !== 'All' && inv.status !== statusFilter) return false
      if (billTypeFilter !== 'All' && (inv.billType || 'Generated') !== billTypeFilter) return false
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matches =
          (inv.invoiceNumber || '').toLowerCase().includes(q) ||
          (inv.clientName || '').toLowerCase().includes(q) ||
          (inv.billingMonth || '').toLowerCase().includes(q) ||
          (inv.notes || '').toLowerCase().includes(q) ||
          (inv.paymentReference || '').toLowerCase().includes(q)
        if (!matches) return false
      }
      return true
    })
  }, [invoices, clientFilter, statusFilter, billTypeFilter, searchQuery])

  // Top KPI totals from real invoices
  const totalBilledAll = invoices.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0)
  const totalPaidAll = invoices.reduce((s, i) => s + (i.status === 'Paid' ? Number(i.totalAmount) || 0 : Number(i.paidAmount) || 0), 0)
  const totalDueAll = Math.max(0, totalBilledAll - totalPaidAll)

  const handleExportBillingLedger = () => {
    exportToCorporateExcel({
      title: 'Operations Client Billing & Payment Ledger',
      subtitle: 'Live corporate client bills, manual uploads, and payment confirmation status',
      category: 'OPERATIONS COMMERCIAL AUDIT',
      kpis: [
        { label: 'Active Corporate Clients', value: clients.length },
        { label: 'Total Invoices Issued', value: invoices.length },
        { label: 'Total Billed (INR)', value: `₹${totalBilledAll.toLocaleString('en-IN')}` },
        { label: 'Confirmed Paid (INR)', value: `₹${totalPaidAll.toLocaleString('en-IN')}` },
        { label: 'Pending Balance (INR)', value: `₹${totalDueAll.toLocaleString('en-IN')}` },
      ],
      columns: [
        { header: 'Sl No', key: 'sl_no', align: 'center' },
        { header: 'Invoice No', key: 'invoiceNumber' },
        { header: 'Type', key: 'billType', align: 'center' },
        { header: 'Client Name', key: 'clientName' },
        { header: 'Billing Month', key: 'billingMonth', align: 'center' },
        { header: 'Invoice Date', key: 'invoiceDate', align: 'center' },
        { header: 'Due Date', key: 'dueDate', align: 'center' },
        { header: 'Base Amount (INR)', key: 'subtotal', align: 'right', format: v => `₹${Number(v || 0).toLocaleString('en-IN')}` },
        { header: 'Total Amount (INR)', key: 'totalAmount', align: 'right', format: v => `₹${Number(v || 0).toLocaleString('en-IN')}` },
        { header: 'Paid Amount (INR)', key: 'paidAmount', align: 'right', format: v => `₹${Number(v || 0).toLocaleString('en-IN')}` },
        { header: 'Status', key: 'status', align: 'center' },
        { header: 'Payment Date', key: 'paymentDate', align: 'center', format: v => v || '—' },
      ],
      data: filteredInvoices,
      filename: `SilverStar_Client_Billing_${todayIso()}`,
      notes: 'Includes quick generated GST bills and manually uploaded client bills.',
    })
    notify('Billing ledger exported to Excel CSV.')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#202B75]">Client Billing &amp; Invoices Control</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Live client accounts, quick bill generation, manual bill uploads synced to Client Portal, and payment confirmations
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sendingReminders}
            onClick={() => handleSendAllPaymentReminders()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            <Bell size={14} className={sendingReminders ? 'animate-bounce' : ''} />
            <span>{sendingReminders ? 'Sending...' : 'Send Payment Reminders'}</span>
          </button>
          <button
            onClick={() => openQuickBillForClient()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 shadow-sm transition-all cursor-pointer"
          >
            <Zap size={14} /> Generate Quick Bill
          </button>
          <button
            onClick={() => openUploadModalForClient()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#202B75] text-white rounded-xl text-xs font-bold hover:bg-[#161f56] shadow-sm transition-all cursor-pointer"
          >
            <Upload size={14} className="text-[#26BCEE]" /> Upload Manual Bill
          </button>
          <button
            onClick={handleExportBillingLedger}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-700 text-white rounded-xl text-xs font-semibold hover:bg-emerald-800 shadow-sm transition-all cursor-pointer"
          >
            <FileSpreadsheet size={14} /> Export Ledger
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl flex items-center justify-between shadow-sm">
          <span className="font-semibold flex items-center gap-2">
            <CheckCircle2 size={15} className="text-emerald-600" />
            {feedback}
          </span>
          <button onClick={() => setFeedback(null)} className="text-[11px] underline">Dismiss</button>
        </div>
      )}

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 tabular-nums">
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold text-slate-500">Live Clients</p>
          <p className="text-xl font-black text-[#202B75] mt-0.5">{clients.length}</p>
          <p className="text-[10px] text-slate-400">Active corporate accounts</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold text-slate-500">Total Billed</p>
          <p className="text-xl font-black text-[#202B75] mt-0.5">₹{totalBilledAll.toLocaleString('en-IN')}</p>
          <p className="text-[10px] text-slate-400">{invoices.length} invoices generated/uploaded</p>
        </div>
        <div className="bg-white rounded-xl border border-emerald-200/80 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold text-emerald-700">Confirmed Paid</p>
          <p className="text-xl font-black text-emerald-700 mt-0.5">₹{totalPaidAll.toLocaleString('en-IN')}</p>
          <p className="text-[10px] text-emerald-600">{invoices.filter(i => i.status === 'Paid').length} settled bills</p>
        </div>
        <div className="bg-white rounded-xl border border-amber-200/80 p-4 shadow-2xs">
          <p className="text-[11px] font-semibold text-amber-700">Pending Receivable</p>
          <p className="text-xl font-black text-amber-700 mt-0.5">₹{totalDueAll.toLocaleString('en-IN')}</p>
          <p className="text-[10px] text-amber-600">{invoices.filter(i => i.status !== 'Paid').length} awaiting confirmation</p>
        </div>
      </div>

      {/* Unified View Switcher + Search & Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setActiveView('clients')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'clients' ? 'bg-[#202B75] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 size={13} />
              <span>Corporate Clients ({clientCards.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ledger')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'ledger' ? 'bg-[#202B75] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt size={13} />
              <span>Invoices &amp; Previous Bills ({filteredInvoices.length})</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Quick bills &amp; manual uploads appear automatically in Client Portal
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search client name, invoice no, month, UTR ref..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-8 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#202B75]"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <ClientSearchSelect
                clients={clients}
                value={clientFilter}
                onChange={setClientFilter}
                includeAllOption={true}
                allOptionLabel={`All Clients (${clients.length})`}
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
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
            </select>

            <select
              value={billTypeFilter}
              onChange={e => setBillTypeFilter(e.target.value as any)}
              className="h-9 border border-slate-200 rounded-xl px-3 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="All">All Bill Types</option>
              <option value="Quick Bill">Quick Bill</option>
              <option value="Manual Upload">Manual Upload</option>
              <option value="Generated">Generated</option>
            </select>

            <button
              onClick={loadData}
              disabled={loading}
              className="h-9 w-9 flex items-center justify-center border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* Actual Client Accounts Grid */}
      {activeView === 'clients' && (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#202B75] flex items-center gap-2">
            <Building2 size={16} /> Corporate Clients Billing Overview ({clientCards.length})
          </h3>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500">
            Loading live corporate clients &amp; billing records...
          </div>
        ) : clientCards.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-400">
            No matching corporate clients found in the database.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {clientCards.map(({ client, siteCount, deployedCount, invoices: cInvs, totalBilled, totalPaid, balanceDue, monthlyRate }) => (
              <div key={client.id} className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 space-y-4 hover:border-[#202B75]/40 transition-all">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-blue-50 text-[#202B75] font-bold rounded border border-blue-200">
                      {client.id}
                    </span>
                    <h4 className="font-bold text-gray-900 mt-1.5 text-sm">{client.name}</h4>
                    <p className="text-[11px] text-gray-500">{client.contactPerson || 'POC N/A'} · {client.phone || ''}</p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {client.status || 'Active'}
                  </span>
                </div>

                <div className="space-y-1.5 py-2.5 border-y border-gray-100 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Monthly Contract Rate:</span>
                    <span className="font-bold text-[#202B75]">₹{monthlyRate.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Sites / Deployed Staff:</span>
                    <span className="font-semibold text-gray-700">{siteCount} Sites · {deployedCount} Staff</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Billed / Paid:</span>
                    <span className="font-semibold text-gray-800">
                      ₹{totalBilled.toLocaleString('en-IN')} / <span className="text-emerald-700">₹{totalPaid.toLocaleString('en-IN')}</span>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Pending Balance:</span>
                    <span className={`font-bold ${balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                      ₹{balanceDue.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => openQuickBillForClient(client)}
                    className="flex-1 py-1.5 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Zap size={12} /> Quick Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => openUploadModalForClient(client)}
                    className="flex-1 py-1.5 px-2.5 bg-blue-50 hover:bg-blue-100 text-[#202B75] border border-blue-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload size={12} /> Manual Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviousBillsClient({ client, invoices: cInvs })}
                    className="w-full py-1.5 px-2.5 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <History size={12} /> View Previous Bills ({cInvs.length})
                  </button>
                  {balanceDue > 0 && (
                    <button
                      type="button"
                      disabled={sendingReminders}
                      onClick={() => handleSendAllPaymentReminders(client.id)}
                      className="w-full py-1.5 px-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Bell size={12} /> Send Payment Reminder (₹{balanceDue.toLocaleString('en-IN')})
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Bills & Invoices Ledger Table */}
      {activeView === 'ledger' && (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#202B75] flex items-center gap-2">
              <Receipt size={16} /> Issued Invoices &amp; Previous Bills Ledger ({filteredInvoices.length})
            </h3>
            <p className="text-xs text-gray-400">Quick bills and uploaded manual bills automatically sync to each Client Portal</p>
          </div>
        </div>

        {filteredInvoices.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-400 space-y-2">
            <Receipt size={28} className="mx-auto text-gray-300" />
            <p className="font-semibold text-gray-600">No bills match the current filters.</p>
            <p>Use <strong>Generate Quick Bill</strong> or <strong>Upload Manual Bill</strong> above to issue a bill.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 text-[10px] uppercase font-bold">
                <tr>
                  <th className="px-4 py-3 text-left">Invoice No &amp; Type</th>
                  <th className="px-4 py-3 text-left">Client Account</th>
                  <th className="px-4 py-3 text-left">Month / Dates</th>
                  <th className="px-4 py-3 text-left">Base &amp; Tax</th>
                  <th className="px-4 py-3 text-left">Total / Paid (₹)</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredInvoices.map(inv => {
                  const isPaid = inv.status === 'Paid'
                  const hasFile = inv.gstBillFileUrl && (inv.gstBillFileUrl.startsWith('data:') || inv.gstBillFileUrl.startsWith('http'))
                  return (
                    <tr key={inv.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#202B75]">{inv.invoiceNumber}</div>
                        <span className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          inv.billType === 'Manual Upload'
                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}>
                          {inv.billType || 'Generated'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-gray-900">{inv.clientName}</div>
                        <div className="text-[10px] text-gray-400 font-mono">{inv.clientId}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-gray-800">{inv.billingMonth || inv.invoiceDate}</div>
                        <div className="text-[10px] text-gray-400 font-mono">Issued {inv.invoiceDate} · Due {inv.dueDate}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <div>Base: ₹{Number(inv.subtotal || 0).toLocaleString('en-IN')}</div>
                        <div className="text-gray-400">
                          GST: ₹{((Number(inv.cgstAmount) || 0) + (Number(inv.sgstAmount) || 0) + (Number(inv.igstAmount) || 0)).toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <div className="font-bold text-[#202B75] text-sm">₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-[10px] text-emerald-700">
                          Paid: ₹{Number(inv.paidAmount || 0).toLocaleString('en-IN')}
                          {inv.paymentDate ? ` (${inv.paymentDate})` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {isPaid ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                          {inv.status}
                        </span>
                        {inv.paymentReference && (
                          <div className="text-[10px] text-gray-400 font-mono mt-0.5">Ref: {inv.paymentReference}</div>
                        )}
                        {!isPaid && (
                          <div className="mt-1 flex items-center gap-1">
                            <select
                              value={inv.reminderFrequency || 'Daily'}
                              onChange={e => handleUpdateReminderFreq(inv, e.target.value)}
                              className="text-[10px] font-semibold border border-amber-200 bg-amber-50/70 text-amber-900 rounded px-1.5 py-0.5"
                              title="Regular payment reminder frequency"
                            >
                              <option value="Daily">Remind Daily</option>
                              <option value="Every 6 Hours">Every 6 Hours</option>
                              <option value="Every 3 Days">Every 3 Days</option>
                              <option value="Weekly">Weekly</option>
                              <option value="Off">Reminders Off</option>
                            </select>
                            <span className="text-[9px] text-gray-400">{inv.reminderCount || 0}x</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {!isPaid && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSendInvoiceReminder(inv)}
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                title="Send payment reminder notification to client app"
                              >
                                <Bell size={11} /> Remind
                              </button>
                              <button
                                type="button"
                                onClick={() => openConfirmPaymentModal(inv)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Wallet size={11} /> Confirm Paid
                              </button>
                            </>
                          )}
                          {hasFile && (
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Eye size={11} /> View
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDownloadInvoiceFile(inv)}
                            className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-[#202B75] border border-blue-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Download size={11} /> {hasFile ? 'File' : 'PDF'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteInvoice(inv)}
                            className="p-1 text-gray-400 hover:text-red-600 rounded cursor-pointer"
                            title="Delete Bill"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* 1. GENERATE QUICK BILL MODAL */}
      {isQuickBillModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleGenerateQuickBill} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-[#202B75] flex items-center gap-1.5">
                  <Zap size={16} className="text-indigo-600" /> Generate Quick Bill
                </h3>
                <p className="text-xs text-gray-400">Create a live bill for a corporate client &amp; push to Client Portal</p>
              </div>
              <button type="button" onClick={() => setIsQuickBillModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Client Account *</label>
                <ClientSearchSelect
                  clients={clients}
                  value={quickClientId}
                  onChange={(cid) => {
                    setQuickClientId(cid)
                    const cl = getClient(cid)
                    if (cl?.monthlyBilling) setQuickSubtotal(String(cl.monthlyBilling))
                  }}
                  placeholder="Search corporate client..."
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Invoice Number *</label>
                <input type="text" value={quickInvNumber} onChange={e => setQuickInvNumber(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono font-bold" required />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Billing Month *</label>
                <input type="text" value={quickMonth} onChange={e => setQuickMonth(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2" required />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Invoice Date *</label>
                <input type="date" value={quickDate} onChange={e => setQuickDate(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono" required />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Due Date *</label>
                <input type="date" value={quickDueDate} onChange={e => setQuickDueDate(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono" required />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Taxable Base Amount (INR ₹) *</label>
                <input type="number" min={1} step="0.01" value={quickSubtotal} onChange={e => setQuickSubtotal(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono font-bold" required />
              </div>
              <div className="col-span-2 flex items-center gap-4">
                <label className="flex items-center gap-1.5 font-semibold text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={quickIncludeGst} onChange={e => setQuickIncludeGst(e.target.checked)} />
                  Include 18% GST
                </label>
                {quickIncludeGst && (
                  <label className="flex items-center gap-1.5 font-semibold text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={quickIsInterstate} onChange={e => setQuickIsInterstate(e.target.checked)} />
                    Interstate IGST (18%)
                  </label>
                )}
              </div>
              <div className="col-span-2 bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1">
                <div className="flex justify-between text-gray-600">
                  <span>Base Amount:</span>
                  <span className="font-mono">₹{(Number(quickSubtotal) || 0).toLocaleString('en-IN')}</span>
                </div>
                {quickIncludeGst && (
                  <div className="flex justify-between text-gray-600">
                    <span>{quickIsInterstate ? 'IGST (18%):' : 'CGST (9%) + SGST (9%):'}</span>
                    <span className="font-mono">₹{((Number(quickSubtotal) || 0) * 0.18).toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#202B75] font-bold border-t pt-1">
                  <span>Grand Total (INR ₹):</span>
                  <span className="font-mono text-sm">₹{((Number(quickSubtotal) || 0) * (quickIncludeGst ? 1.18 : 1)).toLocaleString('en-IN')}</span>
                </div>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Description / Notes</label>
                <input type="text" value={quickNotes} onChange={e => setQuickNotes(e.target.value)} placeholder="Monthly security & housekeeping deployment charges" className="w-full border border-gray-200 rounded-lg p-2" />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Client Payment Reminder Schedule</label>
                <select value={quickReminderFreq} onChange={e => setQuickReminderFreq(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-semibold bg-white">
                  <option value="Daily">Daily Payment Reminder (Recommended)</option>
                  <option value="Every 6 Hours">Every 6 Hours</option>
                  <option value="Every 3 Days">Every 3 Days</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Off">Off</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button type="button" onClick={() => setIsQuickBillModalOpen(false)} className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={submittingQuick} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 cursor-pointer">
                {submittingQuick ? 'Generating...' : 'Generate & Publish Bill'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. UPLOAD MANUAL BILL MODAL */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleUploadManualBill} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-[#202B75] flex items-center gap-1.5">
                  <Upload size={16} /> Upload Manual Bill / Invoice
                </h3>
                <p className="text-xs text-gray-400">Upload PDF/Image bill — appears directly in Client Portal app &amp; web</p>
              </div>
              <button type="button" onClick={() => setIsUploadModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Client Account *</label>
                <ClientSearchSelect
                  clients={clients}
                  value={uploadClientId}
                  onChange={setUploadClientId}
                  placeholder="Search corporate client..."
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Bill / Invoice No *</label>
                <input type="text" value={uploadInvNumber} onChange={e => setUploadInvNumber(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono font-bold" required />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Billing Month *</label>
                <input type="text" value={uploadMonth} onChange={e => setUploadMonth(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2" required />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Bill Date *</label>
                <input type="date" value={uploadDate} onChange={e => setUploadDate(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono" required />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Due Date *</label>
                <input type="date" value={uploadDueDate} onChange={e => setUploadDueDate(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono" required />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Bill Amount (INR ₹) *</label>
                <input type="number" min={1} step="0.01" value={uploadSubtotal} onChange={e => setUploadSubtotal(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono font-bold" required />
                <label className="flex items-center gap-1.5 mt-2 font-semibold text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={uploadIncludeGst} onChange={e => setUploadIncludeGst(e.target.checked)} />
                  Add 18% GST on top (uncheck if uploaded bill amount is already final total)
                </label>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Attach Bill Document (PDF / JPG / PNG) *</label>
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center bg-gray-50/50">
                  <Upload size={22} className="mx-auto text-gray-400 mb-1" />
                  <p className="text-xs text-gray-700 font-semibold">{uploadFileName || 'Select scanned bill or PDF invoice'}</p>
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden" id="opsManualBillFile" onChange={handleManualFileSelect} />
                  <label htmlFor="opsManualBillFile" className="inline-block mt-2 px-3 py-1 bg-white border border-gray-300 rounded text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-50">
                    Choose File
                  </label>
                </div>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Notes</label>
                <input type="text" value={uploadNotes} onChange={e => setUploadNotes(e.target.value)} placeholder="Optional remarks visible to client" className="w-full border border-gray-200 rounded-lg p-2" />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-gray-700 mb-1">Client Payment Reminder Schedule</label>
                <select value={uploadReminderFreq} onChange={e => setUploadReminderFreq(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-semibold bg-white">
                  <option value="Daily">Daily Payment Reminder (Recommended)</option>
                  <option value="Every 6 Hours">Every 6 Hours</option>
                  <option value="Every 3 Days">Every 3 Days</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Off">Off</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button type="button" onClick={() => setIsUploadModalOpen(false)} className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={submittingUpload} className="px-4 py-2 bg-[#202B75] text-white rounded-lg text-xs font-bold hover:bg-[#161f56] cursor-pointer">
                {submittingUpload ? 'Uploading...' : 'Upload & Publish to Client Portal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. CONFIRM AMOUNT PAID MODAL */}
      {paymentModalInvoice && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmPaymentSubmit} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-emerald-700 flex items-center gap-1.5">
                  <Wallet size={16} /> Confirm Amount Paid
                </h3>
                <p className="text-xs text-gray-500">
                  {paymentModalInvoice.invoiceNumber} · {paymentModalInvoice.clientName}
                </p>
              </div>
              <button type="button" onClick={() => setPaymentModalInvoice(null)} className="p-1 text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 flex justify-between">
                <span>Invoice Total / Balance Due:</span>
                <span className="font-mono font-bold text-[#202B75]">
                  ₹{Number(paymentModalInvoice.totalAmount || 0).toLocaleString('en-IN')} / ₹{Number(paymentModalInvoice.balanceAmount ?? paymentModalInvoice.totalAmount ?? 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Amount Received Now (INR ₹) *</label>
                <input type="number" min={1} step="0.01" value={payAmount} onChange={e => setPayAmount(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono font-bold" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Payment Date *</label>
                  <input type="date" value={payDate} onChange={e => setPayDate(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 font-mono" required />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Payment Mode *</label>
                  <select value={payMode} onChange={e => setPayMode(e.target.value)} className="w-full border border-gray-200 rounded-lg p-2 bg-white">
                    <option>Bank Transfer / NEFT</option>
                    <option>RTGS / IMPS</option>
                    <option>UPI</option>
                    <option>Cheque</option>
                    <option>Cash</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">UTR / Transaction Reference</label>
                <input type="text" value={payRef} onChange={e => setPayRef(e.target.value)} placeholder="e.g. UTR123456789" className="w-full border border-gray-200 rounded-lg p-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Payment Notes</label>
                <input type="text" value={payNotes} onChange={e => setPayNotes(e.target.value)} placeholder="Optional confirmation remarks" className="w-full border border-gray-200 rounded-lg p-2" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button type="button" onClick={() => setPaymentModalInvoice(null)} className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={submittingPayment} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Check size={13} /> {submittingPayment ? 'Confirming...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. VIEW PREVIOUS BILLS FOR CLIENT MODAL */}
      {previousBillsClient && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-[#202B75]">
                  Previous Bills — {previousBillsClient.client.name}
                </h3>
                <p className="text-xs text-gray-400">Complete invoice &amp; manual bill history for {previousBillsClient.client.id}</p>
              </div>
              <button type="button" onClick={() => setPreviousBillsClient(null)} className="p-1 text-gray-400 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5">
              {previousBillsClient.invoices.length === 0 ? (
                <div className="py-10 text-center text-xs text-gray-400">No bills issued for this client yet.</div>
              ) : (
                previousBillsClient.invoices.map((inv: any) => (
                  <div key={inv.id} className="border border-gray-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#202B75]">{inv.invoiceNumber}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">{inv.billType}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          inv.status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {inv.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {inv.billingMonth || inv.invoiceDate} · Issued {inv.invoiceDate} · Due {inv.dueDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#202B75]">
                        ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                      </span>
                      {inv.status !== 'Paid' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPreviousBillsClient(null)
                            openConfirmPaymentModal(inv)
                          }}
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          Confirm Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadInvoiceFile(inv)}
                        className="px-2.5 py-1 bg-blue-50 text-[#202B75] border border-blue-200 rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        Download
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. PREVIEW UPLOADED BILL MODAL */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-3 bg-[#202B75] text-white flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold">{previewInvoice.invoiceNumber} — {previewInvoice.clientName}</h4>
                <p className="text-[11px] text-blue-200">{previewInvoice.fileName || 'Uploaded Manual Bill'}</p>
              </div>
              <button type="button" onClick={() => setPreviewInvoice(null)} className="text-white/80 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 bg-gray-100 max-h-[70vh] overflow-auto text-center">
              {String(previewInvoice.gstBillFileUrl || '').startsWith('data:image/') ? (
                <img src={previewInvoice.gstBillFileUrl} alt={previewInvoice.invoiceNumber} className="max-w-full mx-auto rounded-lg shadow" />
              ) : String(previewInvoice.gstBillFileUrl || '').startsWith('data:application/pdf') ? (
                <iframe src={previewInvoice.gstBillFileUrl} title={previewInvoice.invoiceNumber} className="w-full h-[60vh] rounded-lg bg-white" />
              ) : (
                <div className="py-10 text-xs text-gray-500">Preview unavailable for this file format. Use Download below.</div>
              )}
            </div>
            <div className="p-3 border-t flex justify-end gap-2 bg-white">
              <button type="button" onClick={() => handleDownloadInvoiceFile(previewInvoice)} className="px-4 py-2 bg-[#202B75] text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Download size={13} /> Download Bill
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

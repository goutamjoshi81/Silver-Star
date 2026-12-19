import { useState, useEffect, useMemo, useCallback } from 'react'
import { api, exportToCorporateExcel, exportToCorporatePdf } from '@mock/mockData'
import {
  Building2,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Search,
  ArrowUpDown,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  UserCheck,
  MapPin,
  Smartphone,
  ShieldCheck,
  Shield,
  Filter,
  UserX,
  Sparkles,
  Camera,
  Eye,
  Check,
  X,
} from 'lucide-react'
import { ClientSearchSelect } from '../components/SearchableSelect'

export default function AttendanceMonitor() {
  const getTodayStr = () => new Date().toISOString().split('T')[0]
  const getYesterdayStr = () => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    return d.toISOString().split('T')[0]
  }

  // Filters & Controls
  const [activeTab, setActiveTab] = useState<'staff' | 'field_officers'>('staff')
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr())
  const [selectedClientId, setSelectedClientId] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'Present' | 'Absent' | 'Late'>('all')
  const [sourceFilter, setSourceFilter] = useState<'all' | 'Excel' | 'Mobile'>('all')
  const [sortBy, setSortBy] = useState<'client_asc' | 'client_desc' | 'name_asc' | 'time_desc'>('client_asc')

  // Data states
  const [records, setRecords] = useState<any[]>([])
  const [clients, setClients] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<{ url: string; record: any } | null>(null)
  const [approvingPhotoId, setApprovingPhotoId] = useState<string | null>(null)
  const [approvalToast, setApprovalToast] = useState<string | null>(null)

  // Load clients list once
  useEffect(() => {
    api.getClients()
      .then(res => {
        if (Array.isArray(res)) setClients(res)
      })
      .catch(err => console.error('Failed to load clients:', err))
  }, [])

  // Fetch attendance records from backend
  const fetchAttendance = useCallback(async () => {
    try {
      setIsRefreshing(true)
      const params: any = {
        date: selectedDate,
        sortBy: sortBy.startsWith('client') ? 'client' : sortBy === 'name_asc' ? 'employee' : 'punchIn',
        order: sortBy.includes('desc') ? 'desc' : 'asc',
      }
      if (selectedClientId && selectedClientId !== 'All') {
        params.clientId = selectedClientId
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim()
      }

      const data = await api.getAttendance(params)
      setRecords(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching attendance:', err)
      setRecords([])
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }, [selectedDate, selectedClientId, searchQuery, sortBy])

  useEffect(() => {
    fetchAttendance()
  }, [fetchAttendance])

  const handleAttendancePhotoApproval = async (recordId: string, status: 'Approved' | 'Rejected') => {
    if (approvingPhotoId || !recordId || String(recordId).startsWith('ABS_')) return
    setApprovingPhotoId(recordId)
    try {
      const res = await api.approveAttendancePhoto(recordId, { status, approvedBy: 'Ops Admin' })
      setRecords(prev =>
        prev.map(r =>
          r.id === recordId
            ? { ...r, photoApprovalStatus: res.photoApprovalStatus || status, photoApprovedBy: 'Ops Admin' }
            : r
        )
      )
      setPhotoPreview(prev =>
        prev && prev.record?.id === recordId
          ? { ...prev, record: { ...prev.record, photoApprovalStatus: res.photoApprovalStatus || status, photoApprovedBy: 'Ops Admin' } }
          : prev
      )
      setApprovalToast(status === 'Approved' ? '✓ Attendance photo approved for mobile app.' : 'Attendance photo rejected and hidden from mobile app.')
    } catch (err: any) {
      setApprovalToast(`Error updating approval: ${err.message}`)
    } finally {
      setApprovingPhotoId(null)
      setTimeout(() => setApprovalToast(null), 4000)
    }
  }

  // Filter records client-side for immediate responsive interactions
  const filteredRecords = useMemo(() => {
    return records.filter(rec => {
      // Status filter
      if (statusFilter !== 'all' && rec.status !== statusFilter) {
        return false
      }
      // Source filter
      if (sourceFilter === 'Excel' && rec.punchType !== 'Excel Upload') {
        return false
      }
      if (sourceFilter === 'Mobile' && rec.punchType === 'Excel Upload') {
        return false
      }
      // Search filter (in case user types fast before backend query debounce)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchesEmp = (rec.employeeName || '').toLowerCase().includes(q)
        const matchesCode = (rec.employeeCode || '').toLowerCase().includes(q)
        const matchesClient = (rec.clientName || '').toLowerCase().includes(q)
        const matchesSite = (rec.siteName || '').toLowerCase().includes(q)
        if (!matchesEmp && !matchesCode && !matchesClient && !matchesSite) {
          return false
        }
      }
      return true
    }).sort((a, b) => {
      if (sortBy === 'client_asc') {
        return (a.clientName || '').localeCompare(b.clientName || '') || (a.employeeName || '').localeCompare(b.employeeName || '')
      }
      if (sortBy === 'client_desc') {
        return (b.clientName || '').localeCompare(a.clientName || '') || (a.employeeName || '').localeCompare(b.employeeName || '')
      }
      if (sortBy === 'name_asc') {
        return (a.employeeName || '').localeCompare(b.employeeName || '')
      }
      if (sortBy === 'time_desc') {
        return (b.punchIn || '').localeCompare(a.punchIn || '')
      }
      return 0
    })
  }, [records, statusFilter, sourceFilter, searchQuery, sortBy])

  // Split filtered records between Staff Attendance & Field Officers Attendance
  const staffRecordsAll = useMemo(() => records.filter(r => !r.isFieldOfficer), [records])
  const officerRecordsAll = useMemo(() => records.filter(r => !!r.isFieldOfficer), [records])

  const tabFilteredRecords = useMemo(() => {
    return filteredRecords.filter(rec => (activeTab === 'field_officers' ? !!rec.isFieldOfficer : !rec.isFieldOfficer))
  }, [filteredRecords, activeTab])

  const groupedStaffByClient = useMemo(() => {
    const map = new Map<string, { clientName: string; clientId: string; items: any[]; present: number; absent: number; late: number }>()
    tabFilteredRecords.forEach(rec => {
      const cName = rec.clientName || 'Unassigned Client'
      const cId = rec.clientId || ''
      const key = `${cName}__${cId}`
      if (!map.has(key)) {
        map.set(key, { clientName: cName, clientId: cId, items: [], present: 0, absent: 0, late: 0 })
      }
      const g = map.get(key)!
      g.items.push(rec)
      if (rec.status === 'Present') g.present += 1
      else if (rec.status === 'Late') g.late += 1
      else g.absent += 1
    })
    const groups = Array.from(map.values())
    groups.sort((a, b) =>
      sortBy === 'client_desc'
        ? b.clientName.localeCompare(a.clientName)
        : a.clientName.localeCompare(b.clientName)
    )
    return groups
  }, [tabFilteredRecords, sortBy])

  // Computed KPIs for Active Tab
  const activePool = activeTab === 'field_officers' ? officerRecordsAll : staffRecordsAll
  const totalStaff = activePool.length
  const presentCount = activePool.filter(r => r.status === 'Present').length
  const absentCount = activePool.filter(r => r.status === 'Absent').length
  const lateCount = activePool.filter(r => r.status === 'Late').length
  const excelUploadCount = activePool.filter(r => r.punchType === 'Excel Upload' || r.punchType === 'Field Officer Muster').length
  const presentRate = totalStaff > 0 ? Math.round((presentCount / totalStaff) * 100) : 0

  // Quick Date Helpers
  const isToday = selectedDate === getTodayStr()
  const isYesterday = selectedDate === getYesterdayStr()
  const isAllDates = selectedDate === 'all'

  // Corporate Export Handlers
  const handleExport = (format: 'PDF' | 'Excel') => {
    const scopeLabel = activeTab === 'field_officers' ? 'Field Officers' : 'Deployed Staff'
    const title = isAllDates
      ? `Historical ${scopeLabel} Attendance Report`
      : `Daily ${scopeLabel} Attendance Report (${selectedDate})`
    const clientName = selectedClientId === 'All'
      ? 'All Enterprise Corporate Clients'
      : clients.find(c => c.id === selectedClientId)?.name || 'Corporate Facility'

    const exportOptions = {
      title,
      subtitle: `Certified ${scopeLabel.toLowerCase()} attendance audit for ${clientName}`,
      category: activeTab === 'field_officers' ? 'FIELD OFFICER ATTENDANCE' : 'CLIENT-WISE STAFF ATTENDANCE',
      kpis: [
        { label: activeTab === 'field_officers' ? 'Total Field Officers' : 'Total Tracked Staff', value: totalStaff },
        { label: 'Present', value: `${presentCount} (${presentRate}%)` },
        { label: 'Absent', value: absentCount },
        { label: 'Late Arrivals', value: lateCount },
        { label: 'Muster / Excel Logged', value: excelUploadCount },
      ],
      columns: [
        { header: 'Sl No', key: 'sl_no', align: 'center' as const },
        { header: 'Emp Code', key: 'employeeCode', align: 'center' as const },
        { header: 'Name', key: 'employeeName' },
        { header: 'Corporate Client', key: 'clientName' },
        { header: 'Work Location / Site', key: 'siteName' },
        { header: 'Date', key: 'date', align: 'center' as const },
        { header: 'Punch In', key: 'punchIn', align: 'center' as const, format: (v: any) => v || '—' },
        { header: 'Punch Out', key: 'punchOut', align: 'center' as const, format: (v: any) => v || '—' },
        { header: 'Marked By', key: 'markedByOfficerName', align: 'center' as const, format: (v: any) => v || 'Direct / System' },
        { header: 'Source', key: 'punchType', align: 'center' as const },
        { header: 'GPS Verification', key: 'gpsVerified', align: 'center' as const, format: (v: any) => v ? 'Geo-Verified' : 'Standard' },
        { header: 'Status', key: 'status', align: 'center' as const },
      ],
      data: tabFilteredRecords,
      filename: `SilverStar_${activeTab === 'field_officers' ? 'FieldOfficers' : 'Staff'}_Attendance_${selectedDate}_${selectedClientId}`,
    }

    if (format === 'Excel') {
      exportToCorporateExcel(exportOptions)
    } else {
      exportToCorporatePdf(exportOptions)
    }
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-[#202B75] tracking-tight">
              Attendance & Muster Monitor
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#202B75] border border-blue-100">
              <Sparkles size={11} className="text-blue-500" />
              Live DB Sync
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Real-time geo-verified punch-in/out, physical muster logs, and corporate Excel uploaded staff
          </p>
        </div>

        {/* Action Controls & Corporate Exports */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => fetchAttendance()}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
            title="Refresh Attendance Data"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-blue-600' : 'text-gray-500'} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => handleExport('Excel')}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors shadow-xs"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            <span>Export Excel</span>
          </button>

          <button
            onClick={() => handleExport('PDF')}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors shadow-xs"
          >
            <FileText size={14} className="text-red-600" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Attendance Category Segmented Control */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-2 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="inline-flex p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('staff')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'staff'
                ? 'bg-[#202B75] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 size={14} />
            <span>Staff Attendance (By Client)</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${activeTab === 'staff' ? 'bg-white/20 text-white' : 'bg-white text-slate-700'}`}>
              {staffRecordsAll.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('field_officers')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'field_officers'
                ? 'bg-[#202B75] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield size={14} />
            <span>Field Officers Attendance</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${activeTab === 'field_officers' ? 'bg-white/20 text-white' : 'bg-white text-slate-700'}`}>
              {officerRecordsAll.length}
            </span>
          </button>
        </div>
        <p className="text-[11px] text-slate-500 px-2">
          {activeTab === 'staff'
            ? 'Site staff attendance recorded by Field Officers & Excel uploads, grouped by client'
            : 'Dedicated Field Officer mobile GPS check-ins & inspection activity'}
        </p>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5 tabular-nums">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-900">{totalStaff}</p>
            <p className="text-[11px] font-medium text-gray-500">Tracked Staff</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-emerald-100/70 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <p className="text-xl font-bold text-gray-900">{presentCount}</p>
              <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1 rounded">
                {presentRate}%
              </span>
            </div>
            <p className="text-[11px] font-medium text-emerald-700">Present Staff</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-red-100/70 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center shrink-0">
            <UserX className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-900">{absentCount}</p>
            <p className="text-[11px] font-medium text-red-600">Absent / Not Punched</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-amber-100/70 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-900">{lateCount}</p>
            <p className="text-[11px] font-medium text-amber-600">Late Arrivals</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-teal-100/70 shadow-sm p-4 flex items-center gap-3 col-span-2 md:col-span-1">
          <div className="w-10 h-10 bg-teal-50 rounded-xl flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-900">{excelUploadCount}</p>
            <p className="text-[11px] font-medium text-teal-700">Excel Uploaded</p>
          </div>
        </div>
      </div>

      {/* Control & Filter Suite */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3.5">
        {/* Row 1: Date Filter & Corporate Client Search */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* Date Filter with Quick Pills & Native Calendar */}
          <div className="md:col-span-6 space-y-1.5">
            <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
              <Calendar size={13} className="text-[#202B75]" />
              Attendance Date Filter
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50/70">
                <button
                  type="button"
                  onClick={() => setSelectedDate(getTodayStr())}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                    isToday
                      ? 'bg-[#202B75] text-white shadow-xs font-semibold'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-white/80'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(getYesterdayStr())}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                    isYesterday
                      ? 'bg-[#202B75] text-white shadow-xs font-semibold'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-white/80'
                  }`}
                >
                  Yesterday
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                    isAllDates
                      ? 'bg-[#202B75] text-white shadow-xs font-semibold'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-white/80'
                  }`}
                >
                  All History
                </button>
              </div>

              {/* Native Calendar Picker */}
              <div className="relative flex-1 min-w-[140px]">
                <input
                  type="date"
                  value={isAllDates ? '' : selectedDate}
                  onChange={e => setSelectedDate(e.target.value || 'all')}
                  className="w-full h-8 px-2.5 py-1 text-xs border border-gray-200 rounded-lg text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-[#202B75] focus:border-[#202B75]"
                />
              </div>
            </div>
          </div>

          {/* Corporate Client Filter */}
          <div className="md:col-span-6 space-y-1.5">
            <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
              <Building2 size={13} className="text-[#202B75]" />
              Filter by Corporate Client
            </label>
            <ClientSearchSelect
              clients={clients}
              value={selectedClientId}
              onChange={setSelectedClientId}
              includeAllOption={true}
              allOptionLabel="All Corporate Clients"
              placeholder="Search & filter by corporate client..."
            />
          </div>
        </div>

        {/* Row 2: Search Query, Sort Order & Status Filter Pills */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-gray-100 items-center">
          {/* Quick Search */}
          <div className="md:col-span-4 relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by guard name, code, client, site..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-8 pr-3 text-xs border border-gray-200 rounded-lg bg-gray-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#202B75] focus:border-[#202B75]"
            />
          </div>

          {/* Sort By Client Name Controls */}
          <div className="md:col-span-4 flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500 flex items-center gap-1 shrink-0">
              <ArrowUpDown size={12} className="text-gray-400" />
              Sort:
            </span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#202B75]"
            >
              <option value="client_asc">Corporate Client (A → Z)</option>
              <option value="client_desc">Corporate Client (Z → A)</option>
              <option value="name_asc">Employee Name (A → Z)</option>
              <option value="time_desc">Latest Punch In Time</option>
            </select>
          </div>

          {/* Status & Source Filter Badges */}
          <div className="md:col-span-4 flex items-center justify-end gap-1.5 flex-wrap">
            <span className="text-[11px] text-gray-400 mr-1 flex items-center gap-0.5">
              <Filter size={11} /> Filter:
            </span>
            {(['all', 'Present', 'Absent', 'Late'] as const).map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors ${
                  statusFilter === st
                    ? st === 'Present'
                      ? 'bg-emerald-100 text-emerald-800 font-bold'
                      : st === 'Absent'
                      ? 'bg-red-100 text-red-800 font-bold'
                      : st === 'Late'
                      ? 'bg-amber-100 text-amber-800 font-bold'
                      : 'bg-gray-800 text-white font-bold'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}

            {/* Excel Filter Pill */}
            <button
              type="button"
              onClick={() => setSourceFilter(sourceFilter === 'Excel' ? 'all' : 'Excel')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-full flex items-center gap-1 transition-colors ${
                sourceFilter === 'Excel'
                  ? 'bg-teal-700 text-white font-bold shadow-xs'
                  : 'bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100'
              }`}
              title="Show only Excel-uploaded roster attendance"
            >
              <FileSpreadsheet size={11} />
              Excel Staff
            </button>
          </div>
        </div>
      </div>

      {/* Main Attendance Records Section */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm py-16 text-center space-y-2">
          <RefreshCw className="w-7 h-7 text-blue-600 animate-spin mx-auto" />
          <p className="text-xs font-medium text-gray-500">Loading verified attendance &amp; client rosters...</p>
        </div>
      ) : tabFilteredRecords.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm py-16 text-center space-y-3">
          <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-gray-400">
            <UserX className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-800">
              No {activeTab === 'field_officers' ? 'Field Officer' : 'Staff'} attendance records found
            </p>
            <p className="text-xs text-gray-500 max-w-sm mx-auto mt-0.5">
              No records found for date ({selectedDate}) and selected client filter.
            </p>
          </div>
          <div className="pt-1">
            <button
              onClick={() => {
                setSelectedDate('all')
                setSelectedClientId('All')
                setSearchQuery('')
                setStatusFilter('all')
                setSourceFilter('all')
              }}
              className="text-xs font-semibold text-[#202B75] bg-blue-50 px-3.5 py-1.5 rounded-lg hover:bg-blue-100 transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      ) : activeTab === 'staff' ? (
        <div className="space-y-4">
          {groupedStaffByClient.map(group => (
            <div key={`${group.clientName}_${group.clientId}`} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 bg-gradient-to-r from-[#202B75]/5 via-slate-50 to-white border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#202B75] text-white flex items-center justify-center shrink-0">
                    <Building2 size={17} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-[#202B75]">{group.clientName}</h3>
                      {group.clientId && (
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-blue-50 text-[#202B75] border border-blue-200 rounded">
                          {group.clientId}
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-gray-500">
                        ({group.items.length} Staff)
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold flex-wrap">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {group.present} Present
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-600 border border-red-200">
                    {group.absent} Absent
                  </span>
                  {group.late > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                      {group.late} Late
                    </span>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50/90 text-gray-500 border-b border-gray-100 uppercase tracking-wider text-[10px] font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">Deployed Staff</th>
                      <th className="py-2.5 px-4">Site Location</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Muster / In</th>
                      <th className="py-2.5 px-3">Taken By / Source</th>
                      <th className="py-2.5 px-3">GPS / Geofence</th>
                      <th className="py-2.5 px-3">Photo Proof &amp; Approval</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {group.items.map(rec => {
                      const isExcel = rec.punchType === 'Excel Upload'
                      const isOfficerMuster = rec.punchType === 'Field Officer Muster'
                      const isPresent = rec.status === 'Present'
                      const isLate = rec.status === 'Late'

                      return (
                        <tr key={rec.id} className="hover:bg-blue-50/20 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shrink-0 overflow-hidden shadow-xs">
                                {rec.employeePhoto ? (
                                  <img src={rec.employeePhoto} alt={rec.employeeName} className="w-full h-full object-cover" />
                                ) : (
                                  (rec.employeeName || 'S').charAt(0).toUpperCase()
                                )}
                              </div>
                              <div>
                                <p className="font-semibold text-gray-900 text-xs">{rec.employeeName || 'Staff Member'}</p>
                                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-gray-500">
                                  <span className="font-mono bg-gray-100 text-gray-700 px-1 rounded text-[10px]">
                                    {rec.employeeCode || rec.employeeId}
                                  </span>
                                  <span>•</span>
                                  <span>{rec.designationName || 'Security Guard'}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-xs font-medium text-gray-700 flex items-center gap-1">
                              <MapPin size={11} className="text-gray-400" />
                              {rec.siteName || 'Main Campus / Facility'}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono text-gray-600 whitespace-nowrap text-[11px]">
                            {rec.date}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {rec.punchIn ? (
                              <span className="font-mono font-semibold text-gray-800 bg-gray-100/80 px-1.5 py-0.5 rounded text-[11px]">
                                {rec.punchIn}
                              </span>
                            ) : (
                              <span className="text-gray-300 font-mono">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {isOfficerMuster ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  <Shield size={10} className="text-indigo-600" />
                                  Field Officer
                                </span>
                                {rec.markedByOfficerName && (
                                  <p className="text-[10px] text-gray-500 font-medium pl-1">
                                    By: {rec.markedByOfficerName} {rec.markedByOfficerCode ? `(${rec.markedByOfficerCode})` : ''}
                                  </p>
                                )}
                              </div>
                            ) : isExcel ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                                <FileSpreadsheet size={10} className="text-teal-600" />
                                Excel Upload
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                Pending Officer Muster
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {rec.gpsVerified ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                                <ShieldCheck size={11} className="text-emerald-500" />
                                Geo-Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                                Standard
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(rec.musterPhotoUrl || rec.selfieUrl) ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPhotoPreview({ url: rec.musterPhotoUrl || rec.selfieUrl, record: rec })}
                                  className="px-2 py-0.5 text-[10px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye size={10} /> Photo
                                </button>
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  (rec.photoApprovalStatus || 'Pending') === 'Approved'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : (rec.photoApprovalStatus || 'Pending') === 'Rejected'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}>
                                  {rec.photoApprovalStatus || 'Pending'}
                                </span>
                                {(rec.photoApprovalStatus || 'Pending') !== 'Approved' && !String(rec.id).startsWith('ABS_') && (
                                  <button
                                    type="button"
                                    disabled={approvingPhotoId === rec.id}
                                    onClick={() => handleAttendancePhotoApproval(rec.id, 'Approved')}
                                    className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer"
                                    title="Approve Photo"
                                  >
                                    <Check size={10} />
                                  </button>
                                )}
                                {(rec.photoApprovalStatus || 'Pending') !== 'Rejected' && !String(rec.id).startsWith('ABS_') && (
                                  <button
                                    type="button"
                                    disabled={approvingPhotoId === rec.id}
                                    onClick={() => handleAttendancePhotoApproval(rec.id, 'Rejected')}
                                    className="p-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded cursor-pointer"
                                    title="Reject Photo"
                                  >
                                    <X size={10} />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-gray-300">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                                isPresent
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : isLate
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-red-50 text-red-600 border border-red-200'
                              }`}
                            >
                              {isPresent && <CheckCircle2 size={12} className="text-emerald-600" />}
                              {isLate && <AlertCircle size={12} className="text-amber-600" />}
                              {!isPresent && !isLate && <XCircle size={12} className="text-red-500" />}
                              {rec.status}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-indigo-50/70 text-indigo-900 border-b border-indigo-100 uppercase tracking-wider text-[10px] font-semibold">
                <tr>
                  <th className="py-3 px-4">Field Officer</th>
                  <th className="py-3 px-4">Assigned Corporate Client &amp; Site</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Check In</th>
                  <th className="py-3 px-3">Check Out</th>
                  <th className="py-3 px-3">Source</th>
                  <th className="py-3 px-3">GPS / Geofence</th>
                  <th className="py-3 px-3">Photo Proof &amp; Approval</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {tabFilteredRecords.map(rec => {
                  const isPresent = rec.status === 'Present'
                  const isLate = rec.status === 'Late'
                  return (
                    <tr key={rec.id} className="hover:bg-indigo-50/20 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center text-white font-bold text-xs shrink-0 overflow-hidden shadow-xs">
                            {rec.employeePhoto ? (
                              <img src={rec.employeePhoto} alt={rec.employeeName} className="w-full h-full object-cover" />
                            ) : (
                              (rec.employeeName || 'F').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900 text-xs">{rec.employeeName || 'Field Officer'}</p>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-gray-500">
                              <span className="font-mono bg-indigo-50 text-indigo-700 px-1 rounded text-[10px]">
                                {rec.employeeCode || rec.employeeId}
                              </span>
                              <span>•</span>
                              <span>{rec.designationName || 'Field Officer'}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#202B75]/10 text-[#202B75] border border-[#202B75]/20">
                            <Building2 size={11} className="text-[#202B75]" />
                            {rec.clientName || 'Assigned Clients'}
                          </span>
                          <p className="text-[11px] text-gray-500 flex items-center gap-1 pl-0.5">
                            <MapPin size={10} className="text-gray-400" />
                            {rec.siteName || 'Field Inspection Zone'}
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-gray-600 whitespace-nowrap text-[11px]">{rec.date}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {rec.punchIn ? (
                          <span className="font-mono font-semibold text-gray-800 bg-gray-100/80 px-1.5 py-0.5 rounded text-[11px]">
                            {rec.punchIn}
                          </span>
                        ) : (
                          <span className="text-gray-300 font-mono">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {rec.punchOut ? (
                          <span className="font-mono text-gray-700 bg-gray-100/80 px-1.5 py-0.5 rounded text-[11px]">
                            {rec.punchOut}
                          </span>
                        ) : (
                          <span className="text-gray-300 font-mono">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <Smartphone size={10} className="text-indigo-600" />
                          {rec.punchType || 'Officer Mobile GPS'}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {rec.gpsVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                            <ShieldCheck size={11} className="text-emerald-500" />
                            Geo-Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                            Standard
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {(rec.selfieUrl || rec.musterPhotoUrl) ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPhotoPreview({ url: rec.selfieUrl || rec.musterPhotoUrl, record: rec })}
                              className="px-2 py-0.5 text-[10px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-md inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye size={10} /> Photo
                            </button>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              (rec.photoApprovalStatus || 'Pending') === 'Approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : (rec.photoApprovalStatus || 'Pending') === 'Rejected'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}>
                              {rec.photoApprovalStatus || 'Pending'}
                            </span>
                            {(rec.photoApprovalStatus || 'Pending') !== 'Approved' && !String(rec.id).startsWith('ABS_') && (
                              <button
                                type="button"
                                disabled={approvingPhotoId === rec.id}
                                onClick={() => handleAttendancePhotoApproval(rec.id, 'Approved')}
                                className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer"
                                title="Approve Photo"
                              >
                                <Check size={10} />
                              </button>
                            )}
                            {(rec.photoApprovalStatus || 'Pending') !== 'Rejected' && !String(rec.id).startsWith('ABS_') && (
                              <button
                                type="button"
                                disabled={approvingPhotoId === rec.id}
                                onClick={() => handleAttendancePhotoApproval(rec.id, 'Rejected')}
                                className="p-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded cursor-pointer"
                                title="Reject Photo"
                              >
                                <X size={10} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] text-gray-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                            isPresent
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : isLate
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-red-50 text-red-600 border border-red-200'
                          }`}
                        >
                          {isPresent && <CheckCircle2 size={12} className="text-emerald-600" />}
                          {isLate && <AlertCircle size={12} className="text-amber-600" />}
                          {!isPresent && !isLate && <XCircle size={12} className="text-red-500" />}
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer Summary */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3 flex items-center justify-between text-xs text-gray-500 flex-wrap gap-2">
        <p>
          Showing <span className="font-semibold text-gray-800">{tabFilteredRecords.length}</span> of{' '}
          <span className="font-semibold text-gray-800">{activePool.length}</span>{' '}
          {activeTab === 'field_officers' ? 'field officer' : 'staff'} records
          {selectedDate !== 'all' ? ` for date ${selectedDate}` : ' across all history'}
          {selectedClientId !== 'All' ? ` under selected client` : ''}
        </p>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {presentCount} Present
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            {absentCount} Absent
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            {excelUploadCount} Muster / Excel
          </span>
        </div>
      </div>

      {approvalToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2">
          <span>{approvalToast}</span>
          <button type="button" onClick={() => setApprovalToast(null)} className="text-slate-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Attendance Photo Lightbox & Ops Approval Modal */}
      {photoPreview && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-gray-200">
            <div className="px-4 py-3 bg-[#202B75] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera size={16} />
                <div>
                  <p className="text-xs font-bold">{photoPreview.record?.employeeName || 'Field Photo Proof'}</p>
                  <p className="text-[10px] text-blue-200">{photoPreview.record?.siteName} • {photoPreview.record?.date}</p>
                </div>
              </div>
              <button type="button" onClick={() => setPhotoPreview(null)} className="text-white/70 hover:text-white p-1">
                <X size={16} />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-80 overflow-hidden">
              <img src={photoPreview.url} alt="Attendance proof" className="max-h-80 w-auto object-contain" />
            </div>
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Ops Admin Status:</span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  (photoPreview.record?.photoApprovalStatus || 'Pending') === 'Approved'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : (photoPreview.record?.photoApprovalStatus || 'Pending') === 'Rejected'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {photoPreview.record?.photoApprovalStatus || 'Pending'}
                </span>
              </div>
              {!String(photoPreview.record?.id || '').startsWith('ABS_') && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={approvingPhotoId === photoPreview.record?.id || (photoPreview.record?.photoApprovalStatus || 'Pending') === 'Approved'}
                    onClick={() => handleAttendancePhotoApproval(photoPreview.record.id, 'Approved')}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Check size={13} /> Approve for App
                  </button>
                  <button
                    type="button"
                    disabled={approvingPhotoId === photoPreview.record?.id || (photoPreview.record?.photoApprovalStatus || 'Pending') === 'Rejected'}
                    onClick={() => handleAttendancePhotoApproval(photoPreview.record.id, 'Rejected')}
                    className="py-2 px-3 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <X size={13} /> Reject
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

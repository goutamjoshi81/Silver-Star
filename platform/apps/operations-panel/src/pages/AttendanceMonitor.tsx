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
  Filter,
  UserX,
  Sparkles,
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

  // Computed KPIs
  const totalStaff = records.length
  const presentCount = records.filter(r => r.status === 'Present').length
  const absentCount = records.filter(r => r.status === 'Absent').length
  const lateCount = records.filter(r => r.status === 'Late').length
  const excelUploadCount = records.filter(r => r.punchType === 'Excel Upload').length
  const presentRate = totalStaff > 0 ? Math.round((presentCount / totalStaff) * 100) : 0

  // Quick Date Helpers
  const isToday = selectedDate === getTodayStr()
  const isYesterday = selectedDate === getYesterdayStr()
  const isAllDates = selectedDate === 'all'

  // Corporate Export Handlers
  const handleExport = (format: 'PDF' | 'Excel') => {
    const title = isAllDates
      ? 'Historical Facility Staff Attendance Muster'
      : `Daily Attendance Muster Roll (${selectedDate})`
    const clientName = selectedClientId === 'All'
      ? 'All Enterprise Corporate Clients'
      : clients.find(c => c.id === selectedClientId)?.name || 'Corporate Facility'

    const exportOptions = {
      title,
      subtitle: `Certified operational muster report for ${clientName}`,
      category: 'OPERATIONS ATTENDANCE AUDIT',
      kpis: [
        { label: 'Total Tracked Staff', value: totalStaff },
        { label: 'Present Today', value: `${presentCount} (${presentRate}%)` },
        { label: 'Absent Staff', value: absentCount },
        { label: 'Late Arrivals', value: lateCount },
        { label: 'Excel Uploads', value: excelUploadCount },
      ],
      columns: [
        { header: 'Sl No', key: 'sl_no', align: 'center' as const },
        { header: 'Staff Code', key: 'employeeCode', align: 'center' as const },
        { header: 'Employee Name', key: 'employeeName' },
        { header: 'Corporate Client', key: 'clientName' },
        { header: 'Work Location / Site', key: 'siteName' },
        { header: 'Date', key: 'date', align: 'center' as const },
        { header: 'Punch In', key: 'punchIn', align: 'center' as const, format: (v: any) => v || '—' },
        { header: 'Punch Out', key: 'punchOut', align: 'center' as const, format: (v: any) => v || '—' },
        { header: 'Source', key: 'punchType', align: 'center' as const },
        { header: 'GPS Verification', key: 'gpsVerified', align: 'center' as const, format: (v: any) => v ? 'Geo-Verified' : 'Unverified' },
        { header: 'Status', key: 'status', align: 'center' as const },
      ],
      data: filteredRecords,
      filename: `SilverStar_Attendance_${selectedDate}_${selectedClientId}`,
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

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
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

      {/* Main Attendance Records Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center space-y-2">
            <RefreshCw className="w-7 h-7 text-blue-600 animate-spin mx-auto" />
            <p className="text-xs font-medium text-gray-500">Loading verified attendance & Excel rosters...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-gray-400">
              <UserX className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">No attendance records found</p>
              <p className="text-xs text-gray-500 max-w-sm mx-auto mt-0.5">
                No staff punches or Excel rosters recorded for the selected date ({selectedDate}) and client filter.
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
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50/90 text-gray-500 border-b border-gray-100 uppercase tracking-wider text-[10px] font-semibold">
                <tr>
                  <th className="py-3 px-4">Staff / Employee</th>
                  <th className="py-3 px-4">
                    <button
                      onClick={() => setSortBy(sortBy === 'client_asc' ? 'client_desc' : 'client_asc')}
                      className="inline-flex items-center gap-1 font-semibold uppercase text-gray-600 hover:text-[#202B75]"
                    >
                      <Building2 size={12} className="text-blue-600" />
                      <span>Corporate Client & Site</span>
                      <ArrowUpDown size={11} className="text-gray-400" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Punch In</th>
                  <th className="py-3 px-3">Punch Out</th>
                  <th className="py-3 px-3">Roster Source</th>
                  <th className="py-3 px-3">GPS / Geofence</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredRecords.map(rec => {
                  const isExcel = rec.punchType === 'Excel Upload'
                  const isPresent = rec.status === 'Present'
                  const isLate = rec.status === 'Late'

                  return (
                    <tr key={rec.id} className="hover:bg-blue-50/20 transition-colors">
                      {/* Employee details */}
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
                            <p className="font-semibold text-gray-900 text-xs flex items-center gap-1.5">
                              {rec.employeeName || 'Staff Member'}
                            </p>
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

                      {/* Corporate Client & Site */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#202B75]/10 text-[#202B75] border border-[#202B75]/20">
                              <Building2 size={11} className="text-[#202B75]" />
                              {rec.clientName || 'Unassigned Client'}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 flex items-center gap-1 pl-0.5">
                            <MapPin size={10} className="text-gray-400" />
                            {rec.siteName || 'Main Campus / Facility'}
                          </p>
                        </div>
                      </td>

                      {/* Date */}
                      <td className="py-3 px-3 font-mono text-gray-600 whitespace-nowrap text-[11px]">
                        {rec.date}
                      </td>

                      {/* Punch In */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {rec.punchIn ? (
                          <span className="font-mono font-semibold text-gray-800 bg-gray-100/80 px-1.5 py-0.5 rounded text-[11px]">
                            {rec.punchIn}
                          </span>
                        ) : (
                          <span className="text-gray-300 font-mono">—</span>
                        )}
                      </td>

                      {/* Punch Out */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {rec.punchOut ? (
                          <span className="font-mono text-gray-700 bg-gray-100/80 px-1.5 py-0.5 rounded text-[11px]">
                            {rec.punchOut}
                          </span>
                        ) : (
                          <span className="text-gray-300 font-mono">—</span>
                        )}
                      </td>

                      {/* Roster Source */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {isExcel ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                            <FileSpreadsheet size={10} className="text-teal-600" />
                            Excel Upload
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            <Smartphone size={10} className="text-indigo-600" />
                            Mobile GPS
                          </span>
                        )}
                      </td>

                      {/* GPS / Geofence */}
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

                      {/* Status */}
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
        )}

        {/* Table Footer Summary */}
        <div className="bg-gray-50/70 border-t border-gray-100 px-4 py-2.5 flex items-center justify-between text-xs text-gray-500 flex-wrap gap-2">
          <p>
            Showing <span className="font-semibold text-gray-800">{filteredRecords.length}</span> of{' '}
            <span className="font-semibold text-gray-800">{records.length}</span> staff records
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
              {excelUploadCount} Excel Uploaded
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

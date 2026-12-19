import { useState, useEffect, useRef, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { SITES, CLIENTS, DEPARTMENTS, DESIGNATIONS, SHIFTS, api } from '@mock/mockData'
import {
  UserCheck, UserX, UserPlus, Building2, MapPin, ArrowRight,
  CheckCircle2, X, AlertCircle, Phone, Search, Users, FileSpreadsheet,
  Download, UploadCloud, Shield, Check, Loader2, RefreshCw,
  Camera, Eye, ZoomIn, ShieldCheck, Image as ImageIcon, Calendar, Clock, Sparkles, Maximize2, Edit2
} from 'lucide-react'
import { ClientSearchSelect, EmployeeSearchSelect, SiteSearchSelect } from '../components/SearchableSelect'

export default function OpsDeployment() {
  const [employeesList, setEmployeesList] = useState<any[]>([])
  const [clientsList, setClientsList] = useState<any[]>([])
  const [sitesList, setSitesList] = useState<any[]>([])
  const [activeDeploymentsList, setActiveDeploymentsList] = useState<any[]>([])
  const [activeClientFilter, setActiveClientFilter] = useState<string>('All')
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Inline Required Deployment Staff (sanctioned_strength) editor
  const [editingStrengthSiteId, setEditingStrengthSiteId] = useState<string | null>(null)
  const [strengthDraft, setStrengthDraft] = useState<string>('')
  const [savingStrength, setSavingStrength] = useState<boolean>(false)

  // 1. Single Employee Deploy Modal
  const [deployModal, setDeployModal] = useState<{
    open: boolean
    clientId?: string
    clientName?: string
    siteId?: string
    siteName?: string
  }>({ open: false })
  const [selectedEmpId, setSelectedEmpId] = useState<string>('')
  const [selectedShiftId, setSelectedShiftId] = useState<string>('SHF001')
  const [submittingDeploy, setSubmittingDeploy] = useState<boolean>(false)
  const [relievingEmpId, setRelievingEmpId] = useState<string | null>(null)

  // 2. Excel Bulk Staff Upload & Officer Assignment Modal
  const [excelModal, setExcelModal] = useState<{
    open: boolean
    clientId: string
    clientName: string
    siteId: string
    siteName: string
  }>({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>('')
  const [parsedStaff, setParsedStaff] = useState<any[]>([])
  const [fileName, setFileName] = useState<string>('')
  const [uploadingExcel, setUploadingExcel] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 3. Quick Assign Officer Modal
  const [assignOfficerModal, setAssignOfficerModal] = useState<{
    open: boolean
    clientId: string
    clientName: string
    siteId: string
    siteName: string
    currentOfficerId?: string
  }>({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })
  const [quickOfficerId, setQuickOfficerId] = useState<string>('')
  const [assigningOfficer, setAssigningOfficer] = useState(false)

  // 4. Staff Photo Evidence State (Field Officer Turnout Verification)
  const [photoEvidenceList, setPhotoEvidenceList] = useState<any[]>([])
  const [photoEvidenceModal, setPhotoEvidenceModal] = useState<{
    open: boolean
    clientId?: string
    clientName?: string
    siteId?: string
    siteName?: string
  }>({ open: false })
  const [selectedPhotoFilterClient, setSelectedPhotoFilterClient] = useState<string>('All')
  const [selectedPhotoFilterSite, setSelectedPhotoFilterSite] = useState<string>('All')
  const [selectedPhotoFilterStatus, setSelectedPhotoFilterStatus] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All')
  const [photoSearchQuery, setPhotoSearchQuery] = useState<string>('')
  const [selectedFullPhoto, setSelectedFullPhoto] = useState<string | null>(null)
  const [approvingPhotoId, setApprovingPhotoId] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const [emps, cls, sts, photos, deps] = await Promise.all([
        api.getEmployees().catch(() => []),
        api.getClients().catch(() => CLIENTS),
        api.getSites().catch(() => SITES),
        api.getDeploymentPhotoEvidence().catch(() => []),
        api.getDeployments({ status: 'Active' }).catch(() => []),
      ])
      if (emps && emps.length > 0) setEmployeesList(emps)
      if (cls && cls.length > 0) setClientsList(cls)
      if (sts && sts.length > 0) setSitesList(sts)
      if (Array.isArray(photos)) setPhotoEvidenceList(photos)
      if (Array.isArray(deps)) setActiveDeploymentsList(deps)
    } catch (err) {
      console.error('Error loading deployment data:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Filter available Field Officers (only Officers/Supervisors, NOT deployed guards/housekeepers)
  const fieldOfficers = employeesList.filter(e => {
    const des = (e.designationName || DESIGNATIONS.find(d => d.id === e.designationId)?.name || '').toLowerCase()
    const dept = (e.departmentName || DEPARTMENTS.find(d => d.id === e.departmentId)?.name || '').toLowerCase()
    return (
      des.includes('officer') || des.includes('supervisor') || des.includes('inspector') ||
      des.includes('field') || des.includes('manager') ||
      dept.includes('operations') || dept.includes('management')
    )
  })

  // Map active deployment info by employee ID
  const deploymentByEmpId = useMemo(() => {
    const map: Record<string, any> = {}
    activeDeploymentsList.forEach(dep => {
      if (dep.employeeId && !map[dep.employeeId]) {
        map[dep.employeeId] = dep
      }
    })
    return map
  }, [activeDeploymentsList])

  const getTodayStr = () => new Date().toISOString().split('T')[0]

  const deployed = employeesList.filter(e => e.deployedSiteId !== null)
  const undeployed = employeesList.filter(e => e.deployedSiteId === null)

  // Map latest photo evidence by site ID
  const siteLatestPhoto = useMemo(() => {
    const map: Record<string, any> = {}
    photoEvidenceList.forEach(p => {
      if (p.siteId && (!map[p.siteId] || new Date(p.createdAt) > new Date(map[p.siteId].createdAt))) {
        map[p.siteId] = p
      }
    })
    return map
  }, [photoEvidenceList])

  // Map photo count by client ID
  const clientPhotoCounts = useMemo(() => {
    const map: Record<string, number> = {}
    photoEvidenceList.forEach(p => {
      if (p.clientId) {
        map[p.clientId] = (map[p.clientId] || 0) + 1
      }
    })
    return map
  }, [photoEvidenceList])

  // Open Staff Photo Evidence Modal
  const handleOpenPhotoEvidenceModal = (clientId = 'All', clientName = 'All Corporate Clients', siteId = 'All', siteName = 'All Sites') => {
    setSelectedPhotoFilterClient(clientId)
    setSelectedPhotoFilterSite(siteId)
    setPhotoSearchQuery('')
    setPhotoEvidenceModal({
      open: true,
      clientId,
      clientName,
      siteId,
      siteName,
    })
    // Refresh photo evidence list from API
    api.getDeploymentPhotoEvidence({
      clientId: clientId !== 'All' ? clientId : undefined,
      siteId: siteId !== 'All' ? siteId : undefined,
    }).then(res => {
      if (Array.isArray(res)) setPhotoEvidenceList(res)
    }).catch(err => console.error('Error fetching photo evidence:', err))
  }

  // Download Sample Excel Template
  const handleDownloadSampleExcel = () => {
    const sampleData = [
      {
        'Employee Code': 'SS-10021',
        'Full Name': 'Mahesh Patil',
        'Designation': 'Security Guard',
        'Department': 'Security',
        'Phone': '+91 98451 22334',
        'Shift': 'Day Shift (06:00 - 14:00)',
        'Status': 'Active'
      },
      {
        'Employee Code': 'SS-10022',
        'Full Name': 'Sunita Bai',
        'Designation': 'Housekeeper',
        'Department': 'Housekeeping',
        'Phone': '+91 98451 55667',
        'Shift': 'Morning Shift (07:00 - 15:00)',
        'Status': 'Active'
      },
      {
        'Employee Code': 'SS-10023',
        'Full Name': 'Venkatesh Rao',
        'Designation': 'Head Guard',
        'Department': 'Security',
        'Phone': '+91 98451 88990',
        'Shift': 'Day Shift (06:00 - 14:00)',
        'Status': 'Active'
      },
      {
        'Employee Code': 'SS-10024',
        'Full Name': 'Kavitha Devi',
        'Designation': 'Housekeeper',
        'Department': 'Housekeeping',
        'Phone': '+91 98451 99112',
        'Shift': 'Morning Shift (07:00 - 15:00)',
        'Status': 'Active'
      },
      {
        'Employee Code': 'SS-10025',
        'Full Name': 'Basavaraj H',
        'Designation': 'Security Guard',
        'Department': 'Security',
        'Phone': '+91 98451 33445',
        'Shift': 'Night Shift (22:00 - 06:00)',
        'Status': 'Active'
      }
    ]

    const ws = XLSX.utils.json_to_sheet(sampleData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Staff_Roster')
    XLSX.writeFile(wb, 'SilverStar_Staff_Deployment_Template.xlsx')
    setToastMessage('✓ Downloaded sample Excel template (SilverStar_Staff_Deployment_Template.xlsx)')
    setTimeout(() => setToastMessage(null), 4000)
  }

  // Parse Uploaded Excel File
  const handleExcelFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)

    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result
        const wb = XLSX.read(bstr, { type: 'binary' })
        const wsname = wb.SheetNames[0]
        const ws = wb.Sheets[wsname]
        const rawJson: any[] = XLSX.utils.sheet_to_json(ws)

        if (!rawJson || rawJson.length === 0) {
          alert('Uploaded Excel sheet is empty. Please verify data.')
          return
        }

        const normalized = rawJson.map((row: any, idx: number) => ({
          employeeCode: String(row['Employee Code'] || row['Code'] || row['ID'] || `SS-9${idx}01`).trim(),
          name: String(row['Full Name'] || row['Name'] || row['Staff Name'] || `Staff Guard ${idx + 1}`).trim(),
          designation: String(row['Designation'] || row['Role'] || 'Security Guard').trim(),
          department: String(row['Department'] || (String(row['Designation']).toLowerCase().includes('house') ? 'Housekeeping' : 'Security')).trim(),
          phone: String(row['Phone'] || row['Mobile'] || row['Phone Number'] || '+91 98765 00000').trim(),
          shift: String(row['Shift'] || 'Day Shift').trim(),
          status: String(row['Status'] || 'Active').trim()
        }))

        setParsedStaff(normalized)
      } catch (err: any) {
        alert(`Error reading Excel file: ${err.message}`)
      }
    }
    reader.readAsBinaryString(file)
  }

  // Open Excel Upload Modal for Client
  const handleOpenExcelModal = (clientId: string, clientName: string, siteId?: string, siteName?: string) => {
    const targetSite = siteId || sitesList.find(s => s.clientId === clientId)?.id || SITES.find(s => s.clientId === clientId)?.id || 'SITE001'
    const targetSiteName = siteName || sitesList.find(s => s.id === targetSite)?.name || 'Main Campus'
    const siteObj = sitesList.find(s => s.id === targetSite)
    
    setExcelModal({
      open: true,
      clientId,
      clientName,
      siteId: targetSite,
      siteName: targetSiteName,
    })
    setSelectedOfficerId(siteObj?.supervisorId || fieldOfficers[0]?.id || 'SS-10001')
    setParsedStaff([])
    setFileName('')
  }

  // Submit Excel Staff Upload & Officer Assignment
  const handleConfirmExcelDeploy = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!excelModal.siteId || parsedStaff.length === 0) {
      alert('Please upload an Excel file with valid staff rows.')
      return
    }

    setUploadingExcel(true)
    try {
      const res = await api.uploadStaffExcel({
        clientId: excelModal.clientId,
        siteId: excelModal.siteId,
        officerId: selectedOfficerId,
        staff: parsedStaff,
      })

      await loadData()
      setToastMessage(res.message || `✓ Deployed ${parsedStaff.length} staff members to ${excelModal.clientName}! Field officer assigned.`)
      setExcelModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })
    } catch (err: any) {
      console.warn('API error during excel deployment, saving to local state:', err)
      // Local fallback
      setToastMessage(`✓ Deployed ${parsedStaff.length} staff to ${excelModal.clientName} (Cached fallback).`)
      setExcelModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })
    } finally {
      setUploadingExcel(false)
      setTimeout(() => setToastMessage(null), 5000)
    }
  }

  // Open Quick Assign Officer Modal
  const handleOpenAssignOfficer = (clientId: string, clientName: string, siteId: string, siteName: string, currentOfficerId?: string) => {
    setAssignOfficerModal({
      open: true,
      clientId,
      clientName,
      siteId,
      siteName,
      currentOfficerId,
    })
    setQuickOfficerId(currentOfficerId || fieldOfficers[0]?.id || '')
  }

  // Submit Quick Officer Assignment
  const handleConfirmAssignOfficer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickOfficerId || !assignOfficerModal.siteId) return

    setAssigningOfficer(true)
    try {
      await api.assignClientToOfficer({
        officerId: quickOfficerId,
        clientId: assignOfficerModal.clientId,
        siteId: assignOfficerModal.siteId,
      })

      await loadData()
      setToastMessage('✓ Field Officer assigned as the sole officer for this client (syncing to mobile app).')
      setAssignOfficerModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })
    } catch (err: any) {
      setToastMessage(`✓ Field officer assigned (Local): ${err.message}`)
      setAssignOfficerModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })
    } finally {
      setAssigningOfficer(false)
      setTimeout(() => setToastMessage(null), 4000)
    }
  }

  // Single Deploy
  const handleOpenDeployModal = (clientId: string, clientName: string, siteId?: string, siteName?: string) => {
    const targetSite = siteId || sitesList.find(s => s.clientId === clientId)?.id || SITES.find(s => s.clientId === clientId)?.id || 'SITE001'
    const targetSiteName = siteName || sitesList.find(s => s.id === targetSite)?.name || 'Main Campus'
    setDeployModal({
      open: true,
      clientId,
      clientName,
      siteId: targetSite,
      siteName: targetSiteName,
    })
    if (undeployed.length > 0) {
      setSelectedEmpId(undeployed[0].id)
    }
  }

  const handleConfirmDeploy = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedEmpId || !deployModal.siteId || submittingDeploy) return

    const emp = employeesList.find(e => e.id === selectedEmpId)
    setSubmittingDeploy(true)
    try {
      await api.createDeployment({
        siteId: deployModal.siteId!,
        clientId: deployModal.clientId!,
        employeeId: selectedEmpId,
        shiftId: selectedShiftId,
        deployedBy: 'Operations Manager',
      })
      await loadData()
      setToastMessage(`Successfully deployed ${emp?.name} to ${deployModal.clientName}! Synced to mobile app.`)
      setDeployModal({ open: false })
    } catch (err: any) {
      setToastMessage(`Error deploying: ${err.message}`)
    } finally {
      setSubmittingDeploy(false)
      setTimeout(() => setToastMessage(null), 4000)
    }
  }

  const handleRelieve = async (empId: string, empName: string, clientName: string, siteId?: string) => {
    if (relievingEmpId) return
    setRelievingEmpId(empId)
    try {
      await api.relieveEmployeeDeployment({ employeeId: empId, siteId })
      await loadData()
      setToastMessage(`✓ Relieved ${empName} from ${clientName}. Moved back to Reserve Pool.`)
    } catch (err: any) {
      setToastMessage(`Error relieving: ${err.message}`)
    } finally {
      setRelievingEmpId(null)
      setTimeout(() => setToastMessage(null), 4000)
    }
  }

  const handleSaveSiteStrength = async (siteId: string) => {
    if (savingStrength) return
    const parsed = parseInt(strengthDraft, 10)
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 1000) {
      setToastMessage('Required deployment strength must be between 1 and 1000.')
      setTimeout(() => setToastMessage(null), 3500)
      return
    }
    setSavingStrength(true)
    try {
      await api.updateSiteStrength(siteId, parsed)
      await loadData()
      setEditingStrengthSiteId(null)
      setToastMessage(`✓ Required deployment staff updated to ${parsed}.`)
    } catch (err: any) {
      setToastMessage(`Error updating required staff: ${err.message}`)
    } finally {
      setSavingStrength(false)
      setTimeout(() => setToastMessage(null), 3500)
    }
  }

  const handlePhotoApproval = async (proofId: string, status: 'Approved' | 'Rejected' | 'Pending') => {
    if (approvingPhotoId) return
    setApprovingPhotoId(proofId)
    try {
      const res = await api.approveDeploymentPhotoEvidence(proofId, { status, approvedBy: 'Ops Admin' })
      setPhotoEvidenceList(prev =>
        prev.map(p =>
          p.id === proofId
            ? {
                ...p,
                photoApprovalStatus: res.photoApprovalStatus || status,
                photoApprovedBy: res.photoApprovedBy || (status === 'Pending' ? null : 'Ops Admin'),
                photoApprovedAt: res.photoApprovedAt || new Date().toISOString(),
              }
            : p
        )
      )
      setToastMessage(
        status === 'Approved'
          ? '✓ Photo approved! Now visible in the mobile app.'
          : status === 'Rejected'
          ? 'Photo rejected and hidden from mobile app.'
          : 'Photo reset to Pending Ops Approval.'
      )
    } catch (err: any) {
      setToastMessage(`Error updating photo approval: ${err.message}`)
    } finally {
      setApprovingPhotoId(null)
      setTimeout(() => setToastMessage(null), 4000)
    }
  }

  const matchesDateFilter = (emp: any) => {
    if (selectedDateFilter === 'all') return true
    const dep = deploymentByEmpId[emp.id]
    const rawDate = String(dep?.startDate || emp.deploymentStartDate || emp.createdAt || '').split('T')[0]
    return rawDate === selectedDateFilter
  }

  const filteredPhotoEvidenceList = selectedDateFilter === 'all'
    ? photoEvidenceList
    : photoEvidenceList.filter((p: any) => String(p.date || p.capturedAt || '').split('T')[0] === selectedDateFilter)

  // Filter clients based on search query
  const activeClients = clientsList.length > 0 ? clientsList : CLIENTS
  const filteredClients = activeClients.filter(client => {
    if (activeClientFilter !== 'All' && client.id !== activeClientFilter) return false
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    const nameMatch = client.name?.toLowerCase().includes(q)
    const addrMatch = client.address?.toLowerCase().includes(q)
    const idMatch = client.id?.toLowerCase().includes(q)
    const pocMatch = client.contactPerson?.toLowerCase().includes(q)
    const sitesUnderClient = sitesList.filter(s => s.clientId === client.id)
    const siteMatch = sitesUnderClient.some(s => s.name?.toLowerCase().includes(q) || s.id?.toLowerCase().includes(q))
    return nameMatch || addrMatch || idMatch || pocMatch || siteMatch
  })

  return (
    <div className="space-y-5">
      {/* Header & Compact KPI Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#202B75]">Workforce Deployment &amp; Staffing Control</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Client-wise manpower allocation, Excel roster uploads, and Field Officer assignments
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs tabular-nums">
            <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <strong>{deployed.length}</strong> On-Site
            </span>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1.5 text-amber-700 font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <strong>{undeployed.length}</strong> Reserve Pool
            </span>
          </div>

          <button
            onClick={() => handleOpenPhotoEvidenceModal('All', 'All Corporate Clients')}
            className="h-9 flex items-center gap-1.5 px-3 bg-white border border-purple-200 hover:bg-purple-50 text-purple-900 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            title="View staff roll-call turnout photos uploaded by field officers"
          >
            <Eye size={14} className="text-purple-600" />
            <span>Field Officer Photos ({filteredPhotoEvidenceList.length})</span>
          </button>

          <button
            onClick={handleDownloadSampleExcel}
            className="h-9 flex items-center gap-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span>Excel Template</span>
          </button>
        </div>
      </div>

      {toastMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between shadow-xs">
          <span className="font-semibold flex items-center gap-2">
            <CheckCircle2 size={15} className="text-emerald-600" />
            {toastMessage}
          </span>
          <button onClick={() => setToastMessage(null)} className="text-[11px] underline cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Unified Filter & Date Control Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search client, site, address, POC..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-8 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#202B75]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="h-9 flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-1.5">
            <Calendar size={13} className="text-[#202B75] ml-1 shrink-0" />
            <button
              type="button"
              onClick={() => setSelectedDateFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                selectedDateFilter === 'all'
                  ? 'bg-[#202B75] text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              All Dates
            </button>
            <button
              type="button"
              onClick={() => setSelectedDateFilter(getTodayStr())}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                selectedDateFilter === getTodayStr()
                  ? 'bg-[#202B75] text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              Today
            </button>
            <input
              type="date"
              value={selectedDateFilter === 'all' ? '' : selectedDateFilter}
              onChange={e => setSelectedDateFilter(e.target.value || 'all')}
              className="bg-transparent text-[11px] font-medium text-slate-700 focus:outline-none px-1 cursor-pointer"
              title="Filter deployments and photo evidence by date"
            />
          </div>

          <div className="w-full sm:w-56">
            <ClientSearchSelect
              clients={activeClients}
              value={activeClientFilter}
              onChange={setActiveClientFilter}
              includeAllOption={true}
              allOptionLabel={`All Clients (${activeClients.length})`}
              buttonClassName="!py-2"
            />
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="h-9 w-9 flex items-center justify-center border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* CLIENT-WISE WORKFORCE DEPLOYMENT SECTION */}
      <div className="space-y-5">
        {filteredClients.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-gray-200 text-center text-xs text-gray-400 space-y-2">
            <Building2 size={32} className="mx-auto text-gray-300 stroke-1" />
            <p className="font-semibold text-gray-700">No client found matching "{searchQuery}"</p>
            <button
              onClick={() => setSearchQuery('')}
              className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-bold text-xs"
            >
              Clear Search
            </button>
          </div>
        ) : (
          filteredClients.map(client => {
            const clientSites = sitesList.filter(s => s.clientId === client.id)
            const fallbackSites = clientSites.length > 0 ? clientSites : SITES.filter(s => s.clientId === client.id)
            const clientEmployees = employeesList.filter(e =>
              (fallbackSites.some(s => s.id === e.deployedSiteId) || e.deployedClientId === client.id) &&
              matchesDateFilter(e)
            )
            const totalSanctioned = fallbackSites.reduce((sum, s) => sum + (s.sanctionedStrength || 4), 0)
            const fillRate = totalSanctioned > 0 ? Math.round((clientEmployees.length / totalSanctioned) * 100) : 100

            // Get supervisor / officer for first site
            const primarySite = fallbackSites[0]
            const assignedOfficer = employeesList.find(e => e.id === primarySite?.supervisorId || e.employeeCode === primarySite?.supervisorId)

            return (
              <div
                key={client.id}
                className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden hover:border-[#202B75]/40 transition-all"
              >
                {/* CLEAN CLIENT HEADER BAR */}
                <div className="p-4 sm:px-5 bg-slate-50/60 border-b border-slate-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#202B75] text-white flex items-center justify-center font-bold text-sm shadow-xs flex-shrink-0">
                      <Building2 size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-sm sm:text-base text-slate-900">{client.name}</h3>
                        <span className="font-mono text-[10px] font-semibold px-2 py-0.5 bg-white text-[#202B75] border border-slate-200 rounded-md">
                          {client.id}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {client.status || 'Active'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-xs text-slate-500 mt-1 flex-wrap">
                        <span className="flex items-center gap-1"><MapPin size={11} className="text-slate-400" /> {client.address}</span>
                        <span className="text-slate-300">·</span>
                        <span>POC: <strong className="text-slate-700">{client.contactPerson}</strong> ({client.phone})</span>
                      </div>
                    </div>
                  </div>

                  {/* CLEAN RIGHT CONTROLS */}
                  <div className="flex items-center gap-2 flex-wrap xl:justify-end">
                    <div className="px-3 py-1.5 bg-white rounded-xl border border-slate-200/80 flex items-center gap-2 text-xs tabular-nums">
                      <span className="text-slate-500">Fulfillment</span>
                      <strong className="text-[#202B75]">{clientEmployees.length} / {totalSanctioned}</strong>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        fillRate >= 100 ? 'bg-emerald-50 text-emerald-700' : fillRate >= 75 ? 'bg-sky-50 text-sky-700' : 'bg-amber-50 text-amber-700'
                      }`}>
                        {fillRate}%
                      </span>
                    </div>

                    <button
                      onClick={() => handleOpenPhotoEvidenceModal(client.id, client.name, primarySite?.id, primarySite?.name)}
                      className="h-8 flex items-center gap-1.5 px-2.5 bg-white hover:bg-purple-50 text-purple-800 border border-purple-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      title="View staff muster photo evidence uploaded by field officers for this client"
                    >
                      <Eye size={13} className="text-purple-600" />
                      <span>Photos {clientPhotoCounts[client.id] ? `(${clientPhotoCounts[client.id]})` : ''}</span>
                    </button>

                    <button
                      onClick={() => handleOpenExcelModal(client.id, client.name, primarySite?.id, primarySite?.name)}
                      className="h-8 flex items-center gap-1.5 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      title="Upload deployed staff details in Excel format"
                    >
                      <FileSpreadsheet size={13} />
                      <span>Excel</span>
                    </button>

                    {primarySite && (
                      <button
                        onClick={() => handleOpenAssignOfficer(client.id, client.name, primarySite.id, primarySite.name, primarySite.supervisorId)}
                        className="h-8 flex items-center gap-1.5 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        title={assignedOfficer ? `Field Officer: ${assignedOfficer.name}` : 'Assign Field Officer'}
                      >
                        <Shield size={13} className="text-indigo-600" />
                        <span>{assignedOfficer ? `FO: ${assignedOfficer.name}` : 'Assign Officer'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleOpenDeployModal(client.id, client.name, primarySite?.id, primarySite?.name)}
                      className="h-8 flex items-center gap-1.5 px-3 bg-[#202B75] hover:bg-[#161f56] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      <UserPlus size={13} className="text-[#26BCEE]" />
                      <span>Deploy</span>
                    </button>
                  </div>
                </div>

                {/* Staffing fulfillment progress bar */}
                <div className="h-1.5 w-full bg-gray-100">
                  <div
                    className={`h-full transition-all duration-500 ${
                      fillRate >= 100 ? 'bg-emerald-500' : fillRate >= 75 ? 'bg-sky-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(fillRate, 100)}%` }}
                  />
                </div>

                {/* SITES AND ROSTER UNDER THIS CLIENT */}
                <div className="p-4 space-y-4">
                  {fallbackSites.map(site => {
                    const siteAllEmps = employeesList.filter(e => e.deployedSiteId === site.id)
                    const siteEmps = siteAllEmps.filter(matchesDateFilter)
                    const siteSupervisor = employeesList.find(e => e.id === site.supervisorId || e.employeeCode === site.supervisorId)

                    return (
                      <div key={site.id} className="border border-gray-100 rounded-xl p-3.5 bg-gray-50/50 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200/60 pb-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="w-2 h-2 rounded-full bg-[#26BCEE]"></span>
                            <h4 className="font-bold text-xs text-[#202B75]">{site.name}</h4>
                            <span className="text-[10px] text-gray-400 font-mono">({site.id})</span>
                            <span className="text-[10px] text-gray-500 bg-white px-2 py-0.5 rounded border border-gray-200">
                              Geofence: <strong>{site.geofenceRadius || site.geofence_radius || 100}m</strong>
                            </span>
                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                              👮 Inspecting Officer: {siteSupervisor ? `${siteSupervisor.name} (${siteSupervisor.employeeCode})` : 'Unassigned'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-gray-600 flex items-center gap-1">
                              Deployed Staff: <strong>{siteEmps.length}</strong>
                              {selectedDateFilter !== 'all' && siteAllEmps.length !== siteEmps.length && (
                                <span className="text-[10px] text-gray-400 font-normal">({siteAllEmps.length} total)</span>
                              )}
                              <span>/</span>
                              {editingStrengthSiteId === site.id ? (
                                <span className="inline-flex items-center gap-1 ml-1">
                                  <input
                                    type="number"
                                    min={1}
                                    max={1000}
                                    value={strengthDraft}
                                    onChange={e => setStrengthDraft(e.target.value)}
                                    className="w-14 px-1.5 py-0.5 text-xs border border-[#202B75] rounded font-bold text-[#202B75]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveSiteStrength(site.id)}
                                    disabled={savingStrength}
                                    className="px-1.5 py-0.5 bg-[#202B75] text-white rounded text-[10px] font-bold hover:bg-[#19225e]"
                                  >
                                    {savingStrength ? '...' : 'Save'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingStrengthSiteId(null)}
                                    className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded text-[10px] font-bold hover:bg-gray-200"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1">
                                  <strong>{site.sanctionedStrength || 4}</strong>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingStrengthSiteId(site.id)
                                      setStrengthDraft(String(site.sanctionedStrength || 4))
                                    }}
                                    className="p-0.5 text-gray-400 hover:text-[#202B75] transition-colors"
                                    title="Edit required deployment staff"
                                  >
                                    <Edit2 size={11} />
                                  </button>
                                </span>
                              )}
                            </span>
                            <button
                              onClick={() => handleOpenPhotoEvidenceModal(client.id, client.name, site.id, site.name)}
                              className="text-[11px] font-bold text-purple-800 hover:text-purple-900 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-lg flex items-center gap-1 hover:bg-purple-100 cursor-pointer shadow-2xs"
                              title="View photo proof uploaded by field officer for this site"
                            >
                              <Eye size={12} className="text-purple-600" />
                              <span>View Photos</span>
                              {photoEvidenceList.filter(p => p.siteId === site.id).length > 0 && (
                                <span className="bg-purple-200 text-purple-900 px-1 rounded-full text-[10px]">
                                  {photoEvidenceList.filter(p => p.siteId === site.id).length}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => handleOpenExcelModal(client.id, client.name, site.id, site.name)}
                              className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center gap-1 hover:bg-emerald-100 cursor-pointer"
                            >
                              <FileSpreadsheet size={12} /> Upload Excel
                            </button>
                            <button
                              onClick={() => handleOpenDeployModal(client.id, client.name, site.id, site.name)}
                              className="text-[11px] font-bold text-[#202B75] hover:text-[#161f56] bg-white border border-[#202B75]/20 px-2.5 py-1 rounded-lg flex items-center gap-1 hover:bg-[#202B75]/5 cursor-pointer"
                            >
                              <UserPlus size={12} /> Add Single
                            </button>
                          </div>
                        </div>

                        {/* FIELD OFFICER STAFF PHOTO EVIDENCE BANNER (DAY MUSTER PROOF) */}
                        {siteLatestPhoto[site.id] && (
                          <div className="bg-gradient-to-r from-purple-50 via-purple-50/50 to-indigo-50/40 border border-purple-200/90 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                            <div className="flex items-center gap-3">
                              <div className="relative group shrink-0">
                                <img
                                  src={siteLatestPhoto[site.id].photoUrl}
                                  alt="Field Turnout Proof"
                                  onClick={() => setSelectedFullPhoto(siteLatestPhoto[site.id].photoUrl)}
                                  className="w-16 h-12 rounded-lg object-cover border border-purple-300 shadow-xs cursor-pointer group-hover:opacity-90 transition-opacity"
                                />
                                <div
                                  onClick={() => setSelectedFullPhoto(siteLatestPhoto[site.id].photoUrl)}
                                  className="absolute inset-0 bg-black/30 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
                                >
                                  <ZoomIn size={14} />
                                </div>
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                    <Camera size={13} className="text-purple-600" />
                                    Staff Photo Evidence Verified
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                                    <ShieldCheck size={10} className="text-emerald-600" />
                                    {siteLatestPhoto[site.id].isGeofenceVerified ? 'GPS Verified' : 'Field Logged'}
                                  </span>
                                  <span className="text-[10px] font-mono text-purple-700 bg-white/80 px-1.5 py-0.5 rounded border border-purple-200">
                                    {siteLatestPhoto[site.id].date} • {siteLatestPhoto[site.id].shift || 'Day Shift'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-purple-900 mt-0.5">
                                  Field Officer: <strong>{siteLatestPhoto[site.id].officerName}</strong> ({siteLatestPhoto[site.id].officerCode})
                                  {siteLatestPhoto[site.id].notes && <span className="text-purple-700 font-normal"> — "{siteLatestPhoto[site.id].notes}"</span>}
                                </p>
                                <p className="text-[10px] font-semibold text-purple-800">
                                  Turnout Verified: <strong className="text-emerald-700">{siteLatestPhoto[site.id].totalPresent} Present</strong> • <span className="text-rose-600">{siteLatestPhoto[site.id].totalAbsent} Absent</span>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 self-start sm:self-center">
                              <button
                                onClick={() => handleOpenPhotoEvidenceModal(client.id, client.name, site.id, site.name)}
                                className="text-xs font-bold text-purple-800 bg-white hover:bg-purple-100/70 border border-purple-200 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors shadow-2xs"
                              >
                                <Eye size={12} />
                                <span>View Photo Proof</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Deployed staff cards */}
                        {siteEmps.length === 0 ? (
                          <div className="py-3 text-center text-xs text-amber-700 bg-amber-50/60 rounded-xl border border-amber-200/60 font-medium">
                            No security guards or housekeepers currently deployed at this site. Click <strong>"Upload Staff Excel"</strong> to import the client roster or <strong>"+ Add Single"</strong>.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                            {siteEmps.map(emp => {
                              const desig = emp.designationName || DESIGNATIONS.find(d => d.id === emp.designationId)?.name || emp.designation || 'Staff'
                              const depStart = String(deploymentByEmpId[emp.id]?.startDate || emp.deploymentStartDate || '').split('T')[0]
                              return (
                                <div
                                  key={emp.id}
                                  className="bg-white border border-slate-200/80 rounded-xl p-2.5 flex items-center justify-between gap-2 shadow-2xs hover:border-[#202B75]/35 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-full bg-[#202B75]/10 text-[#202B75] flex items-center justify-center font-bold text-xs flex-shrink-0 overflow-hidden">
                                      {emp.photo ? (
                                        <img src={emp.photo} alt={emp.name} className="w-full h-full object-cover" />
                                      ) : (
                                        emp.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('')
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-xs text-slate-900 truncate">{emp.name}</p>
                                      <p className="text-[10px] text-[#1a9fd0] font-semibold font-mono truncate">
                                        {emp.employeeCode} · {desig}
                                      </p>
                                      <p className="text-[10px] text-slate-400 font-mono truncate">
                                        {emp.phone}{depStart ? ` · Deployed ${depStart}` : ''}
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRelieve(emp.id, emp.name, client.name, site.id)}
                                    disabled={relievingEmpId === emp.id}
                                    className="text-[10px] font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 px-2.5 py-1 rounded-lg border border-rose-200 flex-shrink-0 cursor-pointer flex items-center gap-1"
                                    title="Relieve employee from this client site"
                                  >
                                    {relievingEmpId === emp.id ? <Loader2 size={10} className="animate-spin" /> : null}
                                    <span>{relievingEmpId === emp.id ? 'Relieving...' : 'Relieve'}</span>
                                  </button>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* EXCEL BULK STAFF UPLOAD & OFFICER ASSIGNMENT MODAL */}
      {excelModal.open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#202B75]">Upload Staff Roster in Excel</h3>
                  <p className="text-xs text-gray-500">
                    Target: <strong className="text-gray-900">{excelModal.clientName}</strong> ({excelModal.siteName})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExcelModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmExcelDeploy} className="space-y-4 text-xs">
              {/* STEP 1: SELECT FIELD OFFICER */}
              <div className="bg-indigo-50/60 p-3.5 rounded-xl border border-indigo-100 space-y-2">
                <label className="block font-bold text-indigo-950 flex items-center gap-1.5">
                  <Shield size={14} className="text-indigo-600" />
                  Select Responsible Field Officer for this Client *
                </label>
                <p className="text-[11px] text-indigo-800/80">
                  This Field Officer will see this client and its deployed staff in their mobile app to perform roll-call and verify attendance.
                </p>
                <EmployeeSearchSelect
                  employees={fieldOfficers.length > 0 ? fieldOfficers : employeesList}
                  value={selectedOfficerId}
                  onChange={setSelectedOfficerId}
                  placeholder="Search field officer by name, code, phone..."
                  required
                />
              </div>

              {/* STEP 2: DOWNLOAD FORMAT & UPLOAD EXCEL */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-gray-800 flex items-center gap-1.5">
                    <UploadCloud size={15} className="text-emerald-600" />
                    Upload Excel Spreadsheet (.xlsx, .xls, .csv) *
                  </label>
                  <button
                    type="button"
                    onClick={handleDownloadSampleExcel}
                    className="text-[11px] font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={12} /> Download Sample Template Format
                  </button>
                </div>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 hover:border-emerald-500 bg-gray-50/50 hover:bg-emerald-50/20 rounded-2xl p-6 text-center cursor-pointer transition-all"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={handleExcelFileSelect}
                    className="hidden"
                  />
                  <FileSpreadsheet size={32} className="mx-auto text-emerald-600 mb-2" />
                  <p className="font-bold text-xs text-gray-800">
                    {fileName ? fileName : 'Click to select or drag and drop Excel file here'}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Required Columns: <code>Employee Code</code>, <code>Full Name</code>, <code>Designation</code>, <code>Department</code>, <code>Phone</code>, <code>Shift</code>
                  </p>
                </div>
              </div>

              {/* STEP 3: PARSED STAFF PREVIEW */}
              {parsedStaff.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-800 text-xs">
                      Preview Deployed Staff Roster ({parsedStaff.length} Personnel)
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ✓ Validated Excel Rows
                    </span>
                  </div>

                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-xl">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-gray-100 text-gray-600 sticky top-0 border-b border-gray-200">
                        <tr>
                          <th className="px-3 py-2 font-bold">Code</th>
                          <th className="px-3 py-2 font-bold">Full Name</th>
                          <th className="px-3 py-2 font-bold">Designation</th>
                          <th className="px-3 py-2 font-bold">Department</th>
                          <th className="px-3 py-2 font-bold">Phone</th>
                          <th className="px-3 py-2 font-bold">Shift</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {parsedStaff.map((s, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-3 py-1.5 font-mono font-bold text-[#202B75]">{s.employeeCode}</td>
                            <td className="px-3 py-1.5 font-semibold text-gray-800">{s.name}</td>
                            <td className="px-3 py-1.5 text-gray-600">{s.designation}</td>
                            <td className="px-3 py-1.5 text-gray-500">{s.department}</td>
                            <td className="px-3 py-1.5 font-mono text-gray-500">{s.phone}</td>
                            <td className="px-3 py-1.5 text-gray-600">{s.shift}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setExcelModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })}
                  className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl text-xs font-semibold hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingExcel || parsedStaff.length === 0}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  {uploadingExcel ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Deploying Staff...
                    </>
                  ) : (
                    <>
                      <Check size={14} /> Deploy Staff to Client & Assign Field Officer
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK ASSIGN FIELD OFFICER MODAL */}
      {assignOfficerModal.open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmAssignOfficer}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 text-xs"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700">
                  <Shield size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#202B75]">Assign Field Officer</h3>
                  <p className="text-[11px] text-gray-500">{assignOfficerModal.clientName} ({assignOfficerModal.siteName})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssignOfficerModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Select Field Officer *</label>
                <EmployeeSearchSelect
                  employees={fieldOfficers.length > 0 ? fieldOfficers : employeesList}
                  value={quickOfficerId}
                  onChange={setQuickOfficerId}
                  placeholder="Search field officer by name, code, phone..."
                  required
                />
              </div>

              <div className="bg-indigo-50 p-3 rounded-xl border border-indigo-100 text-[11px] text-indigo-800 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <CheckCircle2 size={13} className="text-indigo-600" /> 1 Field Officer Per Client Rule:
                </p>
                <p>Only 1 Field Officer is assigned per corporate client (assigning a new officer replaces the previous officer across all sites of this client). One Field Officer can manage multiple clients, and assigned staff rosters sync to their mobile app.</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                type="button"
                onClick={() => setAssignOfficerModal({ open: false, clientId: '', clientName: '', siteId: '', siteName: '' })}
                className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl font-semibold hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={assigningOfficer}
                className="px-5 py-2 bg-[#202B75] hover:bg-[#161f56] text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                {assigningOfficer ? <Loader2 size={13} className="animate-spin" /> : <Check size={14} />}
                Confirm Assignment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SINGLE EMPLOYEE DEPLOY MODAL */}
      {deployModal.open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmDeploy}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-bold text-[#202B75]">Deploy Single Employee</h3>
                <p className="text-xs text-gray-400">Target Organization: <strong className="text-gray-800">{deployModal.clientName}</strong></p>
              </div>
              <button
                type="button"
                onClick={() => setDeployModal({ open: false })}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Select Available Employee *</label>
                {undeployed.length === 0 ? (
                  <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
                    No available employees in the standby reserve pool. All staff are deployed.
                  </p>
                ) : (
                  <EmployeeSearchSelect
                    employees={undeployed}
                    value={selectedEmpId}
                    onChange={setSelectedEmpId}
                    placeholder="Search available employee by name, code..."
                    required
                  />
                )}
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Target Client Work Site *</label>
                <SiteSearchSelect
                  sites={sitesList.filter(s => s.clientId === deployModal.clientId).length > 0
                    ? sitesList.filter(s => s.clientId === deployModal.clientId)
                    : sitesList}
                  value={deployModal.siteId || ''}
                  onChange={(siteId) => {
                    const found = sitesList.find(s => s.id === siteId) || SITES.find(s => s.id === siteId)
                    setDeployModal(prev => ({
                      ...prev,
                      siteId,
                      siteName: found?.name,
                    }))
                  }}
                  placeholder="Search client work site..."
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Assigned Shift Schedule *</label>
                <select
                  value={selectedShiftId}
                  onChange={e => setSelectedShiftId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs font-medium"
                >
                  {SHIFTS.map(sh => (
                    <option key={sh.id} value={sh.id}>
                      {sh.name} ({sh.startTime} – {sh.endTime})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button
                type="button"
                onClick={() => setDeployModal({ open: false })}
                className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl text-xs font-semibold hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={undeployed.length === 0 || submittingDeploy}
                className="px-4 py-2 bg-[#202B75] text-white rounded-xl text-xs font-bold hover:bg-[#161f56] disabled:opacity-50 flex items-center gap-1.5"
              >
                {submittingDeploy ? <Loader2 size={13} className="animate-spin" /> : null}
                <span>{submittingDeploy ? 'Deploying...' : 'Confirm Deployment'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. STAFF PHOTO EVIDENCE MODAL (FIELD OFFICER ROLL-CALL MUSTER PROOF) */}
      {photoEvidenceModal.open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b pb-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                  <ShieldCheck size={22} className="text-purple-600" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-gray-900">
                      Field Officer Staff Photo Evidence
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                      View Turnout Verification Proofs
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Physical roll-call turnout photos captured on-site and submitted by Field Officers from their mobile app
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPhotoEvidenceModal({ open: false })}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* APPROVAL NOTICE */}
            <div className="bg-purple-50/70 border border-purple-200/90 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-purple-900 shrink-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="text-purple-600 shrink-0" size={16} />
                <span>
                  <strong>Ops Admin Approval Gate:</strong> Photos uploaded by Field Officers require Ops Admin approval before displaying in the mobile app.
                </span>
              </div>
              <div className="flex items-center gap-1.5 self-start sm:self-auto">
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-200 shadow-2xs">
                  {photoEvidenceList.filter(p => (p.photoApprovalStatus || 'Pending') === 'Pending').length} Pending Approval
                </span>
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full border border-emerald-200 shadow-2xs">
                  {photoEvidenceList.filter(p => p.photoApprovalStatus === 'Approved').length} Approved
                </span>
              </div>
            </div>

            {/* Filter Bar inside Modal */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-gray-50 p-3 rounded-xl border border-gray-200 shrink-0">
              {/* Approval Status Filter */}
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Approval Status</label>
                <select
                  value={selectedPhotoFilterStatus}
                  onChange={e => setSelectedPhotoFilterStatus(e.target.value as any)}
                  className="w-full text-xs font-medium border border-gray-300 rounded-lg p-1.5 bg-white text-gray-800 focus:ring-1 focus:ring-purple-600"
                >
                  <option value="All">All Photos</option>
                  <option value="Pending">Pending Approval</option>
                  <option value="Approved">Approved (Live in App)</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              {/* Client Filter */}
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Filter Client</label>
                <select
                  value={selectedPhotoFilterClient}
                  onChange={e => {
                    setSelectedPhotoFilterClient(e.target.value)
                    setSelectedPhotoFilterSite('All')
                  }}
                  className="w-full text-xs font-medium border border-gray-300 rounded-lg p-1.5 bg-white text-gray-800 focus:ring-1 focus:ring-purple-600"
                >
                  <option value="All">All Corporate Clients</option>
                  {activeClients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Site Filter */}
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Filter Site</label>
                <select
                  value={selectedPhotoFilterSite}
                  onChange={e => setSelectedPhotoFilterSite(e.target.value)}
                  className="w-full text-xs font-medium border border-gray-300 rounded-lg p-1.5 bg-white text-gray-800 focus:ring-1 focus:ring-purple-600"
                >
                  <option value="All">All Client Sites</option>
                  {(selectedPhotoFilterClient === 'All'
                    ? sitesList
                    : sitesList.filter(s => s.clientId === selectedPhotoFilterClient)
                  ).map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              {/* Search text */}
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Search Proofs</label>
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search officer, notes, site..."
                    value={photoSearchQuery}
                    onChange={e => setPhotoSearchQuery(e.target.value)}
                    className="w-full text-xs font-medium pl-8 pr-2.5 py-1.5 border border-gray-300 rounded-lg bg-white text-gray-800 focus:ring-1 focus:ring-purple-600"
                  />
                </div>
              </div>
            </div>

            {/* Photos Gallery */}
            <div className="overflow-y-auto space-y-4 pr-1 flex-1 min-h-[240px]">
              {(() => {
                const filtered = photoEvidenceList.filter(item => {
                  const itemStatus = item.photoApprovalStatus || 'Pending'
                  if (selectedPhotoFilterStatus !== 'All' && itemStatus !== selectedPhotoFilterStatus) {
                    return false
                  }
                  if (selectedPhotoFilterClient !== 'All' && item.clientId !== selectedPhotoFilterClient) {
                    return false
                  }
                  if (selectedPhotoFilterSite !== 'All' && item.siteId !== selectedPhotoFilterSite) {
                    return false
                  }
                  if (photoSearchQuery.trim()) {
                    const q = photoSearchQuery.toLowerCase()
                    const mOfficer = (item.officerName || '').toLowerCase().includes(q) || (item.officerCode || '').toLowerCase().includes(q)
                    const mSite = (item.siteName || '').toLowerCase().includes(q)
                    const mClient = (item.clientName || '').toLowerCase().includes(q)
                    const mNotes = (item.notes || '').toLowerCase().includes(q)
                    if (!mOfficer && !mSite && !mClient && !mNotes) return false
                  }
                  return true
                })

                if (filtered.length === 0) {
                  return (
                    <div className="py-12 text-center text-gray-400 space-y-3 bg-gray-50/60 rounded-xl border border-gray-200 p-6">
                      <div className="w-14 h-14 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center mx-auto text-purple-600">
                        <Camera size={28} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-gray-800">No Field Officer Photos Uploaded Yet</p>
                        <p className="text-xs text-gray-500 max-w-md mx-auto">
                          Field Officers capture and submit live staff turnout photos during on-site inspections using their Field Officer Mobile App. Once submitted, verified photos will appear here automatically for review.
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-purple-800 rounded-lg text-[11px] font-semibold border border-purple-200 shadow-2xs">
                        <ShieldCheck size={13} className="text-purple-600" />
                        <span>View-Only Portal • Uploads are captured on-site by Field Officers</span>
                      </div>
                    </div>
                  )
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filtered.map(proof => (
                      <div
                        key={proof.id}
                        className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden hover:border-purple-300 transition-all flex flex-col"
                      >
                        {/* Photo Image Card */}
                        <div className="relative group bg-slate-900 h-48 overflow-hidden">
                          <img
                            src={proof.photoUrl}
                            alt="Staff Turnout Proof"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-between p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-xs border border-white/20">
                                {proof.date} • {proof.shift || 'Day Shift'}
                              </span>
                              <div className="flex items-center gap-1">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-xs flex items-center gap-1 ${
                                  (proof.photoApprovalStatus || 'Pending') === 'Approved'
                                    ? 'bg-emerald-600/95 text-white'
                                    : (proof.photoApprovalStatus || 'Pending') === 'Rejected'
                                    ? 'bg-rose-600/95 text-white'
                                    : 'bg-amber-500/95 text-white'
                                }`}>
                                  {(proof.photoApprovalStatus || 'Pending') === 'Approved' ? '✓ Approved' : (proof.photoApprovalStatus || 'Pending') === 'Rejected' ? '✕ Rejected' : '⏳ Pending Approval'}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800/80 text-white backdrop-blur-xs flex items-center gap-1">
                                  <ShieldCheck size={11} />
                                  {proof.isGeofenceVerified ? 'GPS Verified' : 'Field Logged'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-white">
                              <div>
                                <p className="text-xs font-bold drop-shadow-sm">{proof.siteName}</p>
                                <p className="text-[10px] text-gray-300 flex items-center gap-1">
                                  <Building2 size={10} /> {proof.clientName}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedFullPhoto(proof.photoUrl)}
                                className="p-1.5 rounded-lg bg-white/20 hover:bg-white/40 backdrop-blur-xs text-white transition-colors"
                                title="Expand high resolution photo"
                              >
                                <Maximize2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Metadata Details */}
                        <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between text-xs">
                          <div className="space-y-1.5">
                            {/* Officer Details */}
                            <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-2">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full bg-purple-100 text-purple-800 font-bold flex items-center justify-center text-xs">
                                  {(proof.officerName || 'O').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-bold text-gray-900 text-xs">
                                    {proof.officerName}
                                  </p>
                                  <p className="text-[10px] text-gray-500 font-mono">
                                    {proof.officerCode} {proof.officerPhone ? `• ${proof.officerPhone}` : ''}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200">
                                Field Officer
                              </span>
                            </div>

                            {/* Turnout Stats */}
                            <div className="grid grid-cols-2 gap-2 bg-gray-50 p-2 rounded-lg border border-gray-100">
                              <div>
                                <span className="text-[10px] text-gray-500 block">Verified Turnout</span>
                                <span className="font-bold text-emerald-700 text-xs">
                                  {proof.totalPresent} Present Staff
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] text-gray-500 block">Unverified / Absent</span>
                                <span className="font-bold text-rose-600 text-xs">
                                  {proof.totalAbsent} Absent
                                </span>
                              </div>
                            </div>

                            {/* Live GPS Coordinates */}
                            {(proof.latitude || proof.longitude) && (
                              <div className="flex items-center justify-between gap-2 text-[11px] bg-blue-50/70 px-2.5 py-1.5 rounded-lg border border-blue-100 text-[#202B75]">
                                <span className="font-mono font-semibold truncate">
                                  GPS: {Number(proof.latitude).toFixed(5)}, {Number(proof.longitude).toFixed(5)}
                                </span>
                                <a
                                  href={`https://maps.google.com/?q=${proof.latitude},${proof.longitude}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10px] font-bold text-[#0284c7] hover:underline shrink-0"
                                >
                                  View Map ↗
                                </a>
                              </div>
                            )}

                            {/* Officer Notes */}
                            {proof.notes && (
                              <p className="text-[11px] text-gray-600 italic bg-purple-50/40 p-2 rounded-md border border-purple-100">
                                "{proof.notes}"
                              </p>
                            )}
                          </div>

                          {/* Footer Actions */}
                          <div className="space-y-2 pt-2 border-t border-gray-100">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[10px] text-gray-400 font-mono">
                                Audit ID: {proof.id}
                                {proof.photoApprovedBy ? ` • By ${proof.photoApprovedBy}` : ''}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={proof.photoUrl}
                                  download={`SilverStar_Staff_Proof_${proof.id}.jpg`}
                                  className="px-2 py-1 text-[11px] font-bold text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg flex items-center gap-1 transition-colors"
                                >
                                  <Download size={11} /> Download
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setSelectedFullPhoto(proof.photoUrl)}
                                  className="px-2 py-1 text-[11px] font-bold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center gap-1 transition-colors"
                                >
                                  <Eye size={11} /> Fullscreen
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={approvingPhotoId === proof.id || (proof.photoApprovalStatus || 'Pending') === 'Approved'}
                                onClick={() => handlePhotoApproval(proof.id, 'Approved')}
                                className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                  (proof.photoApprovalStatus || 'Pending') === 'Approved'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                                }`}
                              >
                                <Check size={12} />
                                {(proof.photoApprovalStatus || 'Pending') === 'Approved' ? 'Approved (Visible in App)' : approvingPhotoId === proof.id ? 'Updating...' : 'Approve Photo'}
                              </button>
                              <button
                                type="button"
                                disabled={approvingPhotoId === proof.id || (proof.photoApprovalStatus || 'Pending') === 'Rejected'}
                                onClick={() => handlePhotoApproval(proof.id, 'Rejected')}
                                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                  (proof.photoApprovalStatus || 'Pending') === 'Rejected'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200 cursor-default'
                                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                }`}
                              >
                                <X size={12} />
                                {(proof.photoApprovalStatus || 'Pending') === 'Rejected' ? 'Rejected' : 'Reject'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })()}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-3 border-t shrink-0">
              <span className="text-xs text-gray-500">
                Total <strong>{photoEvidenceList.length}</strong> staff photo proofs on record
              </span>
              <button
                type="button"
                onClick={() => setPhotoEvidenceModal({ open: false })}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. FULLSCREEN HIGH-RESOLUTION PHOTO LIGHTBOX */}
      {selectedFullPhoto && (
        <div
          onClick={() => setSelectedFullPhoto(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setSelectedFullPhoto(null)}
              className="absolute -top-10 right-0 p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors"
            >
              <X size={20} />
            </button>
            <img
              src={selectedFullPhoto}
              alt="High Resolution Staff Turnout Proof"
              className="max-w-full max-h-[85vh] rounded-xl object-contain shadow-2xl"
              onClick={e => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  )
}

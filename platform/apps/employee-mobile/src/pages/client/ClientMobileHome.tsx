import { useState, useEffect } from 'react';
import { api } from '@mock/mockData';
import { Users, UserCheck, UserX, Building, Receipt, ChevronRight, CheckCircle2, ShieldCheck, Bell } from 'lucide-react';

interface ClientMobileHomeProps {
  currentUser?: any;
  onNavigateTab: (tab: string) => void;
}

export default function ClientMobileHome({ currentUser, onNavigateTab }: ClientMobileHomeProps) {
  const [client, setClient] = useState<any>(currentUser || null);
  const [sites, setSites] = useState<any[]>([]);
  const [deployments, setDeployments] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const targetClientId = currentUser?.clientId || currentUser?.id;
    if (!targetClientId) {
      setLoading(false);
      return;
    }

    Promise.all([
      api.getClients().catch(() => []),
      api.getSites(targetClientId).catch(() => []),
      api.getDeployments({ clientId: targetClientId, status: 'Active' }).catch(() => []),
      api.getAttendance({ clientId: targetClientId, date: 'today' }).catch(() => []),
      api.getInvoices({ clientId: targetClientId }).catch(() => []),
    ]).then(([clientsData, sitesData, depData, attData, invData]) => {
      if (!isMounted) return;
      const foundClient = (clientsData || []).find((c: any) => c.id === targetClientId) || currentUser;
      setClient(foundClient);
      setSites(Array.isArray(sitesData) ? sitesData : []);
      const activeDeps = (Array.isArray(depData) ? depData : []).filter((d: any) => d.status === 'Active');
      setDeployments(activeDeps);
      setAttendance(Array.isArray(attData) ? attData : []);
      setInvoices(Array.isArray(invData) ? invData : []);
      setLoading(false);
    });

    return () => { isMounted = false; };
  }, [currentUser]);

  const nonOfficerDeps = deployments.filter((d) => {
    const des = String(d.designationName || '').toLowerCase();
    return !des.includes('field officer') && !des.includes('field_officer');
  });
  const staffAttendance = attendance.filter((a) => !a.isFieldOfficer);
  const presentEmpSet = new Set(
    staffAttendance
      .filter((a) => a.status === 'Present' || a.status === 'Late' || Boolean(a.punchIn))
      .map((a) => a.employeeId || a.employeeCode || a.id)
  );

  const presentCount = presentEmpSet.size;
  const totalDeployed = nonOfficerDeps.length;
  const absentCount = Math.max(0, totalDeployed - presentCount);
  const totalSanctioned = sites.reduce((sum, s) => sum + (Number(s.sanctionedStrength) || 0), 0);
  const pendingBills = invoices.filter((i) => i.status !== 'Paid');
  const pendingAmount = pendingBills.reduce((s, i) => s + (Number(i.balanceAmount ?? i.totalAmount) || 0), 0);

  return (
    <div className="p-3.5 sm:p-4 space-y-4 max-w-md mx-auto">
      
      {/* Welcome Card */}
      <div className="bg-gradient-to-r from-[#1A2B79] via-[#162363] to-[#0E163D] rounded-3xl p-5 text-white shadow-xl relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300 bg-white/10 px-2.5 py-0.5 rounded-full border border-white/20">
            Corporate Client Portal
          </span>
          <span className="text-[10px] text-white/70 font-mono">
            {new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </div>

        <div className="mt-3">
          <h2 className="text-base font-black text-white">
            {client?.name || client?.clientName || 'Corporate Client'}
          </h2>
          <p className="text-xs text-cyan-200/90 font-medium">
            Contact: {client?.contactPerson || client?.contact_person || client?.phone || 'Authorized Account'}
          </p>
        </div>

        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/15 text-[11px] text-emerald-300 font-bold">
          <CheckCircle2 size={13} />
          <span>Active Contract · Live Operations Sync</span>
        </div>
      </div>

      {/* Payment Reminder Banner (Regular Client Billing Alerts) */}
      {!loading && pendingBills.length > 0 && (
        <div
          onClick={() => onNavigateTab('client-billing')}
          className="bg-amber-50 border border-amber-300 rounded-3xl p-4 shadow-xs flex items-center justify-between gap-3 cursor-pointer hover:border-amber-500 transition-all"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Bell size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-950">
                Payment Reminder · {pendingBills.length} Pending {pendingBills.length === 1 ? 'Bill' : 'Bills'}
              </p>
              <p className="text-[11px] text-amber-800 font-semibold mt-0.5">
                Outstanding balance: ₹{pendingAmount.toLocaleString('en-IN')}
                {pendingBills[0]?.dueDate ? ` · Due ${pendingBills[0].dueDate}` : ''}
              </p>
            </div>
          </div>
          <ChevronRight size={16} className="text-amber-700 shrink-0" />
        </div>
      )}

      {/* 4-Stat Grid (Actual Live DB Numbers) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          onClick={() => onNavigateTab('client-attendance')}
          className="bg-white p-4 rounded-3xl border border-emerald-200 shadow-sm cursor-pointer hover:border-emerald-500 transition-all space-y-1"
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserCheck size={16} />
          </div>
          <div className="text-xl font-black text-emerald-600">{loading ? '—' : presentCount}</div>
          <p className="text-xs font-bold text-slate-800">Present Staff Today</p>
          <p className="text-[10px] text-emerald-700 font-bold">
            {loading
              ? 'Loading...'
              : `${presentCount} of ${totalDeployed} deployed (${Math.round((presentCount / (totalDeployed || 1)) * 100)}%)`}
          </p>
        </div>

        <div
          onClick={() => onNavigateTab('client-deployment')}
          className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm cursor-pointer hover:border-[#1A2B79] transition-all space-y-1"
        >
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1A2B79] flex items-center justify-center">
            <Users size={16} />
          </div>
          <div className="text-xl font-black text-[#1A2B79]">{loading ? '—' : totalDeployed}</div>
          <p className="text-xs font-bold text-slate-800">Deployed Staff</p>
          <p className="text-[10px] text-slate-500">
            {totalSanctioned > 0 ? `Required: ${totalSanctioned} Staff` : 'Assigned to your sites'}
          </p>
        </div>

        <div
          onClick={() => onNavigateTab('client-attendance')}
          className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm cursor-pointer hover:border-[#1A2B79] transition-all space-y-1"
        >
          <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <UserX size={16} />
          </div>
          <div className="text-xl font-black text-amber-600">{loading ? '—' : absentCount}</div>
          <p className="text-xs font-bold text-slate-800">Not Marked / Absent</p>
          <p className="text-[10px] text-slate-400">Awaiting Field Officer muster</p>
        </div>

        <div
          onClick={() => onNavigateTab('client-sites')}
          className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm cursor-pointer hover:border-[#1A2B79] transition-all space-y-1"
        >
          <div className="w-8 h-8 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center">
            <Building size={16} />
          </div>
          <div className="text-xl font-black text-[#1A2B79]">{loading ? '—' : sites.length}</div>
          <p className="text-xs font-bold text-slate-800">Active Campuses</p>
          <p className="text-[10px] text-slate-400">GPS Geofenced Sites</p>
        </div>
      </div>

      {/* Billing & Invoices Quick Card */}
      <div
        onClick={() => onNavigateTab('client-billing')}
        className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm flex items-center justify-between cursor-pointer hover:border-[#1A2B79] transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-[#1A2B79] flex items-center justify-center shrink-0">
            <Receipt size={18} />
          </div>
          <div>
            <p className="text-xs font-black text-slate-900">Bills &amp; Tax Invoices ({invoices.length})</p>
            <p className="text-[11px] text-slate-500">
              {pendingBills.length > 0
                ? `${pendingBills.length} pending · ₹${pendingAmount.toLocaleString('en-IN')} due`
                : invoices.length > 0
                ? 'All issued bills paid & confirmed'
                : 'View generated & manual bills'}
            </p>
          </div>
        </div>
        <ChevronRight size={16} className="text-slate-400" />
      </div>

      {/* Deployed Workforce Preview */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Users size={14} className="text-[#1A2B79]" />
            <span>Assigned Security & Staff</span>
          </div>
          <button
            onClick={() => onNavigateTab('client-deployment')}
            className="text-[11px] font-bold text-[#1A2B79] hover:underline flex items-center gap-0.5"
          >
            <span>View All</span>
            <ChevronRight size={12} />
          </button>
        </div>

        <div className="space-y-2">
          {nonOfficerDeps.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-3">No staff currently deployed at this client.</p>
          ) : nonOfficerDeps.slice(0, 3).map((dep) => {
            const isPresentToday = presentEmpSet.has(dep.employeeId || dep.employeeCode || dep.id);
            return (
            <div
              key={dep.id}
              className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100 flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-bold text-slate-900">{dep.employeeName || dep.name || 'Staff Member'}</p>
                <p className="text-[10px] text-slate-400 font-mono">
                  {dep.employeeCode || dep.id} · {dep.designationName || 'Security Guard'}
                </p>
              </div>
              <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full ${
                isPresentToday ? 'text-emerald-700 bg-emerald-100' : 'text-amber-700 bg-amber-100'
              }`}>
                <ShieldCheck size={10} /> {isPresentToday ? 'Present' : 'Deployed'}
              </span>
            </div>
            );
          })}
        </div>
      </div>

      {/* Quick Contact Desk */}
      <div className="bg-slate-50 rounded-3xl p-4 border border-slate-200 text-xs flex items-center justify-between">
        <div>
          <span className="font-bold text-slate-800 block">Dedicated Operations Desk</span>
          <span className="text-[10px] text-slate-500">24/7 client helpline & emergency relief</span>
        </div>
        <a
          href="tel:+918041234567"
          className="px-3.5 py-2 bg-[#1A2B79] text-white font-bold rounded-xl text-xs shadow-sm hover:bg-[#14215e] transition-colors"
        >
          Call Ops
        </a>
      </div>

    </div>
  );
}


import { useState, useEffect } from 'react';
import { api } from '@mock/mockData';
import { ShieldCheck, Calendar, Clock, MapPin, Search, AlertCircle, RefreshCw, Camera, X } from 'lucide-react';

interface ClientMobileAttendanceProps {
  currentUser?: any;
}

export default function ClientMobileAttendance({ currentUser }: ClientMobileAttendanceProps) {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().split('T')[0];
  });
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadAttendance();
  }, [selectedDate, currentUser]);

  const loadAttendance = () => {
    setLoading(true);
    const targetClientId = currentUser?.clientId || currentUser?.id;
    api.getAttendance({ clientId: targetClientId, date: selectedDate, approvedOnly: true })
      .then((data) => {
        setRecords((Array.isArray(data) ? data : []).filter((r: any) => !r.isFieldOfficer));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  const filtered = records.filter(
    (r) =>
      (r.employeeName && r.employeeName.toLowerCase().includes(search.toLowerCase())) ||
      (r.employeeCode && r.employeeCode.toLowerCase().includes(search.toLowerCase())) ||
      (r.siteName && r.siteName.toLowerCase().includes(search.toLowerCase()))
  );

  const presentCount = records.filter((r) => r.status === 'Present' || r.status === 'Late' || r.punchIn).length;

  return (
    <div className="p-3.5 sm:p-4 space-y-4 max-w-md mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-[#1A2B79]">Live Attendance Muster</h2>
          <p className="text-xs text-slate-500">Real-time gate punch verification at your sites</p>
        </div>
        <button
          onClick={loadAttendance}
          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
          title="Refresh"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Date Filter & Total Present */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-800"
        />
        <div className="text-right">
          <span className="text-[10px] text-slate-400 block font-medium">Present On Duty</span>
          <span className="text-base font-black text-emerald-700">{presentCount} Staff</span>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by guard name or campus..."
          className="w-full bg-white border border-slate-200 rounded-2xl pl-9 pr-4 py-2 text-xs font-medium focus:ring-2 focus:ring-[#1A2B79]"
        />
        <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
      </div>

      {/* Attendance Logs */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-400 border border-slate-100">
            No attendance logs found for this date.
          </div>
        ) : (
          filtered.map((rec) => (
            <div
              key={rec.id}
              className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-sm flex items-center justify-between hover:border-slate-300 transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-slate-900">{rec.employeeName}</span>
                  <span className="text-[9px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded">
                    {rec.employeeCode}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                  <MapPin size={10} className="text-rose-500" />
                  {rec.siteName || 'Campus Main Gate'}
                </p>
                <div className="flex items-center gap-2 text-[10px] font-mono pt-0.5">
                  <span className="text-emerald-700 font-bold">In: {rec.punchIn || '--:--'}</span>
                  {rec.punchOut && <span className="text-slate-500">Out: {rec.punchOut}</span>}
                </div>
              </div>

              <div className="text-right space-y-1">
                {rec.gpsVerified ? (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    <ShieldCheck size={11} /> GEOFENCE VERIFIED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    <AlertCircle size={11} /> PENDING GPS
                  </span>
                )}
                <p className="text-[9px] text-slate-400 font-mono">Status: {rec.status || 'Present'}</p>
                {(() => {
                  const approvalStatus = rec.photoApprovalStatus || 'Pending';
                  const approvedPhoto = approvalStatus === 'Approved' ? (rec.musterPhotoUrl || rec.selfieUrl) : null;
                  if (approvedPhoto) {
                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedPhoto(approvedPhoto)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-[#1A2B79] font-bold text-[9px] cursor-pointer"
                      >
                        <Camera size={10} /> View Proof
                      </button>
                    );
                  }
                  if (rec.punchIn) {
                    return (
                      <span className="inline-block text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                        {approvalStatus === 'Rejected' ? 'Photo Rejected' : 'Pending Ops Approval'}
                      </span>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>
          ))
        )}
      </div>

      {selectedPhoto && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-sm w-full rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-3 bg-slate-900 text-white flex items-center justify-between">
              <span className="font-bold text-xs flex items-center gap-1.5">
                <Camera size={14} className="text-[#26BCEE]" />
                Ops-Approved Photo Proof
              </span>
              <button type="button" onClick={() => setSelectedPhoto(null)} className="text-gray-400 hover:text-white p-1">
                <X size={18} />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-72 overflow-hidden">
              <img src={selectedPhoto} alt="Approved proof" className="w-full h-full object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


import { useState, useEffect } from 'react';
import { COMPANY, api, generateTaxInvoicePdf } from '@mock/mockData';
import {
  User,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Heart,
  LogOut,
  Key,
  Building,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  X,
  Shield,
  Check,
  Receipt,
  Download,
  Clock,
  ChevronRight,
} from 'lucide-react';

interface ProfileProps {
  onLogout: () => void;
  currentUser?: any;
  onOpenIntegrations?: () => void;
  onNavigateTab?: (tab: string) => void;
}

export default function Profile({ onLogout, currentUser, onOpenIntegrations, onNavigateTab }: ProfileProps) {
  const user = currentUser || {
    name: 'Ramesh Kumar',
    employeeCode: 'SS-10001',
    role: 'Field Employee',
    persona: 'field',
    phone: '+91 98765 43210',
    email: 'info@silverstarindia.net',
    bloodGroup: 'B+',
    siteName: 'Infosys - Electronic City Campus Phase 1',
    designationName: 'Security Guard',
  };

  const initials = (user.name || 'SS')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n: string) => n[0].toUpperCase())
    .join('');

  // Password Change State
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Client Billing Section State (when logged in as Corporate Client)
  const isClientUser =
    user.persona === 'client' ||
    user.role === 'Corporate Client' ||
    Boolean(user.portalUsername);
  const [clientInvoices, setClientInvoices] = useState<any[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [previewBill, setPreviewBill] = useState<any | null>(null);

  useEffect(() => {
    if (!isClientUser) return;
    const cid = user.clientId || user.id;
    if (!cid) return;
    setLoadingBills(true);
    api.getInvoices({ clientId: cid })
      .then((res) => setClientInvoices(Array.isArray(res) ? res : []))
      .catch(() => setClientInvoices([]))
      .finally(() => setLoadingBills(false));
  }, [isClientUser, user.clientId, user.id]);

  const handleDownloadBill = (inv: any) => {
    const url = inv.gstBillFileUrl;
    if (url && (url.startsWith('data:') || url.startsWith('http'))) {
      const a = document.createElement('a');
      a.href = url;
      a.download = inv.fileName || `${inv.invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    generateTaxInvoicePdf({
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      clientName: inv.clientName || user.name || 'Corporate Client',
      clientAddress: inv.clientAddress || '',
      subtotal: Number(inv.subtotal) || Number(inv.totalAmount) || 0,
      taxRate: (Number(inv.cgstRate) || 0) + (Number(inv.sgstRate) || 0) + (Number(inv.igstRate) || 0),
      serviceDescription: inv.notes || `Facility Security Services (${inv.billingMonth || inv.invoiceDate})`,
    });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!currentPassword.trim()) {
      setErrorMsg('Please enter your current password.');
      return;
    }
    if (!newPassword.trim()) {
      setErrorMsg('Please enter a new password.');
      return;
    }
    if (newPassword.trim().length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setErrorMsg('New passwords do not match. Please verify.');
      return;
    }
    if (currentPassword.trim() === newPassword.trim()) {
      setErrorMsg('New password must be different from current password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.changePassword({
        userId: user.id || user.employeeId,
        employeeCode: user.employeeCode,
        username: user.portalUsername || user.username,
        email: user.email,
        persona: user.persona,
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
      });

      if (res && res.success) {
        setSuccessMsg(res.message || 'Password changed successfully!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => {
          setShowPasswordModal(false);
          setSuccessMsg('');
        }, 2500);
      } else {
        setErrorMsg('Failed to update password. Please check your credentials.');
      }
    } catch (err: any) {
      console.error('Password change error:', err);
      setErrorMsg(
        err.message ||
          'Unable to update password. Please check your current password or connection.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetPasswordModal = () => {
    setShowPasswordModal(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setSuccessMsg('');
  };

  return (
    <div className="p-3.5 sm:p-4 space-y-4 max-w-md mx-auto">
      {/* Header Profile Card */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm text-center relative overflow-hidden">
        <div className="w-18 h-18 rounded-2xl bg-gradient-to-br from-[#1A2B79] to-[#26BCEE] text-white flex items-center justify-center font-bold text-2xl mx-auto mb-2.5 shadow-md border-2 border-white ring-4 ring-[#1A2B79]/10">
          {initials}
        </div>
        <h3 className="font-black text-base text-slate-900">{user.name}</h3>
        <p className="text-xs text-[#1A2B79] font-bold mt-0.5">
          {user.designationName || user.role}
        </p>
        <div className="flex items-center justify-center gap-2 mt-2">
          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
            <CheckCircle2 size={11} /> PSARA Certified & Verified
          </span>
        </div>
      </div>

      {/* Account & Assignment Info */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-2.5 text-xs">
        <h4 className="font-black text-xs text-slate-900 mb-1">Account & Role Information</h4>

        <div className="flex justify-between py-1 border-b border-slate-100">
          <span className="text-slate-400">Account Type:</span>
          <span className="font-bold text-[#1A2B79] capitalize">
            {user.persona === 'field' && 'Field Staff (Guard / Housekeeping)'}
            {user.persona === 'operations' && 'Operations Management'}
            {user.persona === 'client' && 'Corporate Client Facility Partner'}
          </span>
        </div>

        {user.employeeCode && (
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="text-slate-400">Employee Code:</span>
            <span className="font-mono font-bold text-slate-900">{user.employeeCode}</span>
          </div>
        )}

        {user.phone && (
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="text-slate-400">Phone Number:</span>
            <a href={`tel:${user.phone}`} className="font-mono font-semibold text-slate-900 hover:text-[#1A2B79]">
              {user.phone}
            </a>
          </div>
        )}

        {user.email && (
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="text-slate-400">Email Address:</span>
            <span className="font-semibold text-slate-900">{user.email}</span>
          </div>
        )}

        {user.siteName && (
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="text-slate-400">Assigned Facility:</span>
            <span className="font-semibold text-slate-900 truncate max-w-[200px] text-right">
              {user.siteName}
            </span>
          </div>
        )}

        {user.bloodGroup && (
          <div className="flex justify-between py-1">
            <span className="text-slate-400">Blood Group:</span>
            <span className="font-bold text-rose-600">{user.bloodGroup}</span>
          </div>
        )}
      </div>

      {/* CLIENT BILLING SECTION (Visible inside Client Profile) */}
      {isClientUser && (
        <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#1A2B79] flex items-center justify-center border border-indigo-100">
                <Receipt size={16} />
              </div>
              <div>
                <h4 className="font-black text-xs text-slate-900">Client Billing &amp; Invoices</h4>
                <p className="text-[11px] text-slate-400">Previous bills, manual uploads &amp; payment status</p>
              </div>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('client-billing')}
                className="text-[11px] font-bold text-[#1A2B79] hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>Open All</span>
                <ChevronRight size={13} />
              </button>
            )}
          </div>

          {(() => {
            const totalBilled = clientInvoices.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0);
            const totalPaid = clientInvoices.reduce(
              (s, i) => s + (i.status === 'Paid' ? Number(i.totalAmount) || 0 : Number(i.paidAmount) || 0),
              0
            );
            const totalDue = Math.max(0, totalBilled - totalPaid);
            return (
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="bg-slate-50 rounded-xl p-2 border border-slate-100">
                  <span className="text-[9px] text-slate-400 block">Billed</span>
                  <span className="font-black text-[#1A2B79] text-[11px]">₹{totalBilled.toLocaleString('en-IN')}</span>
                </div>
                <div className="bg-emerald-50 rounded-xl p-2 border border-emerald-100">
                  <span className="text-[9px] text-emerald-700 block">Paid</span>
                  <span className="font-black text-emerald-700 text-[11px]">₹{totalPaid.toLocaleString('en-IN')}</span>
                </div>
                <div className="bg-amber-50 rounded-xl p-2 border border-amber-100">
                  <span className="text-[9px] text-amber-700 block">Due</span>
                  <span className="font-black text-amber-700 text-[11px]">₹{totalDue.toLocaleString('en-IN')}</span>
                </div>
              </div>
            );
          })()}

          {loadingBills ? (
            <p className="text-[11px] text-slate-400 text-center py-3">Loading client bills...</p>
          ) : clientInvoices.length === 0 ? (
            <div className="bg-slate-50 rounded-2xl p-3 text-center text-[11px] text-slate-500 border border-slate-100">
              No bills issued to your account yet. Quick bills and manual uploaded bills will appear here.
            </div>
          ) : (
            <div className="space-y-2">
              {clientInvoices.slice(0, 5).map((inv) => {
                const isPaid = inv.status === 'Paid';
                const hasFile =
                  inv.gstBillFileUrl &&
                  (inv.gstBillFileUrl.startsWith('data:') || inv.gstBillFileUrl.startsWith('http'));
                return (
                  <div
                    key={inv.id}
                    className="bg-slate-50 rounded-2xl p-2.5 border border-slate-100 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#1A2B79] text-[11px]">{inv.invoiceNumber}</span>
                        <span className="ml-1.5 text-[9px] px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                          {inv.billType || 'GST Invoice'}
                        </span>
                        <p className="text-[10px] text-slate-500">
                          {inv.billingMonth || inv.invoiceDate} · Due {inv.dueDate}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-[#1A2B79] text-xs">
                          ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                        </p>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {isPaid ? <CheckCircle2 size={9} /> : <Clock size={9} />}
                          {inv.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {hasFile && (
                        <button
                          type="button"
                          onClick={() => setPreviewBill(inv)}
                          className="flex-1 py-1 px-2 bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Eye size={11} /> View File
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadBill(inv)}
                        className="flex-1 py-1 px-2 bg-[#1A2B79] text-white rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download size={11} /> {hasFile ? 'Download' : 'PDF'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('client-billing')}
              className="w-full py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-[#1A2B79] border border-indigo-200 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Receipt size={13} />
              <span>View Full Billing History ({clientInvoices.length})</span>
            </button>
          )}
        </div>
      )}

      {previewBill && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-[#1A2B79] text-white flex items-center justify-between">
              <p className="text-xs font-bold">{previewBill.invoiceNumber}</p>
              <button type="button" onClick={() => setPreviewBill(null)} className="text-white/80 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 bg-slate-100 max-h-[65vh] overflow-auto text-center">
              {String(previewBill.gstBillFileUrl || '').startsWith('data:image/') ? (
                <img src={previewBill.gstBillFileUrl} alt={previewBill.invoiceNumber} className="max-w-full mx-auto rounded-lg" />
              ) : (
                <iframe src={previewBill.gstBillFileUrl} title={previewBill.invoiceNumber} className="w-full h-[50vh] rounded-lg bg-white" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Security & Password Card */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1A2B79] flex items-center justify-center border border-blue-100">
              <Lock size={16} />
            </div>
            <div>
              <h4 className="font-black text-xs text-slate-900">Security & Credentials</h4>
              <p className="text-[11px] text-slate-400">Protect and manage your account password</p>
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            setShowPasswordModal(true);
            setErrorMsg('');
            setSuccessMsg('');
          }}
          className="w-full py-2.5 px-3 bg-gradient-to-r from-[#1A2B79] to-[#26BCEE] hover:opacity-95 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-md active:scale-[0.99]"
        >
          <Key size={14} />
          <span>Change Account Password</span>
        </button>
      </div>

      {/* 3rd-Party Keys Diagnostic Launcher */}
      {onOpenIntegrations && (
        <button
          onClick={onOpenIntegrations}
          className="w-full p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 flex items-center justify-between transition-colors shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Key size={15} className="text-[#1A2B79]" />
            <span>3rd-Party Integrations & API Keys</span>
          </div>
          <span className="text-[10px] text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded-full border border-cyan-200">
            Configure Keys
          </span>
        </button>
      )}

      {/* Emergency Contact & Helpline */}
      <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 text-xs space-y-2">
        <div className="flex items-center gap-1.5 font-bold text-slate-900">
          <Heart size={14} className="text-rose-500" />
          <span>24/7 Security Control Room</span>
        </div>
        <p className="text-[11px] text-slate-500 leading-tight">
          In case of field distress, geofence mismatch, or emergency, contact HQ immediately:
        </p>
        <div className="pt-1 flex items-center justify-between text-[11px]">
          <span className="font-mono font-bold text-slate-900">{COMPANY.phone}</span>
          <a
            href={`tel:${COMPANY.phone}`}
            className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 font-bold text-[#1A2B79] rounded-lg shadow-sm"
          >
            Call Desk
          </a>
        </div>
      </div>

      {/* Logout */}
      <button
        onClick={onLogout}
        className="w-full py-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
      >
        <LogOut size={14} />
        <span>Sign Out of Silver Star Mobile</span>
      </button>

      {/* CHANGE PASSWORD MODAL */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 relative animate-in slide-in-from-bottom-5 duration-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1A2B79] flex items-center justify-center border border-blue-100">
                  <Key size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900">Change Password</h3>
                  <p className="text-[11px] text-slate-400">Update credentials for {user.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetPasswordModal}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2 text-rose-700 text-xs animate-shake">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span className="font-medium">{errorMsg}</span>
              </div>
            )}

            {/* Success Message */}
            {successMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2 text-emerald-800 text-xs">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-600 mt-0.5" />
                <span className="font-bold">{successMsg}</span>
              </div>
            )}

            {/* Password Form */}
            <form onSubmit={handlePasswordChange} className="space-y-3 text-xs">
              {/* Current Password Field */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter existing password"
                    required
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-[#1A2B79] focus:border-transparent outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showCurrentPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {user.persona === 'client'
                    ? 'Default client password is your registered contact phone.'
                    : 'Default employee password is Silverstar@123.'}
                </p>
              </div>

              {/* New Password Field */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    minLength={6}
                    required
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-[#1A2B79] focus:border-transparent outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {newPassword.length > 0 && (
                  <div className="flex items-center gap-1 text-[10px] mt-1 font-semibold">
                    {newPassword.length >= 6 ? (
                      <span className="text-emerald-600 flex items-center gap-0.5">
                        <Check size={11} /> Meets length requirement
                      </span>
                    ) : (
                      <span className="text-amber-600">
                        {6 - newPassword.length} more character(s) required
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Confirm Password Field */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    minLength={6}
                    required
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-[#1A2B79] focus:border-transparent outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <div className="flex items-center gap-1 text-[10px] mt-1 font-semibold">
                    {newPassword === confirmPassword ? (
                      <span className="text-emerald-600 flex items-center gap-0.5">
                        <Check size={11} /> Passwords match
                      </span>
                    ) : (
                      <span className="text-rose-600">Passwords do not match</span>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetPasswordModal}
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    !currentPassword.trim() ||
                    newPassword.length < 6 ||
                    newPassword !== confirmPassword
                  }
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#1A2B79] to-[#26BCEE] hover:opacity-95 text-white font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5 transition-all shadow-md"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} />
                      <span>Save Password</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

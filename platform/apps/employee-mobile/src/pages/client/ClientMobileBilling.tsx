import { useState, useEffect } from 'react';
import { api, generateTaxInvoicePdf } from '@mock/mockData';
import {
  Receipt, Search, Download, Eye, CheckCircle2, Clock,
  FileText, RefreshCw, X, AlertCircle, Calendar
} from 'lucide-react';

interface ClientMobileBillingProps {
  currentUser?: any;
}

export default function ClientMobileBilling({ currentUser }: ClientMobileBillingProps) {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Paid'>('All');
  const [previewBill, setPreviewBill] = useState<any | null>(null);

  const loadBills = () => {
    const targetClientId = currentUser?.clientId || currentUser?.id;
    if (!targetClientId) {
      setInvoices([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    api.getInvoices({ clientId: targetClientId })
      .then((data) => {
        setInvoices(Array.isArray(data) ? data : []);
      })
      .catch(() => setInvoices([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBills();
  }, [currentUser]);

  const filtered = invoices.filter((inv) => {
    if (statusFilter !== 'All' && inv.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (inv.invoiceNumber || '').toLowerCase().includes(q) ||
      (inv.billingMonth || '').toLowerCase().includes(q) ||
      (inv.billType || '').toLowerCase().includes(q) ||
      (inv.notes || '').toLowerCase().includes(q)
    );
  });

  const totalBilled = invoices.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + (i.status === 'Paid' ? Number(i.totalAmount) || 0 : Number(i.paidAmount) || 0), 0);
  const totalPending = Math.max(0, totalBilled - totalPaid);

  const handleDownloadUploadedFile = (inv: any) => {
    const url = inv.gstBillFileUrl;
    if (!url || (!url.startsWith('data:') && !url.startsWith('http'))) {
      generateTaxInvoicePdf({
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        clientName: inv.clientName || currentUser?.name || 'Corporate Client',
        clientAddress: inv.clientAddress || '',
        subtotal: Number(inv.subtotal) || Number(inv.totalAmount) || 0,
        taxRate: (Number(inv.cgstRate) || 0) + (Number(inv.sgstRate) || 0) + (Number(inv.igstRate) || 0),
        serviceDescription: inv.notes || `Facility Management Services - ${inv.billingMonth || inv.invoiceDate}`,
      });
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = inv.fileName || `${inv.invoiceNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="p-3.5 sm:p-4 space-y-4 max-w-md mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-[#1A2B79]">Bills &amp; Tax Invoices</h2>
          <p className="text-xs text-slate-500">Previous bills, manual uploads &amp; payment confirmations</p>
        </div>
        <button
          type="button"
          onClick={loadBills}
          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
          title="Refresh Bills"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs">
          <p className="text-[10px] text-slate-400 font-semibold">Total Billed</p>
          <p className="text-xs font-black text-[#1A2B79] mt-0.5">₹{totalBilled.toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-emerald-50/70 rounded-2xl p-3 border border-emerald-200 shadow-xs">
          <p className="text-[10px] text-emerald-700 font-semibold">Paid</p>
          <p className="text-xs font-black text-emerald-700 mt-0.5">₹{totalPaid.toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-amber-50/70 rounded-2xl p-3 border border-amber-200 shadow-xs">
          <p className="text-[10px] text-amber-700 font-semibold">Due</p>
          <p className="text-xs font-black text-amber-700 mt-0.5">₹{totalPending.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Search & Status Pills */}
      <div className="space-y-2">
        <div className="relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice number, month, notes..."
            className="w-full bg-white border border-slate-200 rounded-2xl pl-9 pr-4 py-2 text-xs font-medium focus:ring-2 focus:ring-[#1A2B79]"
          />
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
        </div>

        <div className="flex gap-1.5">
          {(['All', 'Pending', 'Paid'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#1A2B79] text-white'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Invoice Cards */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-slate-100">
            Loading client invoices...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-slate-100 space-y-1">
            <Receipt size={26} className="mx-auto text-slate-300" />
            <p className="font-bold text-slate-600">No bills available yet</p>
            <p className="text-[11px]">Invoices &amp; uploaded bills issued to your account appear here automatically.</p>
          </div>
        ) : (
          filtered.map((inv) => {
            const isPaid = inv.status === 'Paid';
            const hasUploadedFile = inv.gstBillFileUrl && (inv.gstBillFileUrl.startsWith('data:') || inv.gstBillFileUrl.startsWith('http'));
            return (
              <div
                key={inv.id}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-black text-xs text-[#1A2B79]">{inv.invoiceNumber}</span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                        {inv.billType || 'GST Invoice'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                      <Calendar size={10} /> {inv.billingMonth || inv.invoiceDate} · Due {inv.dueDate}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isPaid
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {isPaid ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                    {inv.status}
                  </span>
                </div>

                <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Total Amount</span>
                    <span className="text-sm font-black text-[#1A2B79]">
                      ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="text-right">
                    {isPaid ? (
                      <>
                        <span className="text-[10px] text-emerald-600 font-bold block">Payment Confirmed</span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {inv.paymentDate || inv.invoiceDate} {inv.paymentMode ? `· ${inv.paymentMode}` : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] text-amber-600 font-bold block">Balance Due</span>
                        <span className="text-[11px] font-bold text-amber-700">
                          ₹{Number(inv.balanceAmount ?? inv.totalAmount ?? 0).toLocaleString('en-IN')}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {inv.notes && (
                  <p className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                    {inv.notes}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  {hasUploadedFile && (
                    <button
                      type="button"
                      onClick={() => setPreviewBill(inv)}
                      className="flex-1 py-1.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} /> View Uploaded Bill
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownloadUploadedFile(inv)}
                    className="flex-1 py-1.5 px-3 bg-[#1A2B79] hover:bg-[#14215e] text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download size={12} /> {hasUploadedFile ? 'Download File' : 'Invoice PDF'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Uploaded Bill Preview Modal */}
      {previewBill && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-[#1A2B79] text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-bold">{previewBill.invoiceNumber}</p>
                <p className="text-[10px] text-cyan-200">{previewBill.fileName || 'Uploaded Bill'}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewBill(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 bg-slate-100 max-h-[65vh] overflow-auto text-center">
              {String(previewBill.gstBillFileUrl || '').startsWith('data:image/') ? (
                <img
                  src={previewBill.gstBillFileUrl}
                  alt={previewBill.invoiceNumber}
                  className="max-w-full mx-auto rounded-lg shadow"
                />
              ) : String(previewBill.gstBillFileUrl || '').startsWith('data:application/pdf') ? (
                <iframe
                  src={previewBill.gstBillFileUrl}
                  title={previewBill.invoiceNumber}
                  className="w-full h-[50vh] rounded-lg bg-white"
                />
              ) : (
                <div className="py-8 text-xs text-slate-500 space-y-2">
                  <FileText size={32} className="mx-auto text-slate-400" />
                  <p>{previewBill.fileName || 'Attached Bill Document'}</p>
                </div>
              )}
            </div>
            <div className="p-3 border-t flex justify-end gap-2 bg-white">
              <button
                type="button"
                onClick={() => handleDownloadUploadedFile(previewBill)}
                className="px-4 py-2 bg-[#1A2B79] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download size={13} /> Download
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

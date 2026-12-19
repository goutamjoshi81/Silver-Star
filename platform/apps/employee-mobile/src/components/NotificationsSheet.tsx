import { Bell, Check, CheckCheck, Clock, Receipt, AlertTriangle, Info, X, ChevronRight } from 'lucide-react';

interface NotificationsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: any[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigateTab: (tab: string) => void;
}

export default function NotificationsSheet({
  isOpen,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigateTab,
}: NotificationsSheetProps) {
  if (!isOpen) return null;

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#1A2B79] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Bell size={17} className="text-[#26BCEE]" />
            <div>
              <h3 className="text-sm font-black">App Notifications ({unreadCount} unread)</h3>
              <p className="text-[10px] text-cyan-200">Task reminders, payment alerts &amp; updates</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck size={12} /> Read All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-white/80 hover:text-white rounded-xl cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50">
          {notifications.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-slate-100 space-y-2">
              <Bell size={28} className="mx-auto text-slate-300" />
              <p className="font-bold text-slate-600">No app notifications yet</p>
              <p className="text-[11px]">Task reminders and payment reminders will appear here automatically.</p>
            </div>
          ) : (
            notifications.map((n) => {
              const isPayment = n.category === 'payment_reminder' || n.category === 'billing';
              const isTask = n.category === 'task_reminder';
              const isWarn = n.type === 'warning' || n.type === 'error';

              return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.read) onMarkRead(n.id);
                    if (n.actionTab) {
                      onNavigateTab(n.actionTab);
                      onClose();
                    }
                  }}
                  className={`rounded-2xl p-3 border transition-all cursor-pointer space-y-1.5 ${
                    n.read
                      ? 'bg-white border-slate-100 opacity-75'
                      : 'bg-white border-blue-200 shadow-sm ring-1 ring-blue-50'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isPayment
                        ? 'bg-amber-50 text-amber-700'
                        : isTask
                        ? 'bg-indigo-50 text-indigo-700'
                        : isWarn
                        ? 'bg-rose-50 text-rose-600'
                        : 'bg-cyan-50 text-cyan-700'
                    }`}>
                      {isPayment ? <Receipt size={15} /> : isTask ? <Clock size={15} /> : isWarn ? <AlertTriangle size={15} /> : <Info size={15} />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-slate-900 truncate">{n.title}</h4>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-[#26BCEE] shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">{n.message}</p>
                      <div className="flex items-center justify-between gap-2 pt-1.5 text-[10px]">
                        <span className="text-slate-400 font-mono">
                          {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          {!n.read && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMarkRead(n.id);
                              }}
                              className="text-emerald-700 font-bold flex items-center gap-0.5 cursor-pointer"
                            >
                              <Check size={11} /> Mark Read
                            </button>
                          )}
                          {n.actionTab && (
                            <span className="text-[#1A2B79] font-bold flex items-center gap-0.5">
                              Open <ChevronRight size={11} />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

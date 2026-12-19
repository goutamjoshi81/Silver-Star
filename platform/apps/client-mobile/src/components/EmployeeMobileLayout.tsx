import { useState, type ReactNode } from 'react';
import {
  MapPin, Clock, QrCode, User, Wifi, Battery, Signal,
  Smartphone, Maximize2, Minimize2, Bell, Shield, Key,
  Briefcase, Building, AlertTriangle, FileText, Users, LogOut,
  RefreshCw, Receipt
} from 'lucide-react';
import { COMPANY } from '@mock/mockData';
import type { UserPersona } from '../pages/Login';

interface LayoutProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onLogout: () => void;
  currentUser?: any;
  onOpenIntegrations?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  liveNotificationBanner?: any | null;
  onDismissNotificationBanner?: () => void;
  onClickNotificationBanner?: (n: any) => void;
}

export default function EmployeeMobileLayout({
  children,
  activeTab,
  onTabChange,
  onLogout,
  currentUser,
  onOpenIntegrations,
  onRefresh,
  isRefreshing,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  liveNotificationBanner,
  onDismissNotificationBanner,
  onClickNotificationBanner,
}: LayoutProps) {
  const [deviceFrame, setDeviceFrame] = useState(true);
  const persona: UserPersona = currentUser?.persona || 'field';

  return (
    <div className="min-h-[100dvh] bg-slate-950 flex flex-col items-center justify-start md:justify-center p-0 md:p-6 select-none font-sans antialiased">
      {/* Desktop Device Shell Controls */}
      <div className="hidden md:flex items-center gap-3 mb-4 text-xs text-slate-400">
        <span className="flex items-center gap-1.5 font-bold text-white">
          <Smartphone size={14} className="text-[#26BCEE]" /> Silver Star Mobile App
        </span>
        <span>•</span>
        <span className="text-[#26BCEE] font-bold text-[11px] capitalize">
          {persona === 'field' && '🛡️ Field Staff Portal'}
          {persona === 'operations' && '⚡ Operations Console'}
          {persona === 'client' && '🏢 Corporate Client Portal'}
        </span>
        <span>•</span>
        <span className="text-slate-300 font-mono text-[11px]">
          {currentUser?.name} ({currentUser?.employeeCode || currentUser?.portalUsername || 'User'})
        </span>
        <span>•</span>
        <button
          onClick={() => setDeviceFrame(!deviceFrame)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors"
        >
          {deviceFrame ? <Maximize2 size={12} /> : <Minimize2 size={12} />}
          {deviceFrame ? 'Expand Full Screen' : 'Show Phone Shell'}
        </button>
      </div>

      {/* Modern iOS / Android Smartphone Chassis */}
      <div
        className={`w-full bg-[#f8fafc] flex flex-col overflow-hidden transition-all duration-300 relative shadow-2xl ${
          deviceFrame
            ? 'h-[100dvh] md:max-w-[400px] md:h-[840px] md:rounded-[44px] md:border-[10px] md:border-slate-800 ring-1 ring-white/10'
            : 'max-w-xl h-[100dvh] md:min-h-screen md:rounded-2xl'
        }`}
      >
        {/* Desktop Mockup Status Bar Only */}
        <div className="hidden md:flex h-9 bg-white text-[#202B75] border-b border-slate-100 items-center justify-between px-5 pt-1 text-[11px] font-medium flex-shrink-0 z-20">
          <span className="font-bold tracking-wide">09:41</span>
          {/* Dynamic Island / Camera Pill */}
          <div className="w-20 h-4 bg-slate-900 rounded-full mx-auto" />
          <div className="flex items-center gap-1.5 text-slate-700">
            <Signal size={12} />
            <Wifi size={12} />
            <Battery size={14} className="text-emerald-600" />
          </div>
        </div>

        {/* Sticky Top App Header */}
        <div className="bg-white px-3 pt-[max(env(safe-area-inset-top),8px)] pb-2 md:py-2.5 text-[#202B75] flex items-center justify-between gap-2 border-b border-slate-200 shadow-xs flex-shrink-0 z-40 sticky top-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <img
              src="/silverstar-logo-since2012.png"
              alt="Silver Star — Your True Business Partners · Since 2012"
              className="h-12 sm:h-14 w-auto max-w-[178px] object-contain shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/silverstar-icon-1024.png';
              }}
            />
            <div className="min-w-0 flex-1 hidden min-[390px]:block border-l border-slate-200 pl-2">
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-[#0284c7] border border-sky-200 uppercase inline-block leading-none">
                {persona === 'field' && 'Staff'}
                {persona === 'operations' && 'Ops'}
                {persona === 'client' && 'Client'}
              </span>
              <p className="text-[10px] text-slate-500 font-semibold truncate mt-0.5">
                {currentUser?.name || COMPANY.shortName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="relative p-1.5 bg-slate-100 hover:bg-slate-200 text-[#202B75] rounded-xl transition-colors border border-slate-200 cursor-pointer"
                title="App Notifications & Reminders"
                aria-label="App Notifications"
              >
                <Bell size={15} />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-rose-600 text-white text-[9px] font-black rounded-full flex items-center justify-center ring-2 ring-white tabular-nums">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-[#202B75] hover:bg-[#16205a] text-white rounded-xl transition-colors cursor-pointer text-[11px] font-bold shadow-xs"
                title="Refresh Screen Data"
              >
                <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-[#26BCEE]' : 'text-[#26BCEE]'} />
                <span>Refresh</span>
              </button>
            )}

            {/* Third-party keys diagnostic button */}
            {onOpenIntegrations && (
              <button
                type="button"
                onClick={onOpenIntegrations}
                className="p-1.5 bg-slate-100 hover:bg-slate-200 text-[#202B75] rounded-xl transition-colors border border-slate-200"
                title="View 3rd-party API integrations (Google Maps, Firebase, S3)"
              >
                <Key size={14} />
              </button>
            )}

            <button
              onClick={onLogout}
              className="p-1.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 rounded-xl transition-colors border border-slate-200"
              title="Sign Out"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>

        {/* Live App Notification Popover Banner */}
        {liveNotificationBanner && (
          <div className="mx-3 mt-2 bg-[#1A2B79] text-white rounded-2xl p-3 shadow-lg border border-cyan-400/40 flex items-start justify-between gap-2 z-30 animate-in fade-in">
            <button
              type="button"
              onClick={() => onClickNotificationBanner?.(liveNotificationBanner)}
              className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
            >
              <div className="w-7 h-7 rounded-xl bg-cyan-400/20 text-[#26BCEE] flex items-center justify-center shrink-0 mt-0.5">
                <Bell size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-black truncate">{liveNotificationBanner.title}</p>
                <p className="text-[10px] text-cyan-100 line-clamp-2 mt-0.5">{liveNotificationBanner.message}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={onDismissNotificationBanner}
              className="text-white/70 hover:text-white text-[10px] font-bold px-1.5 py-0.5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Scrollable Main Body */}
        <div className="flex-1 overflow-y-auto pb-24">{children}</div>

        {/* Floating Always-Visible Refresh Button */}
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh page"
            className="fixed md:absolute bottom-20 right-3.5 z-40 flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#1A2B79] hover:bg-[#14215e] text-white shadow-lg border border-white/20 text-[11px] font-bold cursor-pointer active:scale-95 transition-transform"
          >
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-[#26BCEE]' : 'text-[#26BCEE]'} />
            <span>Refresh</span>
          </button>
        )}

        {/* Dynamic Bottom Navigation Bar based on Active Persona */}
        <div className="absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-1 py-1.5 pb-[max(env(safe-area-inset-bottom),6px)] flex items-center justify-around z-30 shadow-lg">
          
          {/* 1. FIELD EMPLOYEE TABS */}
          {persona === 'field' && (
            <>
              <button
                type="button"
                onClick={() => onTabChange('home')}
                className={`flex flex-col items-center py-1 px-3 rounded-2xl transition-all ${
                  activeTab === 'home' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <MapPin size={18} className={activeTab === 'home' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[10px] mt-0.5">Duty & GPS</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('history')}
                className={`flex flex-col items-center py-1 px-3 rounded-2xl transition-all ${
                  activeTab === 'history' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Clock size={18} className={activeTab === 'history' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[10px] mt-0.5">Muster</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('idcard')}
                className={`flex flex-col items-center py-1 px-3 rounded-2xl transition-all ${
                  activeTab === 'idcard' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <QrCode size={18} className={activeTab === 'idcard' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[10px] mt-0.5">Smart ID</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('profile')}
                className={`flex flex-col items-center py-1 px-3 rounded-2xl transition-all ${
                  activeTab === 'profile' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <User size={18} className={activeTab === 'profile' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[10px] mt-0.5">Profile</span>
              </button>
            </>
          )}

          {/* 2. OPERATIONS EMPLOYEE TABS (NO PUNCH REQUIRED) */}
          {persona === 'operations' && (
            <div className="grid grid-cols-6 w-full">
              <button
                type="button"
                onClick={() => onTabChange('ops-dashboard')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'ops-dashboard' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Briefcase size={17} className={activeTab === 'ops-dashboard' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Console</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('ops-sites')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'ops-sites' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <MapPin size={17} className={activeTab === 'ops-sites' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Sites</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('ops-deployment')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'ops-deployment' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Users size={17} className={activeTab === 'ops-deployment' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Deploy</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('ops-attendance')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'ops-attendance' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Shield size={17} className={activeTab === 'ops-attendance' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Muster</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('ops-billing')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'ops-billing' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Receipt size={17} className={activeTab === 'ops-billing' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Billing</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('profile')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'profile' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <User size={17} className={activeTab === 'profile' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Profile</span>
              </button>
            </div>
          )}

          {/* 3. CORPORATE CLIENT TABS */}
          {persona === 'client' && (
            <div className="grid grid-cols-6 w-full">
              <button
                type="button"
                onClick={() => onTabChange('client-dashboard')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'client-dashboard' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Building size={17} className={activeTab === 'client-dashboard' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Overview</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('client-deployment')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'client-deployment' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Users size={17} className={activeTab === 'client-deployment' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Staff</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('client-attendance')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'client-attendance' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Clock size={17} className={activeTab === 'client-attendance' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Muster</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('client-billing')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'client-billing' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <Receipt size={17} className={activeTab === 'client-billing' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Billing</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('client-sites')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'client-sites' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <MapPin size={17} className={activeTab === 'client-sites' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Sites</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('profile')}
                className={`flex flex-col items-center py-1 px-1 rounded-2xl transition-all ${
                  activeTab === 'profile' ? 'text-[#1A2B79] font-black' : 'text-slate-400 font-semibold hover:text-slate-600'
                }`}
              >
                <User size={17} className={activeTab === 'profile' ? 'text-[#1A2B79]' : ''} />
                <span className="text-[9px] mt-0.5 truncate">Profile</span>
              </button>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}

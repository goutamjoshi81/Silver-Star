import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { api } from '@mock/mockData';
import Login, { type UserPersona } from './pages/Login';
import EmployeeMobileLayout from './components/EmployeeMobileLayout';
import IntegrationsDrawer from './components/IntegrationsDrawer';
import NotificationsSheet from './components/NotificationsSheet';
import ErrorBoundary from './components/ErrorBoundary';
import { requestAppNotificationPermission, triggerDeviceAppNotification } from './utils/appNotifications';

// Field Staff Pages (Immediate / Core)
import DutyHome from './pages/DutyHome';
import AttendanceHistory from './pages/AttendanceHistory';
import DigitalID from './pages/DigitalID';
import Profile from './pages/Profile';

// Operations Pages (Lazy-loaded on demand)
const OpsMobileHome = lazy(() => import('./pages/ops/OpsMobileHome'));
const OpsMobileSites = lazy(() => import('./pages/ops/OpsMobileSites'));
const OpsMobileDeployment = lazy(() => import('./pages/ops/OpsMobileDeployment'));
const OpsMobileAttendance = lazy(() => import('./pages/ops/OpsMobileAttendance'));
const OpsMobileIncidents = lazy(() => import('./pages/ops/OpsMobileIncidents'));
const OpsMobileDWR = lazy(() => import('./pages/ops/OpsMobileDWR'));
const OpsMobileBilling = lazy(() => import('./pages/ops/OpsMobileBilling'));

// Corporate Client Pages (Lazy-loaded on demand)
const ClientMobileHome = lazy(() => import('./pages/client/ClientMobileHome'));
const ClientMobileDeployment = lazy(() => import('./pages/client/ClientMobileDeployment'));
const ClientMobileAttendance = lazy(() => import('./pages/client/ClientMobileAttendance'));
const ClientMobileSites = lazy(() => import('./pages/client/ClientMobileSites'));
const ClientMobileBilling = lazy(() => import('./pages/client/ClientMobileBilling'));

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>('duties');
  const [showIntegrations, setShowIntegrations] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [liveBanner, setLiveBanner] = useState<any | null>(null);
  const seenNotificationIds = useRef<Set<string>>(new Set());

  const resolveRecipient = (user: any) => {
    const p: UserPersona = user?.persona || 'field';
    if (p === 'client') {
      return { recipientType: 'client', recipientId: user?.clientId || user?.id || '' };
    }
    if (p === 'operations') {
      return { recipientType: 'operations', recipientId: 'OPS' };
    }
    return {
      recipientType: 'employee',
      recipientId: user?.employeeId || user?.id || user?.employeeCode || '',
    };
  };

  const fetchUserNotifications = async (userObj: any) => {
    if (!userObj) return;
    const { recipientType, recipientId } = resolveRecipient(userObj);
    try {
      const data = await api.getNotifications({ recipientId, recipientType, limit: 40 });
      const list = Array.isArray(data) ? data : [];
      setNotifications(list);

      const newUnread = list.filter((n: any) => !n.read && !seenNotificationIds.current.has(n.id));
      list.forEach((n: any) => seenNotificationIds.current.add(n.id));
      if (newUnread.length > 0) {
        const latest = newUnread[0];
        setLiveBanner(latest);
        triggerDeviceAppNotification(latest.title, latest.message, latest.id);
      }
    } catch {
      // ignore network glitches gracefully
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !currentUser) return;
    requestAppNotificationPermission();
    fetchUserNotifications(currentUser);
    const timer = setInterval(() => fetchUserNotifications(currentUser), 25000);
    return () => clearInterval(timer);
  }, [isAuthenticated, currentUser, refreshKey]);

  const handleMarkRead = async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    if (liveBanner?.id === id) setLiveBanner(null);
    try {
      await api.markNotificationRead(id, true);
    } catch {}
  };

  const handleMarkAllRead = async () => {
    if (!currentUser) return;
    const { recipientType, recipientId } = resolveRecipient(currentUser);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setLiveBanner(null);
    try {
      await api.markAllNotificationsRead({ recipientType, recipientId });
    } catch {}
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshKey((k) => k + 1);
    if (currentUser) fetchUserNotifications(currentUser);
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleLogin = (user: any) => {
    // Resolve strict persona based on verified role & badge ID
    let strictPersona: UserPersona = 'field';
    if (user.role === 'Corporate Client' || user.persona === 'client') {
      strictPersona = 'client';
    } else if (
      user.persona === 'operations' &&
      !user.employeeCode &&
      !user.designationName?.toLowerCase().includes('field') &&
      !user.designationName?.toLowerCase().includes('officer') &&
      !user.designationName?.toLowerCase().includes('guard')
    ) {
      strictPersona = 'operations';
    } else {
      strictPersona = 'field';
    }

    const authorizedUser = {
      ...user,
      persona: strictPersona,
    };

    setCurrentUser(authorizedUser);
    setIsAuthenticated(true);

    // Set default tab based strictly on verified persona
    if (strictPersona === 'operations') {
      setActiveTab('ops-dashboard');
    } else if (strictPersona === 'client') {
      setActiveTab('client-dashboard');
    } else {
      setActiveTab('duties');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    setNotifications([]);
    setShowNotifications(false);
    setLiveBanner(null);
    seenNotificationIds.current = new Set();
    setActiveTab('duties');
  };

  const handleTabChange = (newTab: string) => {
    const currentPersona: UserPersona = currentUser?.persona || 'field';
    // Prevent cross-persona tab hijacking
    if (currentPersona === 'field' && newTab.startsWith('client-')) {
      setActiveTab('duties');
      return;
    }
    if (currentPersona === 'client' && (newTab === 'duties' || newTab.startsWith('ops-'))) {
      setActiveTab('client-dashboard');
      return;
    }
    if (currentPersona === 'operations' && newTab.startsWith('client-')) {
      setActiveTab('ops-dashboard');
      return;
    }
    setActiveTab(newTab);
  };

  if (!isAuthenticated) {
    return (
      <ErrorBoundary>
        <Login onLogin={handleLogin} onOpenIntegrations={() => setShowIntegrations(true)} />
        <IntegrationsDrawer isOpen={showIntegrations} onClose={() => setShowIntegrations(false)} />
      </ErrorBoundary>
    );
  }

  const persona: UserPersona = currentUser?.persona || 'field';

  return (
    <ErrorBoundary>
      <EmployeeMobileLayout
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onLogout={handleLogout}
        currentUser={currentUser}
        onOpenIntegrations={() => setShowIntegrations(true)}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        unreadNotificationsCount={notifications.filter((n) => !n.read).length}
        onOpenNotifications={() => setShowNotifications(true)}
        liveNotificationBanner={liveBanner}
        onDismissNotificationBanner={() => setLiveBanner(null)}
        onClickNotificationBanner={(n) => {
          handleMarkRead(n.id);
          if (n.actionTab) handleTabChange(n.actionTab);
          else setShowNotifications(true);
        }}
      >
        <Suspense
          fallback={
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400">
              <div className="w-8 h-8 border-2 border-[#26BCEE] border-t-transparent rounded-full animate-spin mb-3" />
              <p className="text-xs font-semibold text-slate-300">Loading module...</p>
            </div>
          }
        >
          <div key={`${activeTab}_${refreshKey}`}>
          {/* 1. FIELD STAFF PERSONA */}
          {persona === 'field' && (
            <>
              {(activeTab === 'duties' || activeTab === 'home' || activeTab === 'patrol') && (
                <DutyHome currentUser={currentUser} onNavigateTab={setActiveTab} />
              )}
              {activeTab === 'history' && <AttendanceHistory />}
              {activeTab === 'idcard' && <DigitalID currentUser={currentUser} />}
              {activeTab === 'profile' && (
                <Profile
                  onLogout={handleLogout}
                  currentUser={currentUser}
                  onOpenIntegrations={() => setShowIntegrations(true)}
                />
              )}
            </>
          )}

          {/* 2. OPERATIONS PERSONA (NO PUNCH IN/OUT REQUIRED) */}
          {persona === 'operations' && (
            <>
              {activeTab === 'ops-dashboard' && (
                <OpsMobileHome onNavigateTab={setActiveTab} currentUser={currentUser} />
              )}
              {activeTab === 'ops-sites' && <OpsMobileSites />}
              {activeTab === 'ops-deployment' && <OpsMobileDeployment />}
              {activeTab === 'ops-attendance' && <OpsMobileAttendance />}
              {activeTab === 'ops-incidents' && <OpsMobileIncidents />}
              {activeTab === 'ops-dwr' && <OpsMobileDWR />}
              {activeTab === 'ops-billing' && <OpsMobileBilling />}
              {activeTab === 'idcard' && <DigitalID currentUser={currentUser} />}
              {activeTab === 'profile' && (
                <Profile
                  onLogout={handleLogout}
                  currentUser={currentUser}
                  onOpenIntegrations={() => setShowIntegrations(true)}
                  onNavigateTab={handleTabChange}
                />
              )}
            </>
          )}

          {/* 3. CORPORATE CLIENT PERSONA */}
          {persona === 'client' && (
            <>
              {activeTab === 'client-dashboard' && (
                <ClientMobileHome currentUser={currentUser} onNavigateTab={setActiveTab} />
              )}
              {activeTab === 'client-deployment' && (
                <ClientMobileDeployment currentUser={currentUser} />
              )}
              {activeTab === 'client-attendance' && (
                <ClientMobileAttendance currentUser={currentUser} />
              )}
              {activeTab === 'client-billing' && (
                <ClientMobileBilling currentUser={currentUser} />
              )}
              {activeTab === 'client-sites' && (
                <ClientMobileSites currentUser={currentUser} />
              )}
              {activeTab === 'idcard' && <DigitalID currentUser={currentUser} />}
              {activeTab === 'profile' && (
                <Profile
                  onLogout={handleLogout}
                  currentUser={currentUser}
                  onOpenIntegrations={() => setShowIntegrations(true)}
                  onNavigateTab={handleTabChange}
                />
              )}
            </>
          )}
          </div>
        </Suspense>
      </EmployeeMobileLayout>

      {/* 3rd-Party Diagnostics & API Keys Modal */}
      <IntegrationsDrawer isOpen={showIntegrations} onClose={() => setShowIntegrations(false)} />

      {/* App Notifications & Reminders Center */}
      <NotificationsSheet
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        notifications={notifications}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onNavigateTab={handleTabChange}
      />
    </ErrorBoundary>
  );
}

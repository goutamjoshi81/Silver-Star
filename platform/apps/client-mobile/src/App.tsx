import { useState, useEffect, useRef } from 'react';
import { api } from '@mock/mockData';
import Login, { type UserPersona } from './pages/Login';
import EmployeeMobileLayout from './components/EmployeeMobileLayout';
import IntegrationsDrawer from './components/IntegrationsDrawer';
import NotificationsSheet from './components/NotificationsSheet';
import { requestAppNotificationPermission, triggerDeviceAppNotification } from './utils/appNotifications';

// Field Staff Pages
import DutyHome from './pages/DutyHome';
import AttendanceHistory from './pages/AttendanceHistory';
import DigitalID from './pages/DigitalID';
import Profile from './pages/Profile';

// Operations Pages (Full ops feature set, no punch required)
import OpsMobileHome from './pages/ops/OpsMobileHome';
import OpsMobileSites from './pages/ops/OpsMobileSites';
import OpsMobileDeployment from './pages/ops/OpsMobileDeployment';
import OpsMobileAttendance from './pages/ops/OpsMobileAttendance';
import OpsMobileIncidents from './pages/ops/OpsMobileIncidents';
import OpsMobileDWR from './pages/ops/OpsMobileDWR';
import OpsMobileBilling from './pages/ops/OpsMobileBilling';

// Corporate Client Pages
import ClientMobileHome from './pages/client/ClientMobileHome';
import ClientMobileDeployment from './pages/client/ClientMobileDeployment';
import ClientMobileAttendance from './pages/client/ClientMobileAttendance';
import ClientMobileSites from './pages/client/ClientMobileSites';
import ClientMobileBilling from './pages/client/ClientMobileBilling';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>('home');
  const [showIntegrations, setShowIntegrations] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [liveBanner, setLiveBanner] = useState<any | null>(null);
  const seenNotificationIds = useRef<Set<string>>(new Set());

  const resolveRecipient = (user: any) => {
    const p: UserPersona = user?.persona || 'client';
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
        triggerDeviceAppNotification(latest.title, latest.message);
      }
    } catch {}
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
    let strictPersona: UserPersona = 'client';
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

    const authorizedUser = { ...user, persona: strictPersona };
    setCurrentUser(authorizedUser);
    setIsAuthenticated(true);

    if (strictPersona === 'operations') {
      setActiveTab('ops-dashboard');
    } else if (strictPersona === 'client') {
      setActiveTab('client-dashboard');
    } else {
      setActiveTab('home');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    setNotifications([]);
    setShowNotifications(false);
    setLiveBanner(null);
    seenNotificationIds.current = new Set();
    setActiveTab('client-dashboard');
  };

  if (!isAuthenticated) {
    return (
      <>
        <Login onLogin={handleLogin} onOpenIntegrations={() => setShowIntegrations(true)} />
        <IntegrationsDrawer isOpen={showIntegrations} onClose={() => setShowIntegrations(false)} />
      </>
    );
  }

  const persona: UserPersona = currentUser?.persona || 'field';

  return (
    <>
      <EmployeeMobileLayout
        activeTab={activeTab}
        onTabChange={setActiveTab}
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
          if (n.actionTab) setActiveTab(n.actionTab);
          else setShowNotifications(true);
        }}
      >
        <div key={`${activeTab}_${refreshKey}`}>
        {/* 1. FIELD STAFF PERSONA */}
        {persona === 'field' && (
          <>
            {activeTab === 'home' && (
              <DutyHome currentUser={currentUser} onNavigateTab={setActiveTab} />
            )}
            {activeTab === 'history' && <AttendanceHistory />}
            {activeTab === 'idcard' && <DigitalID />}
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
            {activeTab === 'profile' && (
              <Profile
                onLogout={handleLogout}
                currentUser={currentUser}
                onOpenIntegrations={() => setShowIntegrations(true)}
                onNavigateTab={setActiveTab}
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
            {activeTab === 'profile' && (
              <Profile
                onLogout={handleLogout}
                currentUser={currentUser}
                onOpenIntegrations={() => setShowIntegrations(true)}
                onNavigateTab={setActiveTab}
              />
            )}
          </>
        )}
        </div>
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
        onNavigateTab={setActiveTab}
      />
    </>
  );
}

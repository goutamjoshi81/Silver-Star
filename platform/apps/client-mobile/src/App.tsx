import { useState } from 'react';
import Login, { type UserPersona } from './pages/Login';
import EmployeeMobileLayout from './components/EmployeeMobileLayout';
import IntegrationsDrawer from './components/IntegrationsDrawer';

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

  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshKey((k) => k + 1);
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
    </>
  );
}

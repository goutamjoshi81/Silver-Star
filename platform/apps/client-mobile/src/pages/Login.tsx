import { useState } from 'react';
import { COMPANY, api } from '@mock/mockData';
import PublicShowcaseLanding from '../components/PublicShowcaseLanding';
import { Shield, Eye, EyeOff, Building, Users, Briefcase, Key, Sparkles, Check, RefreshCw, ArrowLeft } from 'lucide-react';

export type UserPersona = 'field' | 'operations' | 'client';

interface LoginProps {
  onLogin: (user: any) => void;
  onOpenIntegrations?: () => void;
}

export default function Login({ onLogin, onOpenIntegrations }: LoginProps) {
  const urlPersona =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('login') as UserPersona | null)
      : null;
  const hasExplicitLogin =
    urlPersona === 'field' || urlPersona === 'operations' || urlPersona === 'client';

  const [showOverview, setShowOverview] = useState<boolean>(!hasExplicitLogin);
  const [persona, setPersona] = useState<UserPersona>(hasExplicitLogin ? urlPersona : 'client');
  const [identifier, setIdentifier] = useState(
    urlPersona === 'field'
      ? 'SS-10001'
      : urlPersona === 'operations'
      ? 'ops@silverstarindia.net'
      : 'infosys_client'
  );
  const [password, setPassword] = useState(
    urlPersona === 'field' || urlPersona === 'operations' ? 'Silverstar@123' : '+91 80 2852 0261'
  );
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Quick preset loader when switching tabs
  const handleTabChange = (newPersona: UserPersona) => {
    setPersona(newPersona);
    setError('');
    if (newPersona === 'field') {
      setIdentifier('SS-10001');
      setPassword('Silverstar@123');
    } else if (newPersona === 'operations') {
      setIdentifier('ops@silverstarindia.net');
      setPassword('Silverstar@123');
    } else if (newPersona === 'client') {
      setIdentifier('infosys_client');
      setPassword('+91 80 2852 0261');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.login({
        employeeCode: identifier.trim(),
        username: identifier.trim(),
        email: identifier.trim(),
        password: password.trim(),
        persona: persona,
      });

      if (res && res.success && res.user) {
        const user = { ...res.user };
        const isClientAccount =
          user.role === 'Corporate Client' ||
          user.portalUsername ||
          (!user.employeeCode && user.clientId);

        // Section-based enforcement:
        if (persona === 'client') {
          if (!isClientAccount && user.role !== 'Corporate Client') {
            setError('Access Denied: Only authorized Corporate Clients can sign in to the Client section. Field Staff and Officers must use the Field Staff mobile app.');
            return;
          }
          user.persona = 'client';
        } else if (persona === 'field') {
          if (isClientAccount || user.role === 'Corporate Client') {
            setError('Access Denied: Corporate Client accounts cannot sign in to the Field Duty section.');
            return;
          }
          user.persona = 'field';
        } else if (persona === 'operations') {
          if (isClientAccount || user.role === 'Corporate Client') {
            setError('Access Denied: Corporate Client accounts cannot sign in to the Operations Console.');
            return;
          }
          user.persona = 'operations';
        }

        onLogin(user);
      } else {
        setError('Login failed. Please check your credentials.');
      }
    } catch (err: any) {
      console.error('Mobile login error:', err);
      const isNetworkError =
        err.message?.toLowerCase().includes('fetch') ||
        err.message?.toLowerCase().includes('network') ||
        err.message?.toLowerCase().includes('connect') ||
        err.name === 'TypeError';

      setError(
        err.message ||
        (isNetworkError
          ? 'Unable to connect to backend server. Please verify your connection.'
          : (persona === 'client'
            ? 'Invalid client credentials. Password must be your registered contact phone number.'
            : 'Invalid credentials. Default employee password is "Silverstar@123".'))
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSignIn = (newPersona: UserPersona) => {
    handleTabChange(newPersona);
    setShowOverview(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (showOverview) {
    return (
      <PublicShowcaseLanding
        onSelectSignIn={handleOpenSignIn}
        defaultHighlight="client"
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-3 sm:p-4 font-sans select-none antialiased">
      {/* Subtle Brand Accent */}
      <div className="fixed inset-0 pointer-events-none opacity-30">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-80 h-80 bg-gradient-to-b from-[#26BCEE]/25 to-[#202B75]/10 blur-3xl rounded-full" />
      </div>

      <div className="relative w-full max-w-[400px] bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200/90 my-auto">

        {/* Top White Corporate Brand Header */}
        <div className="bg-white px-5 pt-11 pb-6 text-center text-[#202B75] relative border-b border-slate-200">
          <div className="absolute top-3 left-3.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowOverview(true)}
              className="text-[#202B75] hover:bg-slate-100 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 transition-colors text-[10px] flex items-center gap-1 font-bold cursor-pointer"
              title="Back to Silver Star Overview"
            >
              <ArrowLeft size={12} />
              <span>Overview</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="text-[#202B75] hover:bg-slate-100 p-1.5 rounded-lg bg-slate-50 border border-slate-200 transition-colors text-[10px] flex items-center gap-1 font-bold cursor-pointer"
              title="Refresh Application"
            >
              <RefreshCw size={12} />
            </button>
          </div>
          <div className="mx-auto mb-2.5 flex items-center justify-center w-full max-w-[310px]">
            <img
              src="./silverstar-logo-since2012.png"
              alt="Silver Star — Your True Business Partners · Since 2012"
              className="w-full h-auto max-h-28 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = './silverstar-logo-white-bg.png';
              }}
            />
          </div>
          <p className="text-[11px] font-bold tracking-wide text-[#0284c7]">
            Unified Mobile Workforce &amp; Client Platform
          </p>

          {/* 3rd-Party Diagnostics Trigger in header */}
          {onOpenIntegrations && (
            <button
              type="button"
              onClick={onOpenIntegrations}
              className="absolute top-3 right-3.5 text-slate-600 hover:text-[#202B75] p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors text-[10px] flex items-center gap-1 font-bold"
              title="View 3rd-party API & service keys"
            >
              <Key size={13} />
              <span className="hidden sm:inline">APIs</span>
            </button>
          )}
        </div>

        {/* 3-in-1 Persona Switcher */}
        <div className="bg-slate-100 p-1.5 mx-4 -mt-3 rounded-2xl shadow-md border border-slate-200/80 grid grid-cols-3 gap-1 relative z-10 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => handleTabChange('field')}
            style={
              persona === 'field'
                ? { color: '#FFFFFF', backgroundColor: '#1A2B79' }
                : { color: '#334155', backgroundColor: 'transparent' }
            }
            className="py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 shadow-sm"
          >
            <Shield size={13} style={{ color: persona === 'field' ? '#FFFFFF' : '#64748B' }} />
            <span className="truncate">Field Staff</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('operations')}
            style={
              persona === 'operations'
                ? { color: '#FFFFFF', backgroundColor: '#1A2B79' }
                : { color: '#334155', backgroundColor: 'transparent' }
            }
            className="py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 shadow-sm"
          >
            <Briefcase size={13} style={{ color: persona === 'operations' ? '#FFFFFF' : '#64748B' }} />
            <span className="truncate">Operations</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('client')}
            style={
              persona === 'client'
                ? { color: '#FFFFFF', backgroundColor: '#1A2B79' }
                : { color: '#334155', backgroundColor: 'transparent' }
            }
            className="py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 shadow-sm"
          >
            <Building size={13} style={{ color: persona === 'client' ? '#FFFFFF' : '#64748B' }} />
            <span className="truncate">Client</span>
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 pt-4">

          {/* Helper banner for current persona */}
          <div
            className="mb-4 rounded-xl p-2.5 text-[10px] space-y-0.5 border"
            style={{ backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' }}
          >
            <div className="font-bold flex items-center gap-1" style={{ color: '#0F172A' }}>
              <Sparkles size={11} className="text-[#26BCEE]" />
              {persona === 'field' && 'Field Employees (Guards, Housekeepers, Techs)'}
              {persona === 'operations' && 'Operations Team (Managers, Supervisors)'}
              {persona === 'client' && 'Corporate Clients (Facility & Estate Directors)'}
            </div>
            <p style={{ color: '#475569' }}>
              {persona === 'field' && 'GPS geofenced punch-in, duty shift & smart ID badge.'}
              {persona === 'operations' && 'Full mobile ops: Rosters, sites, DWRs & incident logs (No punch required).'}
              {persona === 'client' && 'Live workforce muster, deployed guard strength & attendance.'}
            </p>
            <p className="font-mono font-bold pt-1" style={{ color: '#1A2B79' }}>
              {persona === 'field' && 'Default Password: Silverstar@123'}
              {persona === 'operations' && 'Default Password: Silverstar@123'}
              {persona === 'client' && 'Default Password: Client Contact Phone Number'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: '#1E293B' }}>
                {persona === 'field' && 'Employee Badge ID / Phone'}
                {persona === 'operations' && 'Operations Email / Username'}
                {persona === 'client' && 'Client Portal Username / Phone / Email'}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={
                  persona === 'field'
                    ? 'e.g. SS-10001'
                    : persona === 'operations'
                      ? 'e.g. ops@silverstarindia.net'
                      : 'e.g. infosys_client'
                }
                style={{ color: '#0F172A', backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' }}
                className="w-full border rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1A2B79] focus:border-transparent transition-all"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold" style={{ color: '#1E293B' }}>Password</label>
                <span className="text-[10px]" style={{ color: '#64748B' }}>
                  {persona === 'client' ? 'Use contact number' : 'Silverstar@123'}
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ color: '#0F172A', backgroundColor: '#FFFFFF', borderColor: '#CBD5E1' }}
                  className="w-full border rounded-xl px-3 py-2.5 text-xs pr-10 focus:outline-none focus:ring-2 focus:ring-[#1A2B79] focus:border-transparent transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                className="text-[11px] rounded-xl p-2.5 leading-relaxed font-semibold border animate-in fade-in"
                style={{ backgroundColor: '#FFF1F2', borderColor: '#FECDD3', color: '#BE123C' }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{ color: '#FFFFFF', backgroundColor: '#1A2B79' }}
              className="w-full hover:opacity-95 active:scale-[0.99] rounded-xl py-3 text-xs font-bold shadow-lg shadow-[#1A2B79]/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span style={{ color: '#FFFFFF' }}>Verifying Credentials...</span>
                </>
              ) : (
                <span style={{ color: '#FFFFFF' }}>
                  {persona === 'field' && 'Sign In to Field Duty App'}
                  {persona === 'operations' && 'Sign In to Operations Console'}
                  {persona === 'client' && 'Sign In to Client Portal'}
                </span>
              )}
            </button>
          </form>

        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t text-center text-[10px] flex items-center justify-between"
          style={{ backgroundColor: '#F8FAFC', borderColor: '#E2E8F0', color: '#64748B' }}
        >
          <span>{COMPANY.shortName} Mobile Suite v2.0</span>
          <span>PSARA Verified</span>
        </div>

      </div>
    </div>
  );
}

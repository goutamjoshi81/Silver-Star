import { useEffect, useState } from 'react';
import {
  Shield,
  Building2,
  Briefcase,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  Sparkles,
  Send,
  RefreshCw,
  Award,
  Layers,
  Users,
} from 'lucide-react';
import { api, COMPANY } from '@mock/mockData';
import {
  SHOWCASE_ABOUT,
  SHOWCASE_CONTACT,
  SHOWCASE_FALLBACK_CLIENTS,
  SHOWCASE_PROJECTS,
  SHOWCASE_STATS,
} from '@mock/showcaseData';

export type SignInPersona = 'field' | 'operations' | 'client';

interface PublicShowcaseLandingProps {
  onSelectSignIn: (persona: SignInPersona) => void;
  defaultHighlight?: SignInPersona;
}

export default function PublicShowcaseLanding({
  onSelectSignIn,
  defaultHighlight = 'field',
}: PublicShowcaseLandingProps) {
  const [services, setServices] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Contact Inquiry Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [serviceName, setServiceName] = useState(SHOWCASE_CONTACT.serviceOptions[0]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    const loadShowcase = async () => {
      try {
        const [srvRes, cliRes] = await Promise.allSettled([
          api.getServices(),
          api.getWebsiteClientele(),
        ]);
        if (!active) return;
        if (srvRes.status === 'fulfilled' && Array.isArray(srvRes.value)) {
          setServices(srvRes.value.slice(0, 6));
        }
        if (cliRes.status === 'fulfilled' && Array.isArray(cliRes.value)) {
          setClients(cliRes.value);
        }
      } finally {
        if (active) setLoadingData(false);
      }
    };
    loadShowcase();
    return () => {
      active = false;
    };
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleRequestQuote = (serviceTitle: string) => {
    setServiceName(serviceTitle);
    setSubmitted(false);
    scrollToSection('ss-contact');
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || (!phone.trim() && !email.trim())) {
      setFormError('Please enter your name and phone number or email.');
      return;
    }

    setSubmitting(true);
    try {
      await api.submitContactInquiry({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        companyName: companyName.trim(),
        serviceName,
        city: 'Bengaluru',
        message: message.trim() || `Inquiry regarding ${serviceName}`,
      });
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setCompanyName('');
      setMessage('');
    } catch (err: any) {
      setFormError(err?.message || 'Unable to submit right now. Please call +91 08050000524.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayClients = clients.length > 0 ? clients : SHOWCASE_FALLBACK_CLIENTS;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
      {/* ============================================================ */}
      {/* STICKY WHITE HEADER WITH EASY-ACCESS FIELD & CLIENT SIGN IN   */}
      {/* ============================================================ */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 shrink-0 text-left focus:outline-none"
          >
            <img
              src="./silverstar-logo-since2012.png"
              alt="Silver Star — Since 2012"
              className="h-11 sm:h-14 w-auto object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = './silverstar-logo-white-bg.png';
              }}
            />
          </button>

          {/* Easy-Access Sign In Action Buttons Always Pinned Top Right */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelectSignIn('field')}
              className={`px-2.5 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer ${
                defaultHighlight === 'field'
                  ? 'bg-[#1A2B79] hover:bg-[#142160] text-white'
                  : 'bg-[#1A2B79] hover:bg-[#142160] text-white'
              }`}
            >
              <Shield size={13} className="text-[#26BCEE] shrink-0" />
              <span>Field Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSignIn('client')}
              className="px-2.5 sm:px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
            >
              <Building2 size={13} className="shrink-0" />
              <span>Client Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => window.location.reload()}
              title="Refresh"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer hidden sm:flex items-center justify-center"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {/* Sticky One-Page Section Jump Bar */}
        <div className="bg-slate-50/90 border-t border-slate-200/80">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {[
                { id: 'ss-about', label: 'About Silver Star' },
                { id: 'ss-projects', label: 'Projects & Services' },
                { id: 'ss-clients', label: 'Clients' },
                { id: 'ss-contact', label: 'Contact' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="px-3 py-1 rounded-full text-[11px] font-bold text-slate-700 hover:text-[#1A2B79] hover:bg-white border border-transparent hover:border-slate-200 whitespace-nowrap transition-all cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onSelectSignIn('operations')}
              className="px-2.5 py-1 rounded-full text-[11px] font-bold text-[#1A2B79] bg-blue-50 hover:bg-blue-100 border border-blue-200 whitespace-nowrap flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Briefcase size={11} />
              <span>Ops Login</span>
            </button>
          </div>
        </div>
      </header>

      {/* ============================================================ */}
      {/* HERO BANNER + INSTANT SIGN-IN LAUNCHER                        */}
      {/* ============================================================ */}
      <section className="bg-gradient-to-br from-[#0f173f] via-[#1A2B79] to-[#1e3a8a] text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-[#26BCEE]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#26BCEE] text-[11px] font-bold uppercase tracking-wider">
              <Sparkles size={12} />
              <span>{SHOWCASE_ABOUT.tagline}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              {SHOWCASE_ABOUT.headline}
            </h1>

            <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl">
              {SHOWCASE_ABOUT.description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-semibold text-white/85">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[#26BCEE]" /> PSARA Licensed
              </span>
              <span className="flex items-center gap-1.5">
                <Award size={14} className="text-[#26BCEE]" /> ISO 9001:2015
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-[#26BCEE]" /> PF &amp; ESI Compliant
              </span>
            </div>
          </div>

          {/* Dedicated Easy-Access Sign In Card Above the Fold */}
          <div className="lg:col-span-5">
            <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 shadow-2xl border border-white/20 space-y-3.5">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                  Quick Portal Access
                </p>
                <h2 className="text-lg font-black text-[#1A2B79]">
                  Sign In to Your Workspace
                </h2>
                <p className="text-[11px] text-slate-500">
                  Choose your role to open attendance, patrols, muster &amp; billing portals.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectSignIn('field')}
                className="w-full p-3.5 rounded-2xl bg-[#1A2B79] hover:bg-[#13205e] text-white flex items-center justify-between gap-3 shadow-lg shadow-[#1A2B79]/20 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Shield size={19} className="text-[#26BCEE]" />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-black">Field Staff &amp; Officer Sign In</div>
                    <div className="text-[10px] text-white/75">
                      GPS Check-In, Night Patrols &amp; Staff Attendance
                    </div>
                  </div>
                </div>
                <ArrowRight size={17} className="shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                type="button"
                onClick={() => onSelectSignIn('client')}
                className="w-full p-3.5 rounded-2xl bg-[#0284c7] hover:bg-[#0369a1] text-white flex items-center justify-between gap-3 shadow-lg shadow-sky-500/20 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Building2 size={19} className="text-white" />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-black">Corporate Client Sign In</div>
                    <div className="text-[10px] text-white/85">
                      Live Site Strength, Evidence Photos &amp; Invoices
                    </div>
                  </div>
                </div>
                <ArrowRight size={17} className="shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <div className="pt-1 flex items-center justify-between text-[11px] border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onSelectSignIn('operations')}
                  className="font-bold text-[#1A2B79] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Briefcase size={12} />
                  <span>Operations Manager Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('ss-contact')}
                  className="font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Need Help?
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* KPI STATS STRIP                                               */}
      {/* ============================================================ */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-5 relative z-20">
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-md border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          {SHOWCASE_STATS.map((stat) => (
            <div key={stat.label} className="space-y-0.5">
              <div className="text-lg sm:text-2xl font-black text-[#1A2B79]">{stat.value}</div>
              <div className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
                {stat.label}
              </div>
              <div className="text-[10px] text-slate-500">{stat.sub}</div>
            </div>
          ))}
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
        {/* ============================================================ */}
        {/* 1. ABOUT SILVER STAR                                         */}
        {/* ============================================================ */}
        <section id="ss-about" className="scroll-mt-32 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                <Award size={13} /> About Silver Star
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                {SHOWCASE_ABOUT.title}
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-500">
              Registered &amp; Operating Pan-India Since 2012
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {SHOWCASE_ABOUT.description}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {SHOWCASE_ABOUT.pillars.map((pillar) => (
                  <div
                    key={pillar}
                    className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/70"
                  >
                    <CheckCircle2 size={16} className="text-[#0284c7] shrink-0 mt-0.5" />
                    <span className="text-xs font-bold text-slate-800 leading-snug">{pillar}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm flex flex-col justify-between">
              <div className="relative h-48 sm:h-52 bg-slate-100">
                <img
                  src="https://silverstarindia.net/wp-content/uploads/2024/09/2.jpg"
                  alt="Silver Star Facility Operations"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = './silverstar-logo-white-bg.png';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A2B79]/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#26BCEE]">
                    Regional Footprint
                  </p>
                  <p className="text-sm font-black">Bengaluru HQ · NCR · Hyderabad · Chennai</p>
                </div>
              </div>
              <div className="p-4 flex items-center justify-between gap-3 bg-slate-50 border-t border-slate-200/80">
                <span className="text-xs font-bold text-slate-700">
                  Trusted by 3,507+ Enterprise Clients
                </span>
                <button
                  type="button"
                  onClick={() => scrollToSection('ss-contact')}
                  className="text-xs font-black text-[#1A2B79] hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <span>Request Proposal</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 2. PROJECTS & SERVICES                                       */}
        {/* ============================================================ */}
        <section id="ss-projects" className="scroll-mt-32 space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
              <Layers size={13} /> Projects &amp; Services
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
              Facility Projects &amp; Security Deployments
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Specialized manpower, night patrolling, and electro-mechanical projects engineered for commercial, industrial, and healthcare campuses.
            </p>
          </div>

          {/* Core Projects Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SHOWCASE_PROJECTS.map((proj) => (
              <div
                key={proj.id}
                className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1A2B79] text-[10px] font-extrabold uppercase tracking-wider">
                      {proj.sector}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">{proj.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{proj.summary}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {proj.deliverables.map((del) => (
                      <span
                        key={del}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold"
                      >
                        {del}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleRequestQuote(proj.title)}
                    className="text-xs font-extrabold text-[#1A2B79] hover:text-[#0284c7] flex items-center gap-1 cursor-pointer"
                  >
                    <span>Inquire for Similar Project</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Live DB Services Strip (when loaded from backend) */}
          {!loadingData && services.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">
                Active Service Lines ({services.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {services.map((srv) => (
                  <div
                    key={srv.id}
                    className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col justify-between gap-2 shadow-xs"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#0284c7]">
                        {srv.category || 'Facility Solution'}
                      </span>
                      <h4 className="text-sm font-black text-slate-900 mt-0.5">{srv.title}</h4>
                      {srv.shortDescription && (
                        <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                          {srv.shortDescription}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRequestQuote(srv.title)}
                      className="text-[11px] font-bold text-[#1A2B79] hover:underline self-start cursor-pointer"
                    >
                      Get Quote →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ============================================================ */}
        {/* 3. CLIENTS                                                   */}
        {/* ============================================================ */}
        <section id="ss-clients" className="scroll-mt-32 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                <Users size={13} /> Our Clients
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                Organizations &amp; Industries We Serve
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectSignIn('client')}
              className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Building2 size={14} />
              <span>Existing Client? Sign In</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {displayClients.map((c: any) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col items-center justify-center text-center min-h-[108px] gap-2"
              >
                {c.logoUrl ? (
                  <img
                    src={c.logoUrl}
                    alt={c.name}
                    className="max-h-11 w-auto object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = './silverstar-icon-1024.png';
                    }}
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1A2B79] flex items-center justify-center font-black text-xs">
                    <Building2 size={18} />
                  </div>
                )}
                <div className="w-full">
                  <p className="text-[11px] font-extrabold text-slate-800 truncate">{c.name}</p>
                  {c.category && (
                    <p className="text-[10px] text-slate-500 font-semibold">{c.category}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================ */}
        {/* 4. CONTACT SILVER STAR                                       */}
        {/* ============================================================ */}
        <section id="ss-contact" className="scroll-mt-32 space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
              <Phone size={13} /> Contact Silver Star
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
              Get in Touch With Our Command Desk
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* HQ Info Card */}
            <div className="lg:col-span-5 bg-[#1A2B79] text-white rounded-3xl p-6 space-y-5 shadow-lg">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#26BCEE]">
                  {SHOWCASE_CONTACT.hqName}
                </p>
                <h3 className="text-lg font-black mt-0.5">{COMPANY.name || 'Silver Star Facility Management Pvt. Ltd.'}</h3>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin size={16} className="text-[#26BCEE] shrink-0 mt-0.5" />
                  <p className="text-white/85 leading-relaxed">{SHOWCASE_CONTACT.address}</p>
                </div>

                <div className="flex items-center gap-2.5">
                  <Phone size={16} className="text-[#26BCEE] shrink-0" />
                  <div className="flex flex-wrap gap-2 font-bold">
                    <a href="tel:08050000524" className="hover:text-[#26BCEE] underline">
                      +91 08050000524
                    </a>
                    <span>·</span>
                    <a href="tel:9945449802" className="hover:text-[#26BCEE] underline">
                      +91 9945449802
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Mail size={16} className="text-[#26BCEE] shrink-0" />
                  <a
                    href={`mailto:${SHOWCASE_CONTACT.email}`}
                    className="font-bold hover:text-[#26BCEE] underline"
                  >
                    {SHOWCASE_CONTACT.email}
                  </a>
                </div>
              </div>

              <div className="pt-3 border-t border-white/15">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/70 mb-2">
                  Regional Operations Desks
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SHOWCASE_CONTACT.regionalOffices.map((city) => (
                    <span
                      key={city}
                      className="px-2.5 py-1 rounded-lg bg-white/10 text-[10px] font-bold"
                    >
                      {city}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Inquiry Form */}
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
              {submitted ? (
                <div className="py-10 text-center space-y-3">
                  <CheckCircle2 size={36} className="text-emerald-600 mx-auto" />
                  <h3 className="text-lg font-black text-slate-900">Inquiry Received!</h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Thank you for contacting Silver Star. Our operations coordinator will reach out shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="px-4 py-2 rounded-xl bg-[#1A2B79] text-white text-xs font-bold cursor-pointer"
                  >
                    Send Another Inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-3.5">
                  <h3 className="text-base font-black text-slate-900">
                    Request Facility Assessment / Callback
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Your Full Name *"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A2B79]"
                      required
                    />
                    <input
                      type="tel"
                      placeholder="Phone / Mobile Number *"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A2B79]"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="email"
                      placeholder="Work Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A2B79]"
                    />
                    <input
                      type="text"
                      placeholder="Company / Organization"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A2B79]"
                    />
                  </div>

                  <select
                    value={serviceName}
                    onChange={(e) => setServiceName(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#1A2B79]"
                  >
                    {SHOWCASE_CONTACT.serviceOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>

                  <textarea
                    rows={3}
                    placeholder="Site location, manpower requirement, or inquiry message..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A2B79]"
                  />

                  {formError && (
                    <p className="text-xs font-bold text-rose-600">{formError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#1A2B79] hover:bg-[#142160] text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Send size={14} />
                    <span>{submitting ? 'Submitting...' : 'Submit Inquiry'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* BOTTOM EASY SIGN-IN BAR                                      */}
        {/* ============================================================ */}
        <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-center md:text-left">
            <h3 className="text-lg font-black text-[#1A2B79]">
              Ready to Sign In to Silver Star Portal?
            </h3>
            <p className="text-xs text-slate-600">
              Select Field Staff / Officer or Corporate Client portal below.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 w-full md:w-auto">
            <button
              type="button"
              onClick={() => onSelectSignIn('field')}
              className="flex-1 sm:flex-initial px-5 py-3 rounded-xl bg-[#1A2B79] hover:bg-[#142160] text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Shield size={15} className="text-[#26BCEE]" />
              <span>Field Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectSignIn('client')}
              className="flex-1 sm:flex-initial px-5 py-3 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Building2 size={15} />
              <span>Client Sign In</span>
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 px-4 text-center text-[11px] text-slate-500">
        © 2026 Silver Star Facility Management Pvt. Ltd. · Since 2012 · PSARA Verified
      </footer>
    </div>
  );
}

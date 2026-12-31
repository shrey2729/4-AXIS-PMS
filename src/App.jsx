import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  ClipboardCheck,
  Crown,
  CalendarDays,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Target,
  TrendingUp,
  Users,
  Video,
  X,
} from 'lucide-react';
import { apiRequest, setToken } from './api.js';
import { LanguageProvider, LanguageSelector, useI18n } from './i18n.jsx';
import LoginView from './components/LoginView.jsx';
import GoogleMeetModal from './components/GoogleMeetModal.jsx';
import SuperAdminConsolePage from './pages/SuperAdminConsolePage.jsx';
import OwnerConsolePage from './pages/OwnerConsolePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import AppraisalsListPage from './pages/AppraisalsListPage.jsx';
import AppraisalDetailPage from './pages/AppraisalDetailPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import EmployeesPage from './pages/EmployeesPage.jsx';
import AdminConfigPage from './pages/AdminConfigPage.jsx';
import SalesPortalPage from './pages/SalesPortalPage.jsx';
import HrmActivitiesPage from './pages/HrmActivitiesPage.jsx';

const ROLE_LABELS = {
  OWNER: 'Platform Owner',
  SUPER_ADMIN: 'Platform Super Admin',
  FOUNDER: 'Company Founder',
  HR_ADMIN: 'HR Administrator',
  HRM: 'HRM Partner',
  SALES_COORDINATOR: 'Sales',
  DEPT_HEAD: 'Department Head',
  MANAGER: 'Reporting Manager',
  EMPLOYEE: 'Employee',
};

const THEME_PRESETS = [
  { name: 'Indigo Enterprise', primary: '#4f46e5', secondary: '#0f172a', accent: '#10b981' },
  { name: 'Ocean FinTech', primary: '#0284c7', secondary: '#0c4a6e', accent: '#14b8a6' },
  { name: 'Emerald Modern', primary: '#059669', secondary: '#064e3b', accent: '#f59e0b' },
  { name: 'Crimson Executive', primary: '#dc2626', secondary: '#1e1b4b', accent: '#f59e0b' },
  { name: 'Violet SaaS', primary: '#7c3aed', secondary: '#1e1b4b', accent: '#10b981' },
];

function AppInner() {
  const { t } = useI18n();
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [blockedMessage, setBlockedMessage] = useState('');
  const [page, setPage] = useState('dashboard');
  const [superAdminTab, setSuperAdminTab] = useState('console');
  const [selectedAppraisalId, setSelectedAppraisalId] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showQuickMeet, setShowQuickMeet] = useState(false);
  const [directoryEmployees, setDirectoryEmployees] = useState([]);

  // Sync white-label company theme CSS custom properties
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', user?.company_primary_color || '#4f46e5');
    root.style.setProperty('--brand-secondary', user?.company_secondary_color || '#0f172a');
    root.style.setProperty('--brand-accent', user?.company_accent_color || '#10b981');
  }, [user]);

  useEffect(() => {
    // Restore the session from the persisted token so that reloading the page
    // (or opening it in a new tab) does not log the user out.
    const existing = localStorage.getItem('iaratech_pms_token');
    if (!existing) {
      setBooting(false);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => {
        const restored = res.user;
        if (!restored) throw new Error('Session not found');
        setUser(restored);
        setBooting(false);
      })
      .catch((err) => {
        localStorage.removeItem('iaratech_pms_token');
        if (err.code === 'TENANT_ACCESS_BLOCKED') setBlockedMessage(err.message);
        setUser(null);
        setBooting(false);
      });
  }, []);

  function parseHash(u) {
    if (!u) return { nextPage: 'dashboard', appraisalId: null, adminTab: 'console' };
    const hash = (window.location.hash || '').replace(/^#\/?/, '').split('/');
    const raw = hash[0] || '';

    if ((u.role === 'SUPER_ADMIN' || u.role === 'OWNER') && !u.company_id) {
      const adminTab = raw === 'platform' && hash[1] ? hash[1] : 'console';
      return { nextPage: 'platform', appraisalId: null, adminTab };
    }

    const validPages = [
      'dashboard', 'sales-portal', 'sales-dashboard', 'sales-employees',
      'sales-targets', 'sales-report', 'hrm-activities', 'appraisals',
      'reports', 'employees', 'admin',
    ];

    let nextPage = roleDefaultPage(u);
    let appraisalId = null;

    if (raw === 'appraisal' && hash[1]) {
      nextPage = 'appraisal-detail';
      appraisalId = hash[1];
    } else if (validPages.includes(raw)) {
      nextPage = raw;
    }

    if ((nextPage === 'sales-portal' || nextPage === 'sales-dashboard') && !u.company_sales_dashboard_enabled) {
      nextPage = 'dashboard';
    }

    return { nextPage, appraisalId: appraisalId ? String(appraisalId) : null, adminTab: 'console' };
  }

  useEffect(() => {
    if (!user) return;

    function syncFromHash() {
      const { nextPage, appraisalId, adminTab } = parseHash(user);
      setPage(nextPage);
      setSelectedAppraisalId(appraisalId);
      setSuperAdminTab(adminTab);
    }

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const nextHash = buildHash(user, page, selectedAppraisalId, superAdminTab);
    const base = window.location.pathname + window.location.search;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', base + (nextHash || ''));
    }
  }, [user, page, selectedAppraisalId, superAdminTab]);

  function buildHash(u, page, appraisalId, adminTab) {
    if (!u) return '';
    if ((u.role === 'SUPER_ADMIN' || u.role === 'OWNER') && !u.company_id) {
      return adminTab && adminTab !== 'console' ? `#/platform/${adminTab}` : '#/platform';
    }
    if (page === 'appraisal-detail' && appraisalId) return `#/appraisal/${appraisalId}`;
    if (page) return `#/${page}`;
    return '';
  }

  function roleDefaultPage(u) {
    if (!u) return 'dashboard';
    if (u.role === 'SUPER_ADMIN' && !u.company_id) return 'platform';
    if (u.role === 'OWNER' && !u.company_id) return 'platform';
    if (u.role === 'SALES_COORDINATOR') return 'sales-dashboard';
    if (u.role === 'DEPT_HEAD' || u.role === 'MANAGER') return 'appraisals';
    return 'dashboard';
  }

  async function handleLogin(token, loggedUser) {
    setToken(token);
    setBlockedMessage('');
    setUser(loggedUser);
    setSelectedAppraisalId(null);
    if (['SUPER_ADMIN', 'OWNER'].includes(loggedUser.role) && !loggedUser.company_id) {
      setPage('platform');
      setSuperAdminTab('console');
    } else if (loggedUser.role === 'SALES_COORDINATOR') {
      setPage('sales-dashboard');
    } else if (['DEPT_HEAD', 'MANAGER'].includes(loggedUser.role)) {
      setPage('appraisals');
    } else {
      setPage('dashboard');
    }
  }

  function handleLogout() {
    localStorage.removeItem('iaratech_pms_token');
    setToken(null);
    setUser(null);
    setSelectedAppraisalId(null);
    setPage('dashboard');
  }

  async function enterCompanyErp(companyId) {
    const isOwner = user?.role === 'OWNER';
    const res = await apiRequest(
      isOwner ? `/owner/companies/${companyId}/impersonate` : `/platform/companies/${companyId}/impersonate`,
      { method: 'POST' }
    );
    localStorage.setItem('iaratech_pms_token', res.token);
    setToken(res.token);
    setUser(res.user);
    setSelectedAppraisalId(null);
    setPage('dashboard');
  }

  async function exitCompanyErp() {
    const isOwner = user?.role === 'OWNER';
    const res = await apiRequest(isOwner ? '/owner/exit-company' : '/platform/exit-company', { method: 'POST' });
    localStorage.removeItem('iaratech_pms_token');
    localStorage.setItem('iaratech_pms_token', res.token);
    setToken(res.token);
    setUser(res.user);
    setSelectedAppraisalId(null);
    setPage('platform');
  }

  function handleBrandingUpdated(branding) {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            company_name: branding.name || prev.company_name,
            company_logo_url: branding.logo_url ?? prev.company_logo_url,
            company_primary_color: branding.primary_color || prev.company_primary_color,
            company_secondary_color: branding.secondary_color || prev.company_secondary_color,
            company_accent_color: branding.accent_color || prev.company_accent_color,
          }
        : prev
    );
  }

  function loadNotifications() {
    if (!user || !user.company_id || user.role === 'SALES_COORDINATOR') return;
    apiRequest('/notifications')
      .then((res) => {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch((err) => {
        if (err.code === 'TENANT_ACCESS_BLOCKED') {
          localStorage.removeItem('iaratech_pms_token');
          setUser(null);
          setBlockedMessage(err.message);
        }
      });
  }

  useEffect(() => {
    loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, page, selectedAppraisalId]);

  useEffect(() => {
    if (!user || !user.company_id || user.role === 'SALES_COORDINATOR') return;
    apiRequest('/employees?status=Active')
      .then((res) => setDirectoryEmployees(res.employees || []))
      .catch(() => {});
  }, [user?.company_id, user?.role]);

  function openAppraisal(id) {
    setSelectedAppraisalId(id);
    setPage('appraisal-detail');
  }

  async function markAllRead() {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    loadNotifications();
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading 4 AXIS PMS SaaS...
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={handleLogin} blockedMessage={blockedMessage} />;
  }

  const userDisplayName = user.name || user.email || '—';
  const userInitials = userDisplayName
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if ((user.role === 'SUPER_ADMIN' || user.role === 'OWNER') && !user.company_id) {
    return (
      <div className="min-h-screen app-canvas text-slate-900">
        <header className="relative flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-r from-slate-950 via-slate-900 to-purple-950 px-3 py-2 text-white shadow-md sm:h-16 sm:flex-nowrap sm:gap-4 sm:px-6 sm:py-0">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center">
                <Crown className="h-4 w-4 text-purple-300" />
              </div>
              <span className="truncate text-sm font-bold tracking-tight">{user.role === 'OWNER' ? '4 AXIS PMS — Owner Control Center' : `4 AXIS PMS — ${t('superAdminTitle')}`}</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 bg-white/10 p-1 rounded-xl border border-white/15">
              <button
                type="button"
                onClick={() => setSuperAdminTab('console')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  superAdminTab === 'console' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Platform Console
              </button>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3 text-xs">
            <div className="hidden items-center gap-1.5 text-slate-900 sm:flex">
              <LanguageSelector />
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white/10 px-2.5 py-1.5 text-slate-100 font-semibold border border-white/15">
              <div
                className="h-7 w-7 shrink-0 rounded-lg flex items-center justify-center text-[11px] font-extrabold text-white ring-1 ring-white/25"
                style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #0ea5e9 100%)' }}
              >
                {userInitials}
              </div>
              <div className="min-w-0 hidden sm:block">
                <p className="text-[11px] leading-tight truncate max-w-[160px]">{userDisplayName}</p>
                <p className="text-[10px] leading-tight text-purple-300">{user.role === 'OWNER' ? 'Platform Owner' : 'Super Admin'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-slate-200 hover:bg-white/15 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> {t('logout')}
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-3 animate-fade-up sm:p-6">
          {user.role === 'OWNER' ? (
            <OwnerConsolePage onEnterCompanyErp={enterCompanyErp} />
          ) : (
            <SuperAdminConsolePage onEnterCompanyErp={enterCompanyErp} />
          )}
        </main>
      </div>
    );
  }

  const isGlossyJewels = user.company_code === 'GJ';
  const isSalesCoordinator = user.role === 'SALES_COORDINATOR' && Boolean(user.company_sales_dashboard_enabled);
  const isOwner = user.role === 'OWNER' && !user.company_id;
  const isHRorFounder = ['SUPER_ADMIN', 'FOUNDER', 'HR_ADMIN', 'HRM'].includes(user.role) && !isOwner;
  const isHodUser = ['DEPT_HEAD', 'MANAGER'].includes(user.role);
  const pColor = user.company_primary_color || '#4f46e5';
  const sColor = user.company_secondary_color || '#0f172a';

  const navItems = isSalesCoordinator
    ? [
        { id: 'sales-dashboard', label: t('salesDashboardTab', 'Sales Dashboard'), icon: TrendingUp, accent: 'text-emerald-300 bg-emerald-500/20' },
        { id: 'sales-employees', label: t('salesRegisteredEmpTab', 'Registered Employees'), icon: Users, accent: 'text-cyan-300 bg-cyan-500/20' },
        { id: 'sales-targets', label: t('salesTargetTab', 'Target'), icon: Target, accent: 'text-amber-300 bg-amber-500/20' },
        { id: 'sales-report', label: t('salesReportTab', 'Report'), icon: BarChart3, accent: 'text-sky-300 bg-sky-500/20' },
      ]
    : isHodUser
    ? [
        { id: 'dashboard', label: t('nav_dashboard'), icon: LayoutDashboard, accent: 'text-sky-300 bg-sky-500/20' },
        { id: 'hrm-activities', label: 'HRM Activities', icon: CalendarDays, accent: 'text-rose-300 bg-rose-300/20' },
        { id: 'appraisals', label: t('nav_appraisals'), icon: ClipboardCheck, accent: 'text-violet-300 bg-violet-500/20' },
        { id: 'reports', label: t('nav_reports'), icon: BarChart3, accent: 'text-teal-300 bg-teal-500/20' },
        { id: 'employees', label: t('nav_employees'), icon: Users, accent: 'text-cyan-300 bg-cyan-500/20' },
      ]
    : isHRorFounder
    ? [
        { id: 'dashboard', label: t('nav_dashboard'), icon: LayoutDashboard, accent: 'text-sky-300 bg-sky-500/20' },
        ...(user.company_sales_dashboard_enabled ? [{ id: 'sales-portal', label: t('salesDashboardTab', 'Sales Dashboard'), icon: TrendingUp, accent: 'text-emerald-300 bg-emerald-500/20' }] : []),
        { id: 'hrm-activities', label: 'HRM Activities', icon: CalendarDays, accent: 'text-rose-300 bg-rose-300/20' },
        { id: 'appraisals', label: t('nav_appraisals'), icon: ClipboardCheck, accent: 'text-violet-300 bg-violet-500/20' },
        { id: 'reports', label: t('nav_reports'), icon: BarChart3, accent: 'text-teal-300 bg-teal-500/20' },
        { id: 'employees', label: t('nav_employees'), icon: Users, accent: 'text-cyan-300 bg-cyan-500/20' },
        { id: 'admin', label: t('nav_admin'), icon: Settings, accent: 'text-amber-300 bg-amber-500/20' },
      ]
    : [];

  // Owner-specific nav items
  const ownerNavItems = [
    { id: 'platform', label: 'Platform Console', icon: Crown, accent: 'text-purple-300 bg-purple-500/20' },
  ];

  const currentNavItems = isOwner ? ownerNavItems : navItems;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100/80 text-slate-900">
      {user.isPlatformAdmin && user.company_id && (
        <div className="bg-purple-700 text-white px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-purple-200" />
            <span>
              {user.role === 'OWNER' ? 'Platform Owner Mode' : 'Platform Super Admin Mode'} — Accessing <strong>{user.company_name}</strong> ({user.company_code}) ERP
              {user.service_status !== 'Active' && ` [Status: ${user.service_status}]`}
            </span>
          </div>
          <button
            type="button"
            onClick={exitCompanyErp}
            className="inline-flex items-center gap-1 rounded-lg bg-white text-purple-900 px-3 py-1 font-bold hover:bg-purple-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {user.role === 'OWNER' ? 'Exit to Owner Center' : 'Exit to Super Admin Console'}
          </button>
        </div>
      )}

      <div className="flex-1 flex min-w-0">
        {/* Branded Sidebar */}
        <aside
          className="w-64 shrink-0 text-slate-200 flex-col justify-between hidden md:flex shadow-2xl relative overflow-hidden"
          style={{
            background: `radial-gradient(circle at 0% 0%, rgba(99, 102, 241, 0.24) 0%, transparent 45%), radial-gradient(circle at 100% 95%, rgba(16, 185, 129, 0.16) 0%, transparent 45%), linear-gradient(180deg, ${sColor} 0%, color-mix(in srgb, ${sColor} 78%, #020617) 100%)`,
          }}
        >
          <div>
            <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
              {user.company_logo_url ? (
                <img
                  src={user.company_logo_url}
                  alt={user.company_name}
                  className="h-10 w-10 rounded-xl object-contain bg-white p-1 shadow-sm shrink-0 ring-2 ring-white/20"
                />
              ) : (
                <div
                  className="h-10 w-10 rounded-xl text-white flex items-center justify-center shadow-lg shrink-0 ring-2 ring-white/25"
                  style={{ background: `linear-gradient(135deg, ${pColor} 0%, #0ea5e9 100%)` }}
                >
                  <Award className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-tight text-white leading-tight truncate">{user.company_name}</div>
                <div className="text-[11px] text-sky-200/80 truncate">{t('appTagline')}</div>
              </div>
            </div>
            <nav className="p-3.5 space-y-1.5">
              {currentNavItems.map((item) => {
                const Icon = item.icon;
                const active = page === item.id || (page === 'appraisal-detail' && item.id === 'appraisals');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPage(item.id);
                      setSelectedAppraisalId(null);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'text-white shadow-lg translate-x-0.5 ring-1 ring-white/20'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                    style={
                      active
                        ? {
                            background: `linear-gradient(135deg, ${pColor} 0%, color-mix(in srgb, ${pColor} 68%, #0ea5e9) 100%)`,
                            boxShadow: `0 6px 18px -4px color-mix(in srgb, ${pColor} 58%, transparent)`,
                          }
                        : undefined
                    }
                  >
                    <span className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-white/20 text-white' : item.accent}`}>
                      <Icon className="h-4 w-4 shrink-0" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-white/10 space-y-3">
            {user.isPlatformAdmin && user.company_id && (
              <div className="rounded-2xl bg-white/10 border border-white/10 p-3 backdrop-blur-xs flex items-center gap-2.5">
                <div className="p-2">
                  <p className="text-[11px] text-slate-400 text-center mb-2">{user.role === 'OWNER' ? 'Platform Owner Mode' : 'Platform Super Admin Mode'}</p>
                  <button
                    type="button"
                    onClick={exitCompanyErp}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-700 transition"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> {user.role === 'OWNER' ? 'Exit to Owner Center' : 'Exit to Super Admin Console'}
                  </button>
                </div>
              </div>
            )}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-xs">
              <div className="flex items-center gap-2.5">
                <div
                  className="h-9 w-9 shrink-0 rounded-xl flex items-center justify-center text-xs font-extrabold text-white ring-1 ring-white/25"
                  style={{ background: `linear-gradient(135deg, ${pColor} 0%, #0ea5e9 100%)` }}
                >
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400 leading-none">Signed in as</p>
                  <p className="text-sm font-bold text-white truncate mt-1">{userDisplayName}</p>
                  <p className="text-[11px] truncate mt-0.5" style={{ color: pColor }}>
                    {ROLE_LABELS[user.role] || user.role}
                  </p>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-white/20 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> {t('logout')}
            </button>
          </div>
        </aside>

        {/* Mobile navigation drawer */}
        {mobileNavOpen && (
          <div className="md:hidden fixed inset-0 z-40 bg-slate-900/60" onClick={() => setMobileNavOpen(false)}>
            <div className="absolute right-0 top-0 h-full w-64 bg-slate-900 p-4 space-y-1.5 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-white">{user.company_name}</span>
                <button type="button" onClick={() => setMobileNavOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {currentNavItems.map((item) => {
                const Icon = item.icon;
                const active = page === item.id || (page === 'appraisal-detail' && item.id === 'appraisals');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPage(item.id);
                      setSelectedAppraisalId(null);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      active ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-black/10' : item.accent}`}>
                      <Icon className="h-4 w-4 shrink-0" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-white/20 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> {t('logout')}
              </button>
            </div>
          </div>
        )}

        {/* Main Panel */}
        <div className="flex-1 flex flex-col min-w-0 app-canvas">
          <header className="premium-bar h-16 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
            <div className="flex items-center gap-2 md:hidden">
              <button type="button" onClick={() => setMobileNavOpen(true)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer" aria-label="Open menu">
                <Menu className="h-4 w-4" />
              </button>
              {user.company_logo_url ? (
                <img src={user.company_logo_url} alt={user.company_name} className="h-7 w-7 rounded-lg object-contain border border-slate-200" />
              ) : (
                <Award className="h-5 w-5" style={{ color: pColor }} />
              )}
              <select
                value={page === 'appraisal-detail' ? 'appraisals' : page}
                onChange={(e) => {
                  setPage(e.target.value);
                  setSelectedAppraisalId(null);
                }}
                className="ml-1 rounded-lg border border-slate-200 px-2 py-1 text-xs"
              >
                {currentNavItems.map((i) => (
                  <option key={i.id} value={i.id}>{i.label}</option>
                ))}
              </select>
            </div>

            <div className="hidden md:flex items-center gap-2.5 text-xs text-slate-500 min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-sky-50 border border-indigo-200/70 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 shrink-0">
                4 AXIS PMS
              </span>
              <span className="font-bold text-slate-800 truncate">{user.company_name}</span>
              <span className="text-slate-300">&middot;</span>
              <span className="truncate">{t('headerSubtitle')}</span>
            </div>

            <div className="flex items-center gap-2.5 relative shrink-0">
              {isHRorFounder && (
                <button
                  type="button"
                  onClick={() => setShowQuickMeet(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:from-emerald-100 hover:to-teal-100 transition shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Video className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="hidden sm:inline whitespace-nowrap">{t('videoCallBtn')}</span>
                </button>
              )}

              <div className="hidden sm:flex items-center gap-1">
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                <LanguageSelector />
              </div>

              <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-2 py-1 text-[11px]">
                <div
                  className="h-6 w-6 shrink-0 rounded-md flex items-center justify-center text-[10px] font-extrabold text-white ring-1 ring-black/10"
                  style={{ background: `linear-gradient(135deg, ${pColor} 0%, #0ea5e9 100%)` }}
                >
                  {userInitials}
                </div>
                <span className="font-bold text-slate-800 truncate max-w-[140px] sm:max-w-[200px]">{userDisplayName}</span>
                <span className="text-slate-400">&middot;</span>
                <span className="font-bold shrink-0" style={{ color: pColor }}>{ROLE_LABELS[user.role] || user.role}</span>
              </div>

              {isHRorFounder && (
                <button
                  type="button"
                  onClick={() => setShowNotifPanel((p) => !p)}
                  className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center px-1">
                      {unreadCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="md:hidden rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {t('logout')}
              </button>

              {showNotifPanel && (
                <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{t('remindersAlerts')}</span>
                    {unreadCount > 0 && (
                      <button type="button" onClick={markAllRead} className="text-[11px] font-semibold hover:underline cursor-pointer" style={{ color: pColor }}>
                        {t('markAllRead')}
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-400 text-center">{t('noNotifications')}</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            if (n.appraisal_id) openAppraisal(n.appraisal_id);
                            setShowNotifPanel(false);
                          }}
                          className={`p-3 text-xs cursor-pointer hover:bg-slate-50 ${n.is_read === 0 ? 'bg-indigo-50/40' : ''}`}
                        >
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{n.created_at}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto animate-fade-up">
            {isOwner && page === 'platform' ? (
              <OwnerConsolePage onEnterCompanyErp={enterCompanyErp} />
            ) : isSalesCoordinator ? (
              <SalesPortalPage
                user={user}
                activeSubTab={
                  page === 'sales-employees'
                    ? 'employees'
                    : page === 'sales-targets'
                    ? 'targets'
                    : page === 'sales-report'
                    ? 'report'
                    : 'dashboard'
                }
                onSubTabChange={(sub) =>
                  setPage(
                    sub === 'employees'
                      ? 'sales-employees'
                      : sub === 'targets'
                      ? 'sales-targets'
                      : sub === 'report'
                      ? 'sales-report'
                      : 'sales-dashboard'
                  )
                }
              />
            ) : isHodUser ? (
              <AppraisalsListPage user={user} onOpenAppraisal={openAppraisal} />
            ) : isHRorFounder ? (
              <>
                {page === 'dashboard' && <DashboardPage user={user} onOpenAppraisal={openAppraisal} />}
                {page === 'sales-portal' && <SalesPortalPage user={user} onOpenAppraisal={openAppraisal} />}
                {page === 'hrm-activities' && <HrmActivitiesPage user={user} />}
                {page === 'appraisals' && <AppraisalsListPage user={user} onOpenAppraisal={openAppraisal} />}
                {page === 'appraisal-detail' && selectedAppraisalId && (
                  <AppraisalDetailPage
                    appraisalId={selectedAppraisalId}
                    user={user}
                    onBack={() => {
                      setPage('appraisals');
                      setSelectedAppraisalId(null);
                    }}
                  />
                )}
                {page === 'reports' && <ReportsPage onOpenAppraisal={openAppraisal} />}
                {page === 'employees' && <EmployeesPage user={user} onOpenAppraisal={openAppraisal} />}
                {page === 'admin' && <AdminConfigPage user={user} onBrandingUpdated={handleBrandingUpdated} />}
              </>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
                Appraisal portal access is restricted to Founders, HR Administrators, and Sales Coordinators.
              </div>
            )}
          </main>
        </div>
      </div>

      <GoogleMeetModal
        open={showQuickMeet}
        onClose={() => setShowQuickMeet(false)}
        employees={directoryEmployees}
      />
    </div>
  );
}

export default function App() {
  return (
    <React.StrictMode>
      <LanguageProvider>
        <AppInner />
      </LanguageProvider>
    </React.StrictMode>
  );
}

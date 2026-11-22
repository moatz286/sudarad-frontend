import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import Button from '../common/Button';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { canAccessPage, type AdminPage } from '../../lib/adminPermissions';
import api from '../../api/axios';
import {
  LayoutDashboard,
  Users,
  Building2,
  Stethoscope,
  DollarSign,
  Activity,
  History,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Bell,
  Search,
  UserCircle2,
  BookOpen,
  BarChart3,
  LifeBuoy,
  Ticket,
  AlertTriangle,
  Phone,
  Wallet,
  Percent,
} from 'lucide-react';
import { useLogout } from '../../hooks/useLogout';

const navigationItems: { to: string; labelKey: string; icon: React.ElementType; page: AdminPage }[] = [
  { to: '/admin/dashboard',    labelKey: 'nav.overview',         icon: LayoutDashboard, page: 'dashboard'    },
  { to: '/admin/users',        labelKey: 'nav.userManagement',   icon: Users,           page: 'users'        },
  { to: '/admin/centers',      labelKey: 'nav.medicalCenters',   icon: Building2,       page: 'centers'      },
  { to: '/admin/radiologists', labelKey: 'nav.radiologists',     icon: Stethoscope,     page: 'radiologists' },
  { to: '/admin/pricing',      labelKey: 'nav.pricingApproval',  icon: DollarSign,      page: 'pricing'      },
  { to: '/admin/billing',      labelKey: 'nav.centerBilling',    icon: Wallet,          page: 'billing'      },
  { to: '/admin/radiologist-rates', labelKey: 'nav.radiologistRates', icon: Percent,    page: 'rates'        },
  { to: '/admin/library',      labelKey: 'nav.teachingLibrary',  icon: BookOpen,        page: 'library'      },
  { to: '/admin/monitor',      labelKey: 'nav.systemMonitor',    icon: Activity,        page: 'monitor'      },
  { to: '/admin/report',       labelKey: 'nav.systemReport',     icon: BarChart3,       page: 'report'       },
  { to: '/admin/audit',        labelKey: 'nav.auditLogs',        icon: History,         page: 'audit'        },
];

const supportSubItems: { to: string; labelKey: string; icon: React.ElementType; badgeKey?: 'open' | 'offline' | 'critical' }[] = [
  { to: '/admin/support',              labelKey: 'nav.supportDashboard', icon: LifeBuoy },
  { to: '/admin/support/tickets',      labelKey: 'nav.tickets',          icon: Ticket, badgeKey: 'open' },
  { to: '/admin/support/agent-health', labelKey: 'nav.agentHealth',      icon: Activity, badgeKey: 'offline' },
  { to: '/admin/support/alerts',       labelKey: 'nav.alerts',           icon: AlertTriangle, badgeKey: 'critical' },
  { to: '/admin/support/kb',           labelKey: 'nav.knowledgeBase',    icon: BookOpen },
  { to: '/admin/support/contacts',     labelKey: 'nav.contacts',         icon: Phone },
  { to: '/admin/support/stats',        labelKey: 'nav.reports',          icon: BarChart3 },
];

/**
 * Shell layout for the system-admin area — also used by `SUPPORT_AGENT`
 * users, who get only the "Support" sub-menu since {@link canAccessPage}
 * restricts them to the `support` page regardless of `adminRole` (which is
 * always null for that role, since it's a distinct top-level role rather
 * than a `SYSTEM_ADMIN` sub-role). Sidebar nav (with an expandable "Support"
 * sub-menu carrying live badge counts), top bar, and an `<Outlet>` for the
 * active page. Nav items are filtered through {@link canAccessPage} against
 * the current user's role/`adminRole`, so a restricted sub-admin (e.g.
 * `LIBRARY_MANAGER`) sees only the pages their role grants rather than the
 * full system-admin menu.
 */
const AdminLayout: React.FC = () => {
  const { t } = useTranslation('common');
  const { isRtl } = useLanguage();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Lock page scroll behind the mobile drawer so only the drawer's own nav scrolls.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  const { user } = useAuth();
  const handleLogout = useLogout();
  const location = useLocation();
  const navigate = useNavigate();

  // Boundary-aware: a sibling route sharing a text prefix (e.g. a future
  // `/admin/library-x`) must not match `/admin/library` just by prefix.
  const matchesRoute = (pathname: string, to: string) =>
    pathname === to || pathname.startsWith(`${to}/`);

  const currentPage = useMemo(
    () => navigationItems.find((item) => matchesRoute(location.pathname, item.to))?.to ?? '/admin/dashboard',
    [location.pathname]
  );

  const adminRole = user?.adminRole ?? null;
  const visibleNavItems = navigationItems.filter(item => canAccessPage(item.page, user?.role, adminRole));
  const canSeeSupport = canAccessPage('support', user?.role, adminRole);

  // Typing a URL for a page the role can't use (e.g. /admin/users as a library
  // manager) lands on the first page it can, instead of a screen of 403s.
  useEffect(() => {
    const here = navigationItems.find((item) => matchesRoute(location.pathname, item.to));
    if (here && !canAccessPage(here.page, user?.role, adminRole) && visibleNavItems[0]) {
      navigate(visibleNavItems[0].to, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, user?.role, adminRole]);
  const portalLabel = t(user?.role === 'SUPPORT_AGENT' ? 'layout.role.supportAgent' : 'layout.role.systemAdmin');

  const [supportOpen, setSupportOpen] = useState(location.pathname.startsWith('/admin/support'));
  const [supportBadges, setSupportBadges] = useState({ open: 0, offline: 0, critical: 0 });

  useEffect(() => {
    if (!canSeeSupport) return;
    const fetchBadges = async () => {
      try {
        const res = await api.get('/support/stats');
        const stats = res.data?.data ?? res.data;
        setSupportBadges({
          open: stats?.tickets?.open ?? 0,
          offline: stats?.agentHealth?.offline ?? 0,
          critical: stats?.alerts?.critical ?? 0,
        });
      } catch {
        // badge just stays at its last value
      }
    };
    fetchBadges();
    const interval = setInterval(fetchBadges, 60_000);
    return () => clearInterval(interval);
  }, [canSeeSupport]);

  const [prevSupportPathname, setPrevSupportPathname] = useState(location.pathname);
  if (location.pathname !== prevSupportPathname) {
    setPrevSupportPathname(location.pathname);
    if (location.pathname.startsWith('/admin/support')) setSupportOpen(true);
  }

  const handleProfileNavigation = () => {
    navigate('/profile');
  };

  const handleNotificationsNavigation = () => {
    navigate('/notifications');
  };

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || 'SA';

  const renderNavItems = () =>
    visibleNavItems.map((item) => {
      const Icon = item.icon;
      const isActive = currentPage === item.to;

      return (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={() => setMobileMenuOpen(false)}
          className={cn(
            'group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition-all duration-200',
            isActive
              ? 'bg-blue-50 text-blue-600 shadow-sm ring-1 ring-blue-100'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            sidebarCollapsed ? 'justify-center' : 'justify-start'
          )}
        >
          <Icon size={20} className={cn('shrink-0', isActive ? 'text-blue-600' : 'text-slate-500')} />
          {!sidebarCollapsed && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {t(item.labelKey)}
            </motion.span>
          )}
        </NavLink>
      );
    });

  const totalSupportBadge = supportBadges.critical + supportBadges.offline;

  const renderSupportSection = () => {
    if (!canSeeSupport) return null;
    return (
      <div className="pt-1">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setSupportOpen((prev) => !prev)}
          className={cn(
            'group w-full gap-3 rounded-2xl px-3 py-3 text-sm text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900',
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <span className="flex items-center gap-3">
            <LifeBuoy size={20} className="shrink-0 text-slate-500" />
            {!sidebarCollapsed && <span>{t('layout.support')}</span>}
          </span>
          {!sidebarCollapsed && (
            <span className="flex items-center gap-1.5">
              {totalSupportBadge > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {totalSupportBadge > 9 ? '9+' : totalSupportBadge}
                </span>
              )}
              <ChevronDown size={14} className={cn('transition-transform', supportOpen && 'rotate-180')} />
            </span>
          )}
        </Button>
        <AnimatePresence>
          {supportOpen && !sidebarCollapsed && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden ps-4 space-y-1"
            >
              {supportSubItems.map((item) => {
                const isActive = location.pathname === item.to;
                const badgeCount = item.badgeKey ? supportBadges[item.badgeKey] : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all',
                      isActive ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <item.icon size={16} className="shrink-0" />
                    <span className="flex-1">{t(item.labelKey)}</span>
                    {badgeCount > 0 && (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                        {badgeCount > 9 ? '9+' : badgeCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 88 : 280 }}
        style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100dvh - var(--email-verify-banner-h, 0px))' }}
        className="fixed start-0 z-50 hidden border-e border-slate-200 bg-slate-100 lg:flex lg:flex-col overflow-hidden"
      >
        <div className="flex h-full flex-col overflow-hidden">
          {/* Header */}
          <div
            className={cn(
              'flex h-20 items-center border-b border-slate-200 px-4',
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            )}
          >
            {!sidebarCollapsed && (
              <div>
                <p className="bg-linear-to-r from-blue-600 to-blue-800 bg-clip-text text-lg font-bold text-transparent">
                  Sudarad
                </p>
                <p className="text-xs text-slate-500">{portalLabel}</p>
              </div>
            )}
            <Button
              variant="ghost"
              icon
              size="md"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label={sidebarCollapsed ? t('layout.expandSidebar') : t('layout.collapseSidebar')}
            >
              {sidebarCollapsed !== isRtl ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </Button>
          </div>

          {/* Profile button */}
          <div className="border-b border-slate-200 px-4 py-5">
            <Button
              type="button"
              variant="ghost"
              onClick={handleProfileNavigation}
              className={cn(
                'w-full gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-start transition-all hover:border-blue-200 hover:bg-blue-50/70',
                sidebarCollapsed ? 'justify-center' : 'justify-start'
              )}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-blue-500 to-blue-800 text-sm font-semibold text-white">
                {initials}
              </div>
              {!sidebarCollapsed && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="min-w-0"
                >
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {user ? `${user.firstName} ${user.lastName}`.trim() : t('layout.defaultAdminName')}
                  </p>
                  <p className="truncate text-xs text-slate-500">{user?.email ?? t('layout.defaultAdminEmail')}</p>
                </motion.div>
              )}
            </Button>
          </div>

          {/* Nav */}
          <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>

          {/* Logout */}
          <div className="border-t border-slate-200 p-3">
            <Button
              type="button"
              variant="ghost"
              onClick={handleLogout}
              className={cn(
                'w-full gap-3 rounded-2xl px-3 py-3 text-sm text-rose-600 transition-all hover:bg-rose-50',
                sidebarCollapsed ? 'justify-center' : 'justify-start'
              )}
            >
              <LogOut size={20} />
              {!sidebarCollapsed && <span>{t('layout.logout')}</span>}
            </Button>
          </div>
        </div>
      </motion.aside>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.aside
            initial={{ x: isRtl ? 320 : -320 }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? 320 : -320 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100dvh - var(--email-verify-banner-h, 0px))' }}
            className="fixed start-0 z-50 w-72 border-e border-slate-200 bg-slate-100 lg:hidden"
          >
            <div className="flex h-full min-h-0 flex-col overflow-hidden">
              <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-200 px-4">
                <div>
                  <p className="bg-linear-to-r from-blue-600 to-blue-800 bg-clip-text text-lg font-bold text-transparent">
                    Sudarad
                  </p>
                  <p className="text-xs text-slate-500">{portalLabel}</p>
                </div>
                <Button
                  variant="ghost"
                  icon
                  size="md"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label={t('layout.closeMenu')}
                >
                  <X size={18} />
                </Button>
              </div>
              <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>
              <div className="shrink-0 border-t border-slate-200 p-3">
                <Button
                  variant="ghost"
                  onClick={handleProfileNavigation}
                  className="w-full gap-3 rounded-2xl px-3 py-3 text-sm text-slate-600 transition-all hover:bg-slate-100 hover:text-slate-900"
                >
                  <UserCircle2 size={20} />
                  <span>{t('nav.profile')}</span>
                </Button>
                <Button
                  variant="ghost"
                  onClick={handleLogout}
                  className="w-full gap-3 rounded-2xl px-3 py-3 text-sm text-rose-600 transition-all hover:bg-rose-50"
                >
                  <LogOut size={20} />
                  <span>{t('layout.logout')}</span>
                </Button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <main
        className={cn(
          'transition-all duration-300',
          sidebarCollapsed ? 'lg:ms-22' : 'lg:ms-70'
        )}
      >
        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-slate-100 px-6">
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={() => setMobileMenuOpen(true)}
            className="text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label={t('layout.openMenu')}
          >
            <Menu size={20} />
          </Button>

          <div className="flex-1 max-w-md mx-4">
            <div className="relative">
              <Search
                className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />
              <input
                type="text"
                placeholder={t('layout.searchPlaceholder')}
                className="w-full rounded-xl border border-slate-200 py-2 ps-10 pe-4 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <Button
              variant="ghost"
              icon
              size="md"
              className="relative border border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              onClick={handleNotificationsNavigation}
              aria-label={t('layout.notificationsAria')}
            >
              <Bell size={18} />
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-rose-500" />
            </Button>
          </div>
        </header>

        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="p-6"
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
};

export default AdminLayout;
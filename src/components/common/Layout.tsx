import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { cn } from '../../lib/utils';
import Button from './Button';
import {
  Bell,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Stethoscope,
  Upload,
  UserCircle2,
  Users,
  X,
  GraduationCap,
  FileText,
  MessageSquare,
  Building2,
  BarChart3,
  LifeBuoy,
  Ticket,
  PlusCircle,
  BookOpen,
  Wallet,
  DoorOpen,
} from 'lucide-react';
import UploadTray from './UploadTray';
import Tooltip from './Tooltip';
import NavigationSplash from './NavigationSplash';
import ReportIssueModal from './ReportIssueModal';
import LanguageSwitcher from './LanguageSwitcher';
import api from '../../api/axios';
import { getPendingRelease } from '../../api/studies';
import { playNotificationSound } from '../../lib/notificationSound';
import { useLogout } from '../../hooks/useLogout';

type NavigationItem = {
  to: string;
  labelKey: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
};

const centerNavigationItems: NavigationItem[] = [
  { to: '/center/dashboard',       labelKey: 'nav.dashboard',       icon: LayoutDashboard },
  { to: '/center/study-requests',  labelKey: 'nav.studyRequests',   icon: ClipboardList },
  { to: '/center/upload',          labelKey: 'nav.uploadStudy',     icon: Upload },
  { to: '/center/studies',         labelKey: 'nav.myStudies',       icon: FileText },
  { to: '/center/reports',          labelKey: 'nav.reports',         icon: Bookmark },
  { to: '/center/pending-release', labelKey: 'nav.pendingRelease',  icon: Send },
  { to: '/center/second-opinions', labelKey: 'nav.secondOpinions',  icon: MessageSquare },
  { to: '/center/radiologists',    labelKey: 'nav.radiologists',    icon: Users },
  { to: '/center/room',            labelKey: 'nav.room',            icon: DoorOpen },
  { to: '/center/appointments',    labelKey: 'nav.appointments',    icon: CalendarCheck },
  { to: '/center/pricing',         labelKey: 'nav.pricing',         icon: CircleDollarSign },
  { to: '/center/billing',         labelKey: 'nav.billing',         icon: Wallet },
  { to: '/center/settings',        labelKey: 'nav.settings',        icon: Settings },
];

const radiologistNavigationItems: NavigationItem[] = [
  { to: '/radiologist/dashboard',      labelKey: 'nav.dashboard',        icon: LayoutDashboard },
  { to: '/radiologist/room',           labelKey: 'nav.room',             icon: DoorOpen },
  { to: '/radiologist/available',      labelKey: 'nav.availableStudies', icon: Search },
  { to: '/radiologist/my-studies',     labelKey: 'nav.myStudies',        icon: Stethoscope },
  { to: '/radiologist/reports',        labelKey: 'nav.reports',          icon: FileText },
  { to: '/radiologist/second-opinions',labelKey: 'nav.secondOpinions',   icon: MessageSquare },
  { to: '/radiologist/teaching',       labelKey: 'nav.teachingLibrary',  icon: GraduationCap },
  { to: '/radiologist/teaching-panel', labelKey: 'nav.teachingPanel',    icon: Users },
  { to: '/radiologist/bookmarks',      labelKey: 'nav.bookmarks',        icon: Bookmark },
  { to: '/radiologist/profile',        labelKey: 'nav.profile',          icon: UserCircle2 },
];

const registrarNavigationItems: NavigationItem[] = [
  { to: '/registrar/dashboard', labelKey: 'nav.dashboard',        icon: LayoutDashboard },
  { to: '/registrar/cases',     labelKey: 'nav.myCases',          icon: Stethoscope },
  { to: '/registrar/library',   labelKey: 'nav.teachingLibrary',  icon: GraduationCap },
];

const centerSupportSubItems: { to: string; labelKey: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { to: '/center/support/tickets', labelKey: 'nav.myTickets',   icon: Ticket },
  { to: '/center/support/new',     labelKey: 'nav.newRequest',  icon: PlusCircle },
  { to: '/center/support/help',    labelKey: 'nav.helpCenter',  icon: BookOpen },
];

const systemAdminNavigationItems: NavigationItem[] = [
  { to: '/admin/dashboard',    labelKey: 'nav.overview',         icon: LayoutDashboard },
  { to: '/admin/users',        labelKey: 'nav.userManagement',   icon: Users },
  { to: '/admin/centers',      labelKey: 'nav.medicalCenters',   icon: Building2 },
  { to: '/admin/radiologists', labelKey: 'nav.radiologists',     icon: Stethoscope },
  { to: '/admin/pricing',      labelKey: 'nav.pricingApproval',  icon: CircleDollarSign },
  { to: '/admin/library',      labelKey: 'nav.teachingLibrary',  icon: GraduationCap },
  { to: '/admin/monitor',      labelKey: 'nav.systemMonitor',    icon: MessageSquare },
  { to: '/admin/audit',        labelKey: 'nav.auditLogs',        icon: FileText },
  { to: '/admin/report',       labelKey: 'nav.systemReport',     icon: BarChart3 },
];

/**
 * Shell layout for center/radiologist/registrar roles: collapsible sidebar
 * (nav items chosen per role), top bar with notification bell (badge count
 * polled via `useNotificationPoller`/`useFCMToken` elsewhere), the
 * background {@link UploadTray}, and an `<Outlet>` for the active page. Also
 * hosts the "report an issue" flow ({@link ReportIssueModal}) accessible from
 * any page inside this layout.
 */
const Layout: React.FC = () => {
  const { t } = useTranslation('common');
  const { isRtl } = useLanguage();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // ✅ NEW: live unread notification count for the bell badge
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingReleaseCount, setPendingReleaseCount] = useState(0);
  const { user } = useAuth();
  const handleLogout = useLogout();
  const location = useLocation();
  const navigate = useNavigate();

  const isRadiologist  = user?.role === 'RADIOLOGIST';
  const isSystemAdmin  = user?.role === 'SYSTEM_ADMIN';
  const isRegistrar    = user?.role === 'REGISTRAR';
  const navigationItems = isSystemAdmin
    ? systemAdminNavigationItems
    : isRadiologist
    ? radiologistNavigationItems
    : isRegistrar
    ? registrarNavigationItems
    : centerNavigationItems;

  // A boundary-aware match: `/radiologist/teaching-panel` must not match the
  // `/radiologist/teaching` item just because it shares that prefix textually.
  const matchesRoute = (pathname: string, to: string) =>
    pathname === to || pathname.startsWith(`${to}/`);

  const currentPage = useMemo(
    () =>
      navigationItems.find((item) => matchesRoute(location.pathname, item.to))?.to ??
      navigationItems[0]?.to,
    [location.pathname, navigationItems]
  );

  const currentPageLabel = location.pathname.startsWith('/notifications')
    ? t('layout.notificationsAria')
    : location.pathname.startsWith('/profile')
    ? t('nav.profile')
    : t(
        navigationItems.find((item) => matchesRoute(location.pathname, item.to))?.labelKey ??
          centerSupportSubItems.find((item) => matchesRoute(location.pathname, item.to))?.labelKey ??
          'nav.dashboard'
      );

  // ✅ NEW: Poll unread notification count every 60s
  const previousUnreadCount = useRef<number | null>(null);
  // Lock page scroll behind the mobile drawer so only the drawer's own nav scrolls.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        // The dedicated count endpoint, not the full list — this badge only
        // ever needs the number, and the list itself is now paginated (see
        // NotificationsPage.tsx) so it no longer represents "everything" anyway.
        const res = await api.get('/notifications/unread-count');
        const count = typeof res.data?.data === 'number' ? res.data.data : 0;
        // Play the chime only when unread count actually rises (a new
        // notification arrived), not on every poll tick or on first load.
        if (previousUnreadCount.current !== null && count > previousUnreadCount.current) {
          playNotificationSound();
        }
        previousUnreadCount.current = count;
        setUnreadCount(count);
      } catch {
        // silent — badge just stays at its last value
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 60_000);
    return () => clearInterval(interval);
  }, []);

  const isCenterAdmin = user?.role === 'MEDICAL_CENTER_ADMIN';

  useEffect(() => {
    if (!isCenterAdmin) return;
    const fetchPendingRelease = async () => {
      try {
        const { meta } = await getPendingRelease(1, 1);
        setPendingReleaseCount(meta.total);
      } catch {
        // silent — badge just stays at its last value
      }
    };
    fetchPendingRelease();
    const interval = setInterval(fetchPendingRelease, 60_000);
    return () => clearInterval(interval);
  }, [isCenterAdmin]);
  const [supportOpen, setSupportOpen] = useState(location.pathname.startsWith('/center/support'));
  const [openTicketCount, setOpenTicketCount] = useState(0);

  const [prevSupportPathname, setPrevSupportPathname] = useState(location.pathname);
  if (location.pathname !== prevSupportPathname) {
    setPrevSupportPathname(location.pathname);
    if (location.pathname.startsWith('/center/support')) setSupportOpen(true);
  }

  useEffect(() => {
    if (!isCenterAdmin) return;
    const fetchOpenTickets = async () => {
      try {
        const res = await api.get('/support/tickets', { params: { status: 'OPEN', limit: 1 } });
        setOpenTicketCount(res.data?.meta?.total ?? 0);
      } catch {
        // badge just stays at its last value
      }
    };
    fetchOpenTickets();
    const interval = setInterval(fetchOpenTickets, 60_000);
    return () => clearInterval(interval);
  }, [isCenterAdmin]);

  const handleProfileNavigation = () => navigate('/profile');
  const handleNotificationsNavigation = () => navigate('/notifications');

  const initials =
    `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.trim() ||
    user?.email?.[0]?.toUpperCase() ||
    'SU';

  const roleLabel = isSystemAdmin
    ? t('layout.role.systemAdmin')
    : isRadiologist
    ? t('layout.role.radiologist')
    : isRegistrar
    ? t('layout.role.registrar')
    : t('layout.role.center');

  const profileActionLabel = isRadiologist ? t('layout.profileAction.view') : t('layout.profileAction.open');

  const renderNavItems = () =>
    navigationItems.map((item) => {
      const Icon = item.icon;
      const isActive = currentPage === item.to;
      const label = t(item.labelKey);
      const link = (
        <NavLink
          key={item.to}
          to={item.to}
          data-tour={item.to === '/center/pricing' ? 'pricing' : undefined}
          onClick={() => setMobileMenuOpen(false)}
          className={cn(
            'group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition-all duration-200',
            isActive
              ? 'bg-blue-50 text-blue-600 shadow-sm ring-1 ring-blue-100'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            sidebarCollapsed ? 'justify-center' : 'justify-start'
          )}
        >
          <Icon
            size={20}
            className={cn('shrink-0', isActive ? 'text-blue-600' : 'text-slate-500')}
          />
          {!sidebarCollapsed && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5">
              {label}
              {item.to === '/center/pending-release' && pendingReleaseCount > 0 && (
                <span className="rounded-full bg-orange-500 text-white px-1.5 py-px text-[10px] font-bold">
                  {pendingReleaseCount > 9 ? '9+' : pendingReleaseCount}
                </span>
              )}
            </motion.span>
          )}
        </NavLink>
      );

      return sidebarCollapsed ? (
        <Tooltip key={item.to} content={label} placement="right">
          {link}
        </Tooltip>
      ) : link;
    });

  const renderSupportSection = () => {
    if (!isCenterAdmin) return null;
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
              {openTicketCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {openTicketCount > 9 ? '9+' : openTicketCount}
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
              {centerSupportSubItems.map((item) => {
                const isActive = location.pathname === item.to;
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
                    <span>{t(item.labelKey)}</span>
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

      {/* Desktop Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 88 : 280 }}
        style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100dvh - var(--email-verify-banner-h, 0px))' }}
        className="fixed inset-s-0 z-50 hidden border-e border-slate-200 bg-slate-100 lg:flex lg:flex-col overflow-hidden"
      >
        <div className="flex h-full min-h-0 flex-col">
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
                <p className="text-xs text-slate-500">{roleLabel}</p>
              </div>
            )}
            <Button
              variant="ghost"
              icon
              size="md"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label={sidebarCollapsed ? t('layout.expandSidebar') : t('layout.collapseSidebar')}
            >
              {sidebarCollapsed !== isRtl ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </Button>
          </div>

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
              <div className="relative shrink-0">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-linear-to-br from-blue-500 to-blue-800 text-sm font-semibold text-white">
                  {initials}
                </div>
                {user?.role === 'MEDICAL_CENTER_ADMIN' && (
                  <span className="absolute bottom-0 inset-e-0 block h-3 w-3 rounded-full bg-green-400 ring-2 ring-secondary-50" />
                )}
              </div>
              {!sidebarCollapsed && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="min-w-0"
                >
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {user ? `${user.firstName} ${user.lastName}`.trim() : t('layout.defaultUserName')}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {user?.email ?? t('layout.defaultUserEmail')}
                  </p>
                </motion.div>
              )}
            </Button>
          </div>

          <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>

          <div className="shrink-0 border-t border-slate-200 p-3">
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

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.aside
            initial={{ x: isRtl ? 320 : -320 }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? 320 : -320 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100dvh - var(--email-verify-banner-h, 0px))' }}
            className="fixed inset-s-0 z-50 w-72 border-e border-slate-200 bg-slate-100 lg:hidden flex flex-col overflow-hidden"
          >
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex h-20 items-center justify-between border-b border-slate-200 px-4">
                <div>
                  <p className="bg-linear-to-r from-blue-600 to-blue-800 bg-clip-text text-lg font-bold text-transparent">
                    Sudarad
                  </p>
                  <p className="text-xs text-slate-500">{roleLabel}</p>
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

              <div className="border-b border-slate-200 px-4 py-5">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleProfileNavigation();
                  }}
                  className="w-full gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-start transition-all hover:border-blue-200 hover:bg-blue-50/70"
                >
                  <div className="relative shrink-0">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-linear-to-br from-blue-500 to-blue-800 text-sm font-semibold text-white">
                      {initials}
                    </div>
                    {user?.role === 'MEDICAL_CENTER_ADMIN' && (
                      <span className="absolute bottom-0 inset-e-0 block h-3 w-3 rounded-full bg-green-400 ring-2 ring-secondary-50" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user ? `${user.firstName} ${user.lastName}`.trim() : t('layout.defaultUserName')}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {user?.email ?? t('layout.defaultUserEmail')}
                    </p>
                  </div>
                </Button>
              </div>

              <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>

              <div className="shrink-0 border-t border-slate-200 p-3">
                <Button
                  type="button"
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

      {/* Main content */}
      {/*
        ✅ FIX: lg:ms-[88px] and lg:ms-[280px] instead of non-standard lg:ms-22 / lg:ms-70.
        Standard Tailwind spacing goes up to 96 (24rem); 22 and 70 are not included
        by default and would require a custom config — replaced with arbitrary values.
      */}
      <main
        // Reserve extra mobile space for the floating UploadTray so it never
        // covers the last row of page content, including the safe-area inset.
        style={{ paddingBottom: 'calc(var(--upload-tray-h, 0px) + env(safe-area-inset-bottom, 0px) + 1rem)' }}
        className={cn(
          'min-h-screen transition-all duration-300',
          sidebarCollapsed ? 'lg:ms-[88px]' : 'lg:ms-[280px]'
        )}
      >
        <header
          className="sticky z-30 border-b border-slate-200 bg-slate-100/90 backdrop-blur"
          style={{ top: 'var(--email-verify-banner-h, 0px)' }}
        >
          <div className="flex h-20 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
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

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                  {roleLabel}
                </p>
                <h1 className="truncate text-lg font-semibold text-slate-900">{currentPageLabel}</h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <LanguageSwitcher className="hidden sm:inline-flex" />

              {/* ✅ NEW: live unread badge */}
              <Button
                variant="ghost"
                icon
                size="md"
                onClick={handleNotificationsNavigation}
                className="relative border border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                aria-label={unreadCount > 0 ? t('layout.notificationsAriaUnread', { count: unreadCount }) : t('layout.notificationsAria')}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>

              <Button
                variant="ghost"
                onClick={handleProfileNavigation}
                className="hidden gap-3 rounded-2xl border border-slate-200 bg-slate-100 px-3 py-2 transition-all hover:border-blue-200 hover:bg-blue-50/70 sm:flex"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  {isRadiologist ? <ShieldCheck size={18} /> : <UserCircle2 size={18} />}
                </div>
                <div className="text-start">
                  <p className="max-w-40 truncate text-sm font-medium text-slate-900">
                    {user ? `${user.firstName} ${user.lastName}`.trim() : t('layout.defaultUserName')}
                  </p>
                  <p className="text-xs text-slate-500">{profileActionLabel}</p>
                </div>
              </Button>
            </div>
          </div>
        </header>

        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="p-4 sm:p-6"
        >
          <Outlet />
        </motion.div>

        {/* Footer */}
        <footer className="border-t border-secondary-200 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-2 text-secondary-400">
            <img src="/t2h2soft-logo.png" alt="T2h2Soft" className="h-6 w-auto object-contain opacity-75" />
            <span className="text-sm">{t('footer.developedBy')}</span>
          </div>
        </footer>
      </main>

      <UploadTray />
      <NavigationSplash />
      <ReportIssueModal />
    </div>
  );
};

export default Layout;
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/utils';
import Button from './Button';
import type { Notification } from '../../types';
import {
  Bell,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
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
} from 'lucide-react';
import UploadTray from './UploadTray';
import Tooltip from './Tooltip';
import NavigationSplash from './NavigationSplash';
import ReportIssueModal from './ReportIssueModal';
import LanguageSwitcher from './LanguageSwitcher';
import api from '../../api/axios';
import { playNotificationSound } from '../../lib/notificationSound';

type NavigationItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
};

const centerNavigationItems: NavigationItem[] = [
  { to: '/center/dashboard',       label: 'Dashboard',       icon: LayoutDashboard },
  { to: '/center/study-requests',  label: 'Study Requests',  icon: ClipboardList },
  { to: '/center/upload',          label: 'Upload Study',    icon: Upload },
  { to: '/center/studies',         label: 'My Studies',      icon: FileText },
  { to: '/center/reports',          label: 'Reports',          icon: Bookmark },
  { to: '/center/second-opinions', label: 'Second Opinions',  icon: MessageSquare },
  { to: '/center/radiologists',    label: 'Radiologists',     icon: Users },
  { to: '/center/pricing',         label: 'Pricing',         icon: CircleDollarSign },
  { to: '/center/settings',        label: 'Settings',        icon: Settings },
];

const radiologistNavigationItems: NavigationItem[] = [
  { to: '/radiologist/dashboard',      label: 'Dashboard',        icon: LayoutDashboard },
  { to: '/radiologist/available',      label: 'Available Studies', icon: Search },
  { to: '/radiologist/my-studies',     label: 'My Studies',        icon: Stethoscope },
  { to: '/radiologist/reports',        label: 'Reports',           icon: FileText },
  { to: '/radiologist/second-opinions',label: 'Second Opinions',   icon: MessageSquare },
  { to: '/radiologist/teaching',       label: 'Teaching Library',  icon: GraduationCap },
  { to: '/radiologist/teaching-panel', label: 'Teaching Panel',    icon: Users },
  { to: '/radiologist/bookmarks',      label: 'Bookmarks',         icon: Bookmark },
  { to: '/radiologist/profile',        label: 'Profile',           icon: UserCircle2 },
];

const registrarNavigationItems: NavigationItem[] = [
  { to: '/registrar/dashboard', label: 'Dashboard',        icon: LayoutDashboard },
  { to: '/registrar/cases',     label: 'My Cases',         icon: Stethoscope },
  { to: '/registrar/library',   label: 'Teaching Library', icon: GraduationCap },
];

const centerSupportSubItems: { to: string; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { to: '/center/support/tickets', label: 'My Tickets',   icon: Ticket },
  { to: '/center/support/new',     label: 'New Request',  icon: PlusCircle },
  { to: '/center/support/help',    label: 'Help Center',  icon: BookOpen },
];

const systemAdminNavigationItems: NavigationItem[] = [
  { to: '/admin/dashboard',    label: 'Overview',          icon: LayoutDashboard },
  { to: '/admin/users',        label: 'User Management',   icon: Users },
  { to: '/admin/centers',      label: 'Medical Centers',   icon: Building2 },
  { to: '/admin/radiologists', label: 'Radiologists',      icon: Stethoscope },
  { to: '/admin/pricing',      label: 'Pricing Approval',  icon: CircleDollarSign },
  { to: '/admin/library',      label: 'Teaching Library',  icon: GraduationCap },
  { to: '/admin/monitor',      label: 'System Monitor',    icon: MessageSquare },
  { to: '/admin/audit',        label: 'Audit Logs',        icon: FileText },
  { to: '/admin/report',       label: 'System Report',     icon: BarChart3 },
];

const Layout: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // ✅ NEW: live unread notification count for the bell badge
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, logout } = useAuth();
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

  const currentPage = useMemo(
    () =>
      navigationItems.find((item) => location.pathname.startsWith(item.to))?.to ??
      navigationItems[0]?.to,
    [location.pathname, navigationItems]
  );

  const currentPageLabel =
    navigationItems.find((item) => item.to === currentPage)?.label ?? 'Dashboard';

  // ✅ NEW: Poll unread notification count every 60s
  const previousUnreadCount = useRef<number | null>(null);
  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await api.get('/notifications');
        const data: Notification[] = res.data?.data || res.data || [];
        if (Array.isArray(data)) {
          const count = data.filter((n) => !n.isRead).length;
          // Play the chime only when unread count actually rises (a new
          // notification arrived), not on every poll tick or on first load.
          if (previousUnreadCount.current !== null && count > previousUnreadCount.current) {
            playNotificationSound();
          }
          previousUnreadCount.current = count;
          setUnreadCount(count);
        }
      } catch {
        // silent — badge just stays at its last value
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 60_000);
    return () => clearInterval(interval);
  }, []);

  const isCenterAdmin = user?.role === 'MEDICAL_CENTER_ADMIN';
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

  const handleLogout = async () => {
    logout();
    navigate('/login');
  };

  const handleProfileNavigation = () => navigate('/profile');
  const handleNotificationsNavigation = () => navigate('/notifications');

  const initials =
    `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.trim() ||
    user?.email?.[0]?.toUpperCase() ||
    'SU';

  const roleLabel = isSystemAdmin
    ? 'System Admin Portal'
    : isRadiologist
    ? 'Radiologist Portal'
    : isRegistrar
    ? 'Registrar Portal'
    : 'Medical Center Portal';

  const profileActionLabel = isRadiologist ? 'View profile' : 'Open profile';

  const renderNavItems = () =>
    navigationItems.map((item) => {
      const Icon = item.icon;
      const isActive = currentPage === item.to;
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
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {item.label}
            </motion.span>
          )}
        </NavLink>
      );

      return sidebarCollapsed ? (
        <Tooltip key={item.to} content={item.label} placement="right">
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
            {!sidebarCollapsed && <span>Support</span>}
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
                    <span>{item.label}</span>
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
        style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100vh - var(--email-verify-banner-h, 0px))' }}
        className="fixed left-0 z-50 hidden border-r border-slate-200 bg-slate-100 lg:flex lg:flex-col overflow-hidden"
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
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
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
                  <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full bg-green-400 ring-2 ring-secondary-50" />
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
                    {user ? `${user.firstName} ${user.lastName}`.trim() : 'Sudarad User'}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {user?.email ?? 'user@sudarad.io'}
                  </p>
                </motion.div>
              )}
            </Button>
          </div>

          <nav className="min-h-0 flex-1 overflow-y-auto space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>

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
              {!sidebarCollapsed && <span>Logout</span>}
            </Button>
          </div>
        </div>
      </motion.aside>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.aside
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100vh - var(--email-verify-banner-h, 0px))' }}
            className="fixed left-0 z-50 w-72 border-r border-slate-200 bg-slate-100 lg:hidden flex flex-col overflow-hidden"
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
                  aria-label="Close menu"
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
                      <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full bg-green-400 ring-2 ring-secondary-50" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user ? `${user.firstName} ${user.lastName}`.trim() : 'Sudarad User'}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {user?.email ?? 'user@sudarad.io'}
                    </p>
                  </div>
                </Button>
              </div>

              <nav className="min-h-0 flex-1 overflow-y-auto space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>

              <div className="shrink-0 border-t border-slate-200 p-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleLogout}
                  className="w-full gap-3 rounded-2xl px-3 py-3 text-sm text-rose-600 transition-all hover:bg-rose-50"
                >
                  <LogOut size={20} />
                  <span>Logout</span>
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
        className={cn(
          'min-h-screen transition-all duration-300',
          sidebarCollapsed ? 'lg:ms-22' : 'lg:ms-70'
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
                aria-label="Open menu"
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
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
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
                    {user ? `${user.firstName} ${user.lastName}`.trim() : 'Sudarad User'}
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
            <span className="text-sm">Developed by T2h2Soft</span>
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
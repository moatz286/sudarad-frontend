import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import Button from '../common/Button';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { useAuth } from '../../hooks/useAuth';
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
} from 'lucide-react';

const navigationItems: { to: string; label: string; icon: React.ElementType; page: AdminPage }[] = [
  { to: '/admin/dashboard',    label: 'Overview',         icon: LayoutDashboard, page: 'dashboard'    },
  { to: '/admin/users',        label: 'User Management',  icon: Users,           page: 'users'        },
  { to: '/admin/centers',      label: 'Medical Centers',  icon: Building2,       page: 'centers'      },
  { to: '/admin/radiologists', label: 'Radiologists',     icon: Stethoscope,     page: 'radiologists' },
  { to: '/admin/pricing',      label: 'Pricing Approval', icon: DollarSign,      page: 'pricing'      },
  { to: '/admin/library',      label: 'Teaching Library', icon: BookOpen,        page: 'library'      },
  { to: '/admin/monitor',      label: 'System Monitor',   icon: Activity,        page: 'monitor'      },
  { to: '/admin/report',       label: 'System Report',    icon: BarChart3,       page: 'report'       },
  { to: '/admin/audit',        label: 'Audit Logs',       icon: History,         page: 'audit'        },
];

const supportSubItems: { to: string; label: string; icon: React.ElementType; badgeKey?: 'open' | 'offline' | 'critical' }[] = [
  { to: '/admin/support',              label: 'Dashboard',    icon: LifeBuoy },
  { to: '/admin/support/tickets',      label: 'Tickets',      icon: Ticket, badgeKey: 'open' },
  { to: '/admin/support/agent-health', label: 'Agent Health', icon: Activity, badgeKey: 'offline' },
  { to: '/admin/support/alerts',       label: 'Alerts',       icon: AlertTriangle, badgeKey: 'critical' },
  { to: '/admin/support/kb',           label: 'Knowledge Base', icon: BookOpen },
  { to: '/admin/support/contacts',     label: 'Contacts',     icon: Phone },
  { to: '/admin/support/stats',        label: 'Reports',      icon: BarChart3 },
];

const AdminLayout: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const currentPage = useMemo(
    () => navigationItems.find((item) => location.pathname.startsWith(item.to))?.to ?? '/admin/dashboard',
    [location.pathname]
  );

  const adminRole = user?.adminRole ?? null;
  const visibleNavItems = navigationItems.filter(item => canAccessPage(item.page, adminRole));
  const canSeeSupport = canAccessPage('support', adminRole);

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

  const handleLogout = async () => {
    logout();
    navigate('/login');
  };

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
              {item.label}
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
            {!sidebarCollapsed && <span>Support</span>}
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
                    <span className="flex-1">{item.label}</span>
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
        style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100vh - var(--email-verify-banner-h, 0px))' }}
        className="fixed left-0 z-50 hidden border-r border-slate-200 bg-slate-100 lg:flex lg:flex-col overflow-hidden"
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
                <p className="text-xs text-slate-500">System Admin Portal</p>
              </div>
            )}
            <Button
              variant="ghost"
              icon
              size="md"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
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
                    {user ? `${user.firstName} ${user.lastName}`.trim() : 'System Admin'}
                  </p>
                  <p className="truncate text-xs text-slate-500">{user?.email ?? 'admin@sudarad.io'}</p>
                </motion.div>
              )}
            </Button>
          </div>

          {/* Nav */}
          <nav className="min-h-0 flex-1 overflow-y-auto space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>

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
              {!sidebarCollapsed && <span>Logout</span>}
            </Button>
          </div>
        </div>
      </motion.aside>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.aside
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100vh - var(--email-verify-banner-h, 0px))' }}
            className="fixed left-0 z-50 w-72 border-r border-slate-200 bg-slate-100 lg:hidden"
          >
            <div className="flex h-full min-h-0 flex-col overflow-hidden">
              <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-200 px-4">
                <div>
                  <p className="bg-linear-to-r from-blue-600 to-blue-800 bg-clip-text text-lg font-bold text-transparent">
                    Sudarad
                  </p>
                  <p className="text-xs text-slate-500">System Admin Portal</p>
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
              <nav className="min-h-0 flex-1 overflow-y-auto space-y-1 px-3 py-6">{renderNavItems()}{renderSupportSection()}</nav>
              <div className="shrink-0 border-t border-slate-200 p-3">
                <Button
                  variant="ghost"
                  onClick={handleProfileNavigation}
                  className="w-full gap-3 rounded-2xl px-3 py-3 text-sm text-slate-600 transition-all hover:bg-slate-100 hover:text-slate-900"
                >
                  <UserCircle2 size={20} />
                  <span>Profile</span>
                </Button>
                <Button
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
            aria-label="Open menu"
          >
            <Menu size={20} />
          </Button>

          <div className="flex-1 max-w-md mx-4">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />
              <input
                type="text"
                placeholder="Search..."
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
              aria-label="Notifications"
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
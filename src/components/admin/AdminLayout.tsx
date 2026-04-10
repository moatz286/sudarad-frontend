import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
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
  LogOut,
  Bell,
  Search,
  UserCircle2,
} from 'lucide-react';

const navigationItems = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/centers', label: 'Medical Centers', icon: Building2 },
  { to: '/admin/radiologists', label: 'Radiologists', icon: Stethoscope },
  { to: '/admin/pricing', label: 'Pricing Approval', icon: DollarSign },
  { to: '/admin/monitor', label: 'System Monitor', icon: Activity },
  { to: '/admin/audit', label: 'Audit Logs', icon: History },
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
    navigationItems.map((item) => {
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

  return (
    <div className="min-h-screen bg-secondary-50">
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{
          width: sidebarCollapsed ? 80 : 280,
        }}
        className={cn(
          'fixed left-0 top-0 h-full bg-white border-r border-secondary-100 z-50',
          'hidden lg:block'
        )}
      >
        <div className="flex flex-col h-full">
          <div
            className={cn(
              'flex items-center h-16 px-4 border-b border-secondary-100',
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            )}
          >
            {!sidebarCollapsed && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-xl font-bold bg-linear-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent"
              >
                Sudarad Admin
              </motion.span>
            )}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-2 hover:bg-secondary-100 rounded-xl transition-colors"
            >
              {sidebarCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
            </button>
          </div>

          <nav className="flex-1 py-6 px-3">{renderNavItems()}</nav>

          <div className="border-t border-secondary-100 p-4">
            <button
              type="button"
              onClick={handleProfileNavigation}
              className={cn(
                'flex w-full items-center gap-3 rounded-2xl border border-secondary-100 bg-secondary-50 p-3 text-left transition-all hover:border-blue-200 hover:bg-blue-50/70',
                sidebarCollapsed ? 'justify-center' : 'justify-start'
              )}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-blue-500 to-indigo-600 font-semibold text-white">
                {initials}
              </div>
              {!sidebarCollapsed && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="min-w-0 flex-1"
                >
                  <p className="truncate text-sm font-medium text-secondary-900">
                    {user ? `${user.firstName} ${user.lastName}`.trim() : 'System Admin'}
                  </p>
                  <p className="truncate text-xs text-secondary-500">{user?.email ?? 'admin@sudarad.com'}</p>
                </motion.div>
              )}
            </button>
          </div>
        </div>
      </motion.aside>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.aside
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            transition={{ type: 'spring', damping: 25 }}
            className="fixed left-0 top-0 h-full w-64 bg-white border-r border-secondary-100 z-50 lg:hidden"
          >
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between h-16 px-4 border-b border-secondary-100">
                <span className="text-xl font-bold bg-linear-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  Sudarad
                </span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 hover:bg-secondary-100 rounded-xl"
                >
                  <X size={20} />
                </button>
              </div>
              <nav className="flex-1 py-6 px-3">{renderNavItems()}</nav>
              <div className="border-t border-secondary-100 p-4">
                <button
                  onClick={handleProfileNavigation}
                  className="flex w-full items-center gap-3 rounded-xl p-3 hover:bg-secondary-50"
                >
                  <UserCircle2 size={20} />
                  <span>Profile</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-red-600 hover:bg-red-50"
                >
                  <LogOut size={20} />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <main
        className={cn(
          'transition-all duration-300',
          sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-72'
        )}
      >
        <header className="h-16 bg-white border-b border-secondary-100 flex items-center justify-between px-6">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-2 hover:bg-secondary-100 rounded-xl"
          >
            <Menu size={20} />
          </button>

          <div className="flex-1 max-w-md mx-4">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400"
                size={18}
              />
              <input
                type="text"
                placeholder="Search..."
                className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button className="relative p-2 hover:bg-secondary-100 rounded-xl" onClick={handleNotificationsNavigation}>
              <Bell size={20} />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            </button>
            <button
              className="p-2 hover:bg-secondary-100 rounded-xl text-red-600"
              onClick={handleLogout}
              aria-label="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
        </header>

        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          className="p-6"
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
};

export default AdminLayout;
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import {
  LayoutDashboard, Receipt, Banknote, Building2, FileText, MessageSquare,
  LogOut, Menu, X, ChevronLeft, ChevronRight, Bell,
  Wallet,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import Button from '../common/Button';
import LanguageSwitcher from '../common/LanguageSwitcher';

const NAV = [
  { to: '/accountant/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/accountant/receipts',  labelKey: 'nav.receipts',  icon: Receipt },
  { to: '/accountant/payouts',   labelKey: 'nav.payouts',   icon: Banknote },
  { to: '/accountant/billing',   labelKey: 'nav.centerBilling', icon: Wallet },
  { to: '/accountant/centers',   labelKey: 'nav.centers',   icon: Building2 },
  { to: '/accountant/audit-log', labelKey: 'nav.auditLog',  icon: FileText },
  { to: '/accountant/messages',  labelKey: 'nav.messages',  icon: MessageSquare },
];

interface SidebarContentProps {
  mobile?: boolean;
  collapsed: boolean;
  initials: string;
  firstName?: string;
  lastName?: string;
  onCloseMobile: () => void;
  onToggleCollapsed: () => void;
  onLogout: () => void;
}

const SidebarContent = ({
  mobile = false,
  collapsed,
  initials,
  firstName,
  lastName,
  onCloseMobile,
  onToggleCollapsed,
  onLogout,
}: SidebarContentProps) => {
  const { t } = useTranslation('common');
  const { isRtl } = useLanguage();
  return (
  <div className="flex h-full min-h-0 flex-col">
    {/* Header */}
    <div className={cn('flex h-20 shrink-0 items-center border-b border-slate-200 px-4', collapsed && !mobile ? 'justify-center' : 'justify-between')}>
      {(!collapsed || mobile) && (
        <div>
          <p className="text-lg font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">Sudarad</p>
          <p className="text-xs text-slate-500">{t('layout.role.accountant')}</p>
        </div>
      )}
      {mobile ? (
        <Button variant="ghost" icon size="md" onClick={onCloseMobile} className="text-slate-500 hover:bg-slate-100"><X size={18} /></Button>
      ) : (
        <Button variant="ghost" icon size="md" onClick={onToggleCollapsed} className="text-slate-500 hover:bg-slate-100">
          {collapsed !== isRtl ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </Button>
      )}
    </div>

    {/* Profile */}
    <div className="shrink-0 border-b border-slate-200 px-4 py-4">
      <div className={cn('flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3', (collapsed && !mobile) && 'justify-center')}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-bold text-white">
          {initials}
        </div>
        {(!collapsed || mobile) && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{firstName} {lastName}</p>
            <p className="truncate text-xs text-slate-500">{t('layout.accountantTitle')}</p>
          </div>
        )}
      </div>
    </div>

    {/* Nav */}
    <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-1">
      {NAV.map(({ to, labelKey, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={() => mobile && onCloseMobile()}
          className={({ isActive }) => cn(
            'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
            isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            (collapsed && !mobile) && 'justify-center',
          )}
        >
          <Icon size={18} className="shrink-0" />
          {(!collapsed || mobile) && <span>{t(labelKey)}</span>}
        </NavLink>
      ))}
    </nav>

    {/* Logout */}
    <div className="shrink-0 border-t border-slate-200 p-3">
      <Button
        variant="ghost"
        onClick={onLogout}
        className={cn('w-full px-3 py-2.5 text-sm text-rose-600 hover:bg-rose-50', (collapsed && !mobile) ? 'justify-center' : 'justify-start')}
      >
        <LogOut size={18} />
        {(!collapsed || mobile) && <span>{t('layout.logout')}</span>}
      </Button>
    </div>
  </div>
  );
};

/**
 * Shell layout for the accountant role: collapsible desktop sidebar plus a
 * slide-in mobile drawer, both sharing `SidebarContent`, with an `<Outlet>`
 * for the active accountant page. The top bar's title is derived from the
 * current route rather than passed in, and RTL is handled by mirroring the
 * chevron direction and mobile drawer slide-in side based on `isRtl`.
 */
export default function AccountantLayout() {
  const { t } = useTranslation('common');
  const { isRtl } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Lock page scroll behind the mobile drawer so only the drawer's own nav scrolls.
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);


  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase();

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const sidebarProps = {
    collapsed,
    initials,
    firstName: user?.firstName,
    lastName: user?.lastName,
    onCloseMobile: () => setMobileOpen(false),
    onToggleCollapsed: () => setCollapsed(c => !c),
    onLogout: handleLogout,
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 80 : 260 }}
        style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100dvh - var(--email-verify-banner-h, 0px))' }}
        className="fixed start-0 z-50 hidden border-e border-slate-200 bg-slate-100 lg:flex lg:flex-col overflow-hidden"
      >
        <SidebarContent {...sidebarProps} />
      </motion.aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" onClick={() => setMobileOpen(false)} />
            <motion.aside initial={{ x: isRtl ? 280 : -280 }} animate={{ x: 0 }} exit={{ x: isRtl ? 280 : -280 }}
              style={{ top: 'var(--email-verify-banner-h, 0px)', height: 'calc(100dvh - var(--email-verify-banner-h, 0px))' }}
              className="fixed start-0 z-50 w-72 border-e border-slate-200 bg-slate-100 lg:hidden flex flex-col overflow-hidden">
              <SidebarContent mobile {...sidebarProps} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main */}
      <main className={cn('min-w-0 flex-1 min-h-screen transition-all duration-300', collapsed ? 'lg:ms-20' : 'lg:ms-[260px]')}>
        {/* Top bar */}
        <div
          className="sticky z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-slate-100 px-6"
          style={{ top: 'var(--email-verify-banner-h, 0px)' }}
        >
          <Button variant="ghost" icon size="md" onClick={() => setMobileOpen(true)} className="text-slate-500 hover:bg-slate-100 lg:hidden">
            <Menu size={20} />
          </Button>
          <h1 className="text-base font-semibold text-slate-800 capitalize">
            {location.pathname.startsWith('/notifications')
              ? t('layout.notificationsAria')
              : location.pathname.startsWith('/profile')
              ? t('nav.profile')
              : t(
                  NAV.find(n => location.pathname === n.to || location.pathname.startsWith(`${n.to}/`))?.labelKey ??
                    'layout.role.accountant'
                )}
          </h1>
          <div className="flex items-center gap-2">
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <Button variant="ghost" icon size="md" onClick={() => navigate('/notifications')} className="text-slate-500 hover:bg-slate-100">
              <Bell size={20} />
            </Button>
          </div>
        </div>
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

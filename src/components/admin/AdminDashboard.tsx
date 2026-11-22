import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { cn, getErrorMessage } from '../../lib/utils';
import {
  Users,
  Building2,
  Stethoscope,
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  Banknote,
  Shield,
  Zap,
  ChevronRight,
  UserPlus,
  X,
  Eye,
  EyeOff,
  MessageSquareWarning,
  Calculator,
  BarChart3,
  Bell,
} from 'lucide-react';
import api from '../../api/axios';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as authApi from '../../api/auth';
import { useAuth } from '../../hooks/useAuth';
import { isFullAdmin } from '../../lib/adminPermissions';
import type { MedicalCenter, Radiologist } from '../../types';
import Button from '../common/Button';
import { formatDate } from '../../lib/formatters';

interface DashboardStats {
  totalUsers: number;
  totalCenters: number;
  totalRadiologists: number;
  pendingCenters: number;
  pendingRadiologists: number;
  pendingPricing: number;
  activeStudies: number;
  systemHealth: 'healthy' | 'warning' | 'error';
}

interface Alarm {
  id: string;
  type: 'urgent' | 'warning' | 'info';
  message: string;
  time: string;
  actionKey: 'viewStudies' | 'review';
}

interface SubAdmin {
  id: string;
  adminRole: string;
  user: { id: string; email: string; firstName: string; lastName: string; isActive: boolean };
}

interface IssueReport {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  data: { reporterName?: string; reporterEmail?: string; reporterRole?: string; category?: string };
}

const ADMIN_ROLE_KEYS = ['SUPER_ADMIN', 'RAD_MANAGER', 'LIBRARY_MANAGER', 'REPORTS_VIEWER'] as const;

const SectionHeader: React.FC<{ icon: React.ReactNode; title: string; subtitle?: string; accent: string }> = ({ icon, title, subtitle, accent }) => (
  <div className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-s-4 ${accent}`}>
    <div className="shrink-0">{icon}</div>
    <div>
      <h2 className="text-sm font-bold text-secondary-900 uppercase tracking-wider">{title}</h2>
      {subtitle && <p className="text-xs text-secondary-500 mt-0.5">{subtitle}</p>}
    </div>
  </div>
);

/**
 * System-admin overview dashboard: platform-wide stats (users, centers,
 * radiologists, active studies, system health), an alarms feed for items
 * needing attention, sub-admin account management (create/toggle/deactivate
 * scoped admin roles via {@link ADMIN_ROLE_KEYS}), and incoming issue reports
 * from users. This is the landing page for `SYSTEM_ADMIN`/`SUPER_ADMIN` users.
 */
const AdminDashboard: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const navigate = useNavigate();
  const { user } = useAuth();
  const adminRole = user?.adminRole ?? null;
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alarms, setAlarms] = useState<Alarm[]>([]);

  // Sub-admins
  const [subAdmins, setSubAdmins] = useState<SubAdmin[]>([]);
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [adminForm, setAdminForm] = useState({ firstName: '', lastName: '', email: '', password: '', adminRole: 'RAD_MANAGER' });
  const [adminFormLoading, setAdminFormLoading] = useState(false);
  const [adminFormError, setAdminFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Accountant creation
  const [showAddAccountant, setShowAddAccountant] = useState(false);
  const [accountantForm, setAccountantForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [accountantLoading, setAccountantLoading] = useState(false);
  const [accountantError, setAccountantError] = useState('');

  // Issue reports
  const [issues, setIssues] = useState<IssueReport[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(false);

  const fetchSubAdmins = async () => {
    try {
      const res = await api.get('/admin/sub-admins');
      const d = res.data;
      setSubAdmins(Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []);
    } catch { /* non-critical */ }
  };

  const fetchIssues = async () => {
    setIssuesLoading(true);
    try {
      const res = await api.get('/admin/issues');
      const d = res.data;
      setIssues(Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []);
    } catch { /* non-critical */ } finally {
      setIssuesLoading(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormError('');
    setAdminFormLoading(true);
    try {
      await api.post('/admin/sub-admins', adminForm);
      setShowAddAdmin(false);
      setAdminForm({ firstName: '', lastName: '', email: '', password: '', adminRole: 'RAD_MANAGER' });
      fetchSubAdmins();
    } catch (err) {
      setAdminFormError(getErrorMessage(err, t('dashboard:admin.createAdminError')));
    } finally {
      setAdminFormLoading(false);
    }
  };

  const handleAddAccountant = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountantError('');
    setAccountantLoading(true);
    try {
      await authApi.register({ ...accountantForm, role: 'ACCOUNTANT' });
      setShowAddAccountant(false);
      setAccountantForm({ firstName: '', lastName: '', email: '', password: '' });
    } catch (err) {
      setAccountantError(getErrorMessage(err, t('dashboard:admin.createAccountantError')));
    } finally {
      setAccountantLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    const loadData = async () => {
      try {
        await fetchDashboardData(controller.signal);
        await fetchAlarms(controller.signal);
        fetchSubAdmins();
        fetchIssues();
      } catch (err) {
        if (!axios.isAxiosError(err) || err.code !== 'ERR_CANCELED') setError(t('dashboard:admin.loadError'));
      }
    };

    loadData();
    return () => controller.abort();
    // Intentionally mount-only: fetches initial dashboard data once and
    // aborts in-flight requests on unmount, not on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAlarms = async (signal?: AbortSignal) => {
    try {
      const response = await api.get('/watchdog/status', { signal });
      const data = response.data?.data || response.data;

      if (data) {
        const watchdogAlarms: Alarm[] = [];

        if (data?.approachingDeadline?.count > 0) {
          watchdogAlarms.push({
            id: 'deadline',
            type: 'warning',
            message: t('dashboard:admin.alarms.deadlineMessage', {
              count: data.approachingDeadline.count,
              threshold: data.approachingDeadline.threshold || t('dashboard:admin.alarms.defaultThreshold'),
            }),
            time: t('dashboard:admin.alarms.now'),
            actionKey: 'viewStudies',
          });
        }

        if (data?.overdue?.count > 0) {
          watchdogAlarms.push({
            id: 'overdue',
            type: 'urgent',
            message: t('dashboard:admin.alarms.overdueMessage', { count: data.overdue.count }),
            time: t('dashboard:admin.alarms.now'),
            actionKey: 'review',
          });
        }

        setAlarms(watchdogAlarms);
      }
    } catch (err) {
      if (!axios.isAxiosError(err) || err.code !== 'ERR_CANCELED') console.error('Failed to fetch alarms:', err);
    }
  };

  const fetchDashboardData = async (signal?: AbortSignal) => {
    try {
      setLoading(true);

      const [usersRes, centersRes, radiologistsRes, studiesRes] = await Promise.all([
        api.get('/users', { signal }),
        api.get('/centers', { signal }),
        api.get('/radiologists', { signal }),
        api.get('/studies?status=IN_PROGRESS', { signal }),
      ]);

      const usersData = usersRes.data?.data || usersRes.data || [];
      const centersData: MedicalCenter[] = centersRes.data?.data || centersRes.data || [];
      const radiologistsData: Radiologist[] = radiologistsRes.data?.data || radiologistsRes.data || [];
      const studiesData = studiesRes.data?.data || studiesRes.data || [];

      const pendingCenters = Array.isArray(centersData)
        ? centersData.filter((c) => !c.isVerified).length
        : 0;

      const pendingRadiologists = Array.isArray(radiologistsData)
        ? radiologistsData.filter((r) => !r.isVerified).length
        : 0;

      let pendingPricing = 0;
      try {
        const pricingRes = await api.get('/centers/pending-pricing', { signal });
        const pricingData = pricingRes.data?.data || pricingRes.data || [];
        pendingPricing = Array.isArray(pricingData) ? pricingData.length : 0;
      } catch (err) {
        if (!axios.isAxiosError(err) || err.code !== 'ERR_CANCELED') console.error('Failed to fetch pricing:', err);
      }

      setStats({
        totalUsers: Array.isArray(usersData) ? usersData.length : 0,
        totalCenters: Array.isArray(centersData) ? centersData.length : 0,
        totalRadiologists: Array.isArray(radiologistsData) ? radiologistsData.length : 0,
        pendingCenters,
        pendingRadiologists,
        pendingPricing,
        activeStudies: Array.isArray(studiesData) ? studiesData.length : 0,
        systemHealth: 'healthy',
      });

    } catch (err) {
      if (!axios.isAxiosError(err) || err.code !== 'ERR_CANCELED') {
        console.error('Failed to fetch dashboard data:', err);
        setError(t('dashboard:admin.loadError'));
      }
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: t('dashboard:admin.statCards.totalUsers.title'),
      value: stats?.totalUsers || 0,
      icon: Users,
      color: 'blue',
      change: t('dashboard:admin.statCards.totalUsers.change', { count: stats?.totalUsers || 0 }),
    },
    {
      title: t('dashboard:admin.statCards.medicalCenters.title'),
      value: stats?.totalCenters || 0,
      icon: Building2,
      color: 'indigo',
      change: t('dashboard:admin.statCards.medicalCenters.change', { count: stats?.pendingCenters || 0 }),
    },
    {
      title: t('dashboard:admin.statCards.radiologists.title'),
      value: stats?.totalRadiologists || 0,
      icon: Stethoscope,
      color: 'purple',
      change: t('dashboard:admin.statCards.radiologists.change', { count: stats?.pendingRadiologists || 0 }),
    },
    {
      title: t('dashboard:admin.statCards.activeStudies.title'),
      value: stats?.activeStudies || 0,
      icon: Activity,
      color: 'green',
      change: t('dashboard:admin.statCards.activeStudies.change', { count: stats?.activeStudies || 0 }),
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
        <p className="text-red-600">{error}</p>
        <Button variant="primary" onClick={() => fetchDashboardData()} className="mt-4">{t('dashboard:center.retry')}</Button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {/* Welcome Section */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('dashboard:admin.welcome.title')}</h1>
          <p className="text-secondary-500 mt-1">{t('dashboard:admin.welcome.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 px-3 py-2 bg-green-50 text-green-700 rounded-xl">
            <Shield size={18} />
            <span className="text-sm font-medium">{t('dashboard:admin.welcome.systemHealthy')}</span>
          </span>
        </div>
      </div>

      {/* Alarms Banner */}
      {alarms.length > 0 && (
        <div className="bg-linear-to-r from-amber-50 to-red-50 border-s-4 border-red-500 rounded-2xl p-4">
          <div className="flex items-center gap-4 overflow-x-auto pb-2">
            {alarms.map((alarm) => (
              <motion.div
                key={alarm.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-3 bg-slate-100 rounded-xl p-3 shadow-sm min-w-75"
              >
                {alarm.type === 'urgent' ? (
                  <AlertTriangle className="text-red-500 shrink-0" size={20} />
                ) : alarm.type === 'warning' ? (
                  <Clock className="text-amber-500 shrink-0" size={20} />
                ) : (
                  <CheckCircle className="text-green-500 shrink-0" size={20} />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-secondary-900 truncate">{alarm.message}</p>
                  <p className="text-xs text-secondary-500">{alarm.time}</p>
                </div>
                <Button
                  variant="link"
                  onClick={() => {
                    if (alarm.actionKey === 'viewStudies') {
                      navigate('/admin/studies');
                    } else if (alarm.actionKey === 'review') {
                      navigate('/admin/studies?status=overdue');
                    }
                  }}
                  className="text-blue-600 hover:text-blue-400 text-sm font-medium whitespace-nowrap"
                >
                  {t(`dashboard:admin.alarms.action.${alarm.actionKey}`)}
                </Button>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ── Platform Overview ── */}
      <SectionHeader
        icon={<BarChart3 size={18} className="text-blue-600" />}
        title={t('dashboard:admin.sections.platformOverview.title')}
        subtitle={t('dashboard:admin.sections.platformOverview.subtitle')}
        accent="border-blue-500 bg-blue-50/60"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="stat-card hover:shadow-lg transition-shadow"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={cn(
                  "p-3 rounded-xl",
                  `bg-${stat.color}-50 text-${stat.color}-600`
                )}>
                  <Icon size={24} />
                </div>
                <span className="text-sm text-secondary-500">{stat.change}</span>
              </div>
              <h3 className="text-2xl font-bold text-secondary-900">{stat.value}</h3>
              <p className="text-secondary-500 text-sm mt-1">{stat.title}</p>
            </motion.div>
          );
        })}
      </div>

      {/* ── Approvals & Infrastructure ── */}
      <SectionHeader
        icon={<Bell size={18} className="text-amber-600" />}
        title={t('dashboard:admin.sections.approvals.title')}
        subtitle={t('dashboard:admin.sections.approvals.subtitle')}
        accent="border-amber-500 bg-amber-50/60"
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending Approvals */}
        <div className="lg:col-span-2 card p-6">
          <h2 className="text-lg font-semibold text-secondary-900 mb-4">{t('dashboard:admin.pendingApprovals.title')}</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Building2 className="text-amber-600" size={20} />
                </div>
                <div>
                  <p className="font-medium">{t('dashboard:admin.pendingApprovals.centers.title')}</p>
                  <p className="text-sm text-secondary-500">{t('dashboard:admin.pendingApprovals.centers.waiting', { count: stats?.pendingCenters ?? 0 })}</p>
                </div>
              </div>
              <Button
                variant="link"
                onClick={() => navigate('/admin/centers?filter=pending')}
                className="text-blue-600 hover:text-blue-400 text-sm font-medium flex items-center gap-1"
              >
                {t('dashboard:admin.pendingApprovals.review')} <ChevronRight size={16} />
              </Button>
            </div>

            <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Stethoscope className="text-amber-600" size={20} />
                </div>
                <div>
                  <p className="font-medium">{t('dashboard:admin.pendingApprovals.radiologists.title')}</p>
                  <p className="text-sm text-secondary-500">{t('dashboard:admin.pendingApprovals.radiologists.waiting', { count: stats?.pendingRadiologists ?? 0 })}</p>
                </div>
              </div>
              <Button
                variant="link"
                onClick={() => navigate('/admin/radiologists?filter=pending')}
                className="text-blue-600 hover:text-blue-400 text-sm font-medium flex items-center gap-1"
              >
                {t('dashboard:admin.pendingApprovals.review')} <ChevronRight size={16} />
              </Button>
            </div>

            <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Banknote className="text-amber-600" size={20} />
                </div>
                <div>
                  <p className="font-medium">{t('dashboard:admin.pendingApprovals.pricing.title')}</p>
                  <p className="text-sm text-secondary-500">{t('dashboard:admin.pendingApprovals.pricing.waiting', { count: stats?.pendingPricing ?? 0 })}</p>
                </div>
              </div>
              <Button
                variant="link"
                onClick={() => navigate('/admin/pricing')}
                className="text-blue-600 hover:text-blue-400 text-sm font-medium flex items-center gap-1"
              >
                {t('dashboard:admin.pendingApprovals.review')} <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        </div>

        {/* Infrastructure Monitor */}
        <div className="card p-6 bg-linear-to-br from-[#0f172a] to-[#1e293b] text-white">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Zap className="text-yellow-400" size={20} />
            {t('dashboard:admin.infrastructure.title')}
          </h2>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-[#cbd5e1]">{t('dashboard:admin.infrastructure.database')}</span>
                <span className="text-xs text-green-400">● {t('dashboard:admin.infrastructure.operational')}</span>
              </div>
              <div className="h-2 bg-[#334155] rounded-full overflow-hidden">
                <div className="h-full w-3/4 bg-green-500 rounded-full"></div>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-[#cbd5e1]">{t('dashboard:admin.infrastructure.redisCache')}</span>
                <span className="text-xs text-green-400">● {t('dashboard:admin.infrastructure.operational')}</span>
              </div>
              <div className="h-2 bg-[#334155] rounded-full overflow-hidden">
                <div className="h-full w-4/5 bg-green-500 rounded-full"></div>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-[#cbd5e1]">{t('dashboard:admin.infrastructure.storage')}</span>
                <span className="text-xs text-amber-400">● {t('dashboard:admin.infrastructure.storageUsed')}</span>
              </div>
              <div className="h-2 bg-[#334155] rounded-full overflow-hidden">
                <div className="h-full w-[78%] bg-amber-500 rounded-full"></div>
              </div>
            </div>
            <div className="pt-4 mt-2 border-t border-[#334155]">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#cbd5e1]">{t('dashboard:admin.infrastructure.responseTime')}</span>
                <span className="text-green-400 font-mono">124ms</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-2">
                <span className="text-[#cbd5e1]">{t('dashboard:admin.infrastructure.uptime')}</span>
                <span className="text-green-400">99.98%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Quick Actions ── */}
      <SectionHeader
        icon={<Zap size={18} className="text-purple-500" />}
        title={t('dashboard:admin.sections.quickActions.title')}
        subtitle={t('dashboard:admin.sections.quickActions.subtitle')}
        accent="border-purple-500 bg-purple-50/60"
      />
      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button onClick={() => navigate('/admin/users')} className="p-4 bg-slate-100 border border-secondary-100 rounded-xl hover:shadow-md transition-all text-start">
          <p className="text-sm text-secondary-500">{t('dashboard:admin.quickAccess.label')}</p>
          <p className="font-medium text-secondary-900 mt-1">{t('dashboard:admin.quickAccess.userManagement')}</p>
        </button>
        <button onClick={() => navigate('/admin/centers')} className="p-4 bg-slate-100 border border-secondary-100 rounded-xl hover:shadow-md transition-all text-start">
          <p className="text-sm text-secondary-500">{t('dashboard:admin.quickAccess.label')}</p>
          <p className="font-medium text-secondary-900 mt-1">{t('dashboard:admin.quickAccess.centerManagement')}</p>
        </button>
        <button onClick={() => navigate('/admin/radiologists')} className="p-4 bg-slate-100 border border-secondary-100 rounded-xl hover:shadow-md transition-all text-start">
          <p className="text-sm text-secondary-500">{t('dashboard:admin.quickAccess.label')}</p>
          <p className="font-medium text-secondary-900 mt-1">{t('dashboard:admin.quickAccess.radiologistManagement')}</p>
        </button>
        <button onClick={() => navigate('/admin/audit-logs')} className="p-4 bg-slate-100 border border-secondary-100 rounded-xl hover:shadow-md transition-all text-start">
          <p className="text-sm text-secondary-500">{t('dashboard:admin.quickAccess.label')}</p>
          <p className="font-medium text-secondary-900 mt-1">{t('dashboard:admin.quickAccess.auditLogs')}</p>
        </button>
      </div>

      {/* ── Staff Management ── */}
      {isFullAdmin(user?.role, adminRole) && (<>
      <SectionHeader
        icon={<Shield size={18} className="text-indigo-600" />}
        title={t('dashboard:admin.sections.staffManagement.title')}
        subtitle={t('dashboard:admin.sections.staffManagement.subtitle')}
        accent="border-indigo-500 bg-indigo-50/60"
      />
      {/* Sub-Admin Management */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Shield size={20} className="text-indigo-600" />
            <h2 className="text-lg font-semibold text-secondary-900">{t('dashboard:admin.subAdmins.title')}</h2>
          </div>
          <Button
            variant="info"
            onClick={() => { setShowAddAdmin(true); setAdminFormError(''); }}
            className="gap-1.5 px-3 py-2"
          >
            <UserPlus size={15} />
            {t('dashboard:admin.subAdmins.addAdmin')}
          </Button>
        </div>

        {!Array.isArray(subAdmins) || subAdmins.length === 0 ? (
          <p className="text-sm text-secondary-400 text-center py-6">{t('dashboard:admin.subAdmins.empty')}</p>
        ) : (
          <>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100">
                  <th className="text-start py-2 px-3 text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('dashboard:admin.subAdmins.table.name')}</th>
                  <th className="text-start py-2 px-3 text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('dashboard:admin.subAdmins.table.email')}</th>
                  <th className="text-start py-2 px-3 text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('dashboard:admin.subAdmins.table.role')}</th>
                  <th className="text-start py-2 px-3 text-xs font-semibold text-secondary-500 uppercase tracking-wide">{t('dashboard:admin.subAdmins.table.status')}</th>
                </tr>
              </thead>
              <tbody>
                {subAdmins.map((sa) => (
                  <tr key={sa.id} className="border-b border-secondary-50 hover:bg-secondary-50 transition-colors">
                    <td className="py-3 px-3 font-medium text-secondary-900">{sa.user.firstName} {sa.user.lastName}</td>
                    <td className="py-3 px-3 text-secondary-600">{sa.user.email}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-medium">
                        {t(`dashboard:admin.roleLabels.${sa.adminRole}`, { defaultValue: sa.adminRole })}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={cn('px-2 py-0.5 rounded-lg text-xs font-medium', sa.user.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600')}>
                        {sa.user.isActive ? t('dashboard:admin.subAdmins.active') : t('dashboard:admin.subAdmins.inactive')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards — below sm, every column stays visible without horizontal scrolling */}
          <div className="divide-y divide-secondary-50 sm:hidden">
            {subAdmins.map((sa) => (
              <div key={sa.id} className="space-y-2 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate font-medium text-secondary-900">{sa.user.firstName} {sa.user.lastName}</p>
                  <span className={cn('shrink-0 rounded-lg px-2 py-0.5 text-xs font-medium', sa.user.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600')}>
                    {sa.user.isActive ? t('dashboard:admin.subAdmins.active') : t('dashboard:admin.subAdmins.inactive')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm text-secondary-600">{sa.user.email}</span>
                  <span className="shrink-0 rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                    {t(`dashboard:admin.roleLabels.${sa.adminRole}`, { defaultValue: sa.adminRole })}
                  </span>
                </div>
              </div>
            ))}
          </div>
          </>
        )}

        {/* Add Admin Modal */}
        <AnimatePresence>
          {showAddAdmin && (
            <>
              <motion.div
                key="backdrop"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm"
                onClick={() => setShowAddAdmin(false)}
              />
              <motion.div
                key="modal"
                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-md p-6">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="font-semibold text-secondary-900">{t('dashboard:admin.subAdmins.modal.title')}</h3>
                    <Button variant="link" onClick={() => setShowAddAdmin(false)} className="text-secondary-400 hover:text-secondary-600">
                      <X size={18} />
                    </Button>
                  </div>
                  <form onSubmit={handleAddAdmin} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="admin-first-name" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.firstName')}</label>
                        <input
                          id="admin-first-name"
                          required
                          value={adminForm.firstName}
                          onChange={(e) => setAdminForm((f) => ({ ...f, firstName: e.target.value }))}
                          className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-last-name" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.lastName')}</label>
                        <input
                          id="admin-last-name"
                          required
                          value={adminForm.lastName}
                          onChange={(e) => setAdminForm((f) => ({ ...f, lastName: e.target.value }))}
                          className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="admin-email" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.email')}</label>
                      <input
                        id="admin-email"
                        type="email"
                        required
                        value={adminForm.email}
                        onChange={(e) => setAdminForm((f) => ({ ...f, email: e.target.value }))}
                        className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-password" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.password')}</label>
                      <div className="relative">
                        <input
                          id="admin-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={adminForm.password}
                          onChange={(e) => setAdminForm((f) => ({ ...f, password: e.target.value }))}
                          className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 pe-10 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                        />
                        <Button variant="link" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? t('dashboard:admin.subAdmins.modal.hidePassword') : t('dashboard:admin.subAdmins.modal.showPassword')} className="absolute end-3 top-1/2 -translate-y-1/2 text-secondary-400">
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </Button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="admin-role" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.role')}</label>
                      <select
                        id="admin-role"
                        value={adminForm.adminRole}
                        onChange={(e) => setAdminForm((f) => ({ ...f, adminRole: e.target.value }))}
                        className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
                      >
                        {ADMIN_ROLE_KEYS.filter((k) => k !== 'SUPER_ADMIN').map((value) => (
                          <option key={value} value={value}>{t(`dashboard:admin.roleLabels.${value}`)}</option>
                        ))}
                      </select>
                    </div>
                    {adminFormError && <p className="text-xs text-red-600">{adminFormError}</p>}
                    <div className="flex gap-3 pt-1">
                      <Button type="button" variant="ghost" onClick={() => setShowAddAdmin(false)} className="flex-1 py-2.5 border border-secondary-200 text-secondary-700 text-sm hover:bg-secondary-50">
                        {t('common:actions.cancel')}
                      </Button>
                      <Button
                        type="submit"
                        variant="info"
                        disabled={adminFormLoading}
                        className="flex-1 py-2.5"
                      >
                        {adminFormLoading ? t('dashboard:admin.subAdmins.modal.creating') : t('dashboard:admin.subAdmins.modal.create')}
                      </Button>
                    </div>
                  </form>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* ── Accountant Accounts ── */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Calculator size={20} className="text-emerald-600" />
            <h2 className="text-lg font-semibold text-secondary-900">{t('dashboard:admin.accountants.title')}</h2>
          </div>
          <Button
            variant="success"
            onClick={() => { setShowAddAccountant(true); setAccountantError(''); }}
            className="gap-1.5 px-3 py-2"
          >
            <UserPlus size={15} /> {t('dashboard:admin.accountants.addAccountant')}
          </Button>
        </div>
        <p className="text-sm text-secondary-500">{t('dashboard:admin.accountants.description')}</p>

        {/* Add Accountant Modal */}
        <AnimatePresence>
          {showAddAccountant && (
            <>
              <motion.div key="acc-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm" onClick={() => setShowAddAccountant(false)} />
              <motion.div key="acc-modal" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={e => e.stopPropagation()}>
                <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-md p-6">
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-2">
                      <Calculator size={18} className="text-emerald-600" />
                      <h3 className="font-semibold text-secondary-900">{t('dashboard:admin.accountants.modal.title')}</h3>
                    </div>
                    <Button variant="link" onClick={() => setShowAddAccountant(false)} aria-label={t('common:actions.close')} className="text-secondary-400 hover:text-secondary-600"><X size={18} /></Button>
                  </div>
                  <form onSubmit={handleAddAccountant} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="accountant-first-name" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.firstName')}</label>
                        <input id="accountant-first-name" required value={accountantForm.firstName}
                          onChange={e => setAccountantForm(f => ({ ...f, firstName: e.target.value }))}
                          className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" />
                      </div>
                      <div>
                        <label htmlFor="accountant-last-name" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.lastName')}</label>
                        <input id="accountant-last-name" required value={accountantForm.lastName}
                          onChange={e => setAccountantForm(f => ({ ...f, lastName: e.target.value }))}
                          className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="accountant-email" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.email')}</label>
                      <input id="accountant-email" type="email" required value={accountantForm.email}
                        onChange={e => setAccountantForm(f => ({ ...f, email: e.target.value }))}
                        className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" />
                    </div>
                    <div>
                      <label htmlFor="accountant-password" className="block text-xs font-medium text-secondary-600 mb-1">{t('dashboard:admin.subAdmins.modal.password')}</label>
                      <input id="accountant-password" type="password" required minLength={8} value={accountantForm.password}
                        onChange={e => setAccountantForm(f => ({ ...f, password: e.target.value }))}
                        className="w-full text-sm border border-secondary-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-400" />
                    </div>
                    {accountantError && <p className="text-xs text-red-600">{accountantError}</p>}
                    <div className="flex gap-3 pt-1">
                      <Button type="button" variant="ghost" onClick={() => setShowAddAccountant(false)}
                        className="flex-1 py-2.5 border border-secondary-200 text-secondary-700 text-sm hover:bg-secondary-50">{t('common:actions.cancel')}</Button>
                      <Button type="submit" variant="success" disabled={accountantLoading}
                        className="flex-1 py-2.5">
                        {accountantLoading ? t('dashboard:admin.accountants.modal.creating') : t('dashboard:admin.accountants.modal.create')}
                      </Button>
                    </div>
                  </form>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
      </>)}

      {/* ── User Feedback ── */}
      <SectionHeader
        icon={<MessageSquareWarning size={18} className="text-rose-600" />}
        title={t('dashboard:admin.sections.userFeedback.title')}
        subtitle={t('dashboard:admin.sections.userFeedback.subtitle')}
        accent="border-rose-500 bg-rose-50/60"
      />

      {/* Issue Reports from Users */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <MessageSquareWarning size={20} className="text-rose-500" />
            <h2 className="text-lg font-semibold text-secondary-900">{t('dashboard:admin.issues.title')}</h2>
            {Array.isArray(issues) && issues.filter((i) => !i.isRead).length > 0 && (
              <span className="px-2 py-0.5 bg-rose-100 text-rose-700 text-xs font-semibold rounded-full">
                {t('dashboard:admin.issues.newCount', { count: issues.filter((i) => !i.isRead).length })}
              </span>
            )}
          </div>
          <Button variant="link" onClick={fetchIssues} className="text-xs text-secondary-400 hover:text-secondary-600">{t('dashboard:admin.issues.refresh')}</Button>
        </div>

        {issuesLoading ? (
          <div className="flex justify-center py-6"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-rose-500" /></div>
        ) : !Array.isArray(issues) || issues.length === 0 ? (
          <p className="text-sm text-secondary-400 text-center py-6">{t('dashboard:admin.issues.empty')}</p>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {issues.slice(0, 20).map((issue) => (
              <div key={issue.id} className={cn('rounded-xl p-4 border', issue.isRead ? 'bg-secondary-50 border-secondary-100' : 'bg-rose-50 border-rose-100')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {issue.data?.category && (
                        <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 border border-secondary-200 rounded-lg text-secondary-600">
                          {issue.data.category}
                        </span>
                      )}
                      {!issue.isRead && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                    </div>
                    <p className="font-medium text-secondary-900 text-sm mt-1">{issue.title}</p>
                    <p className="text-xs text-secondary-500 mt-0.5 line-clamp-2">{issue.message}</p>
                    <p className="text-xs text-secondary-400 mt-1">
                      {issue.data?.reporterName} · {issue.data?.reporterRole} · {formatDate(issue.createdAt)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default AdminDashboard;
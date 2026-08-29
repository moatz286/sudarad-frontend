import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Clock3,
  FileText,
  Upload,
  Users,
  Shield,
} from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import { useAuth } from '../../hooks/useAuth';
import api from '../../api/axios';
import { type Study } from '../../types';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import AppTour from '../common/AppTour';
import type { TourStep } from '../common/AppTour';
import Button from '../common/Button';
import { formatCurrency, dateFnsLocale } from '../../lib/formatters';

interface CenterStats {
  totalStudies: number;
  pendingStudies: number;
  completedStudies: number;
  totalSpent: number;
}

const DEFAULT_STATS: CenterStats = {
  totalStudies: 0,
  pendingStudies: 0,
  completedStudies: 0,
  totalSpent: 0,
};

/**
 * Landing dashboard for a medical center admin: recent studies, study
 * counts/spend stats, and an onboarding {@link AppTour}. Verification state
 * (via `useVerificationStatus`) gates whether upload/pricing actions are
 * shown as available or as a call to complete verification.
 */
const CenterDashboard: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [studies, setStudies] = useState<Study[]>([]);
  const [stats, setStats] = useState<CenterStats>(DEFAULT_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [centerId, setCenterId] = useState<string | null>(null);
  const { status, loading: statusLoading } = useVerificationStatus();

  // Step 1: resolve center ID
  useEffect(() => {
    const fetchCenterId = async () => {
      try {
        const response = await api.get('/centers/my-center');
        const center = response.data?.data || response.data;
        if (center?.id) setCenterId(center.id);
      } catch (err) {
        console.error('Failed to fetch center ID:', err);
        // If we can't get a center ID just show the empty dashboard
        setLoading(false);
      }
    };
    fetchCenterId();
  }, []);

  const fetchData = useCallback(async () => {
    if (!centerId) return;
    try {
      setLoading(true);
      setError('');

      const [studiesRes, statsRes] = await Promise.all([
        api.get(`/studies/center/${centerId}`),
        api.get(`/centers/statistics/${centerId}`),
      ]);

      const studiesData = studiesRes.data?.data || studiesRes.data || [];
      const statsData   = statsRes.data?.data  || statsRes.data  || {};

      setStudies(Array.isArray(studiesData) ? studiesData.slice(0, 5) : []);
      setStats({
        totalStudies:     statsData.totalStudies     ?? 0,
        pendingStudies:   statsData.pendingStudies   ?? 0,
        completedStudies: statsData.completedStudies ?? 0,
        totalSpent:       statsData.totalSpent       ?? 0,
      });
    } catch (fetchError) {
      console.error('Failed to fetch dashboard data:', fetchError);
      setError(t('dashboard:center.loadError'));
    } finally {
      setLoading(false);
    }
  }, [centerId, t]);

  // Step 2: fetch dashboard data once centerId is available
  useEffect(() => {
    if (centerId) {
      fetchData();
    }
  }, [centerId, fetchData]);

  const getStatusTone = (status: string) => {
    switch (status) {
      case 'PENDING':     return 'badge-warning';
      case 'CLAIMED':     return 'badge-info';
      case 'IN_PROGRESS': return 'badge-info';
      case 'COMPLETED':   return 'badge-success';
      case 'REBOUND':     return 'badge-error';
      default:            return 'badge-info';
    }
  };

  const statCards = useMemo(
    () => [
      {
        title: t('dashboard:center.statCards.totalStudies.title'),
        value: stats.totalStudies,
        icon: FileText,
        accent: 'bg-blue-50 text-blue-600',
        meta: t('dashboard:center.statCards.totalStudies.meta'),
      },
      {
        title: t('dashboard:center.statCards.pendingReviews.title'),
        value: stats.pendingStudies,
        icon: Clock3,
        accent: 'bg-amber-50 text-amber-600',
        meta: t('dashboard:center.statCards.pendingReviews.meta'),
      },
      {
        title: t('dashboard:center.statCards.completedReports.title'),
        value: stats.completedStudies,
        icon: CheckCircle2,
        accent: 'bg-green-50 text-green-600',
        meta: t('dashboard:center.statCards.completedReports.meta'),
      },
      {
        title: t('dashboard:center.statCards.totalSpend.title'),
        value: `${formatCurrency(stats.totalSpent)}`,
        icon: CircleDollarSign,
        accent: 'bg-purple-50 text-purple-600',
        meta: t('dashboard:center.statCards.totalSpend.meta'),
      },
    ],
    [stats, t]
  );

  const quickActions = [
    {
      title: t('dashboard:center.quickActions.upload.title'),
      description: t('dashboard:center.quickActions.upload.description'),
      icon: Upload,
      onClick: () => navigate('/center/upload'),
      requiresVerification: true,
    },
    {
      title: t('dashboard:center.quickActions.viewStudies.title'),
      description: t('dashboard:center.quickActions.viewStudies.description'),
      icon: Activity,
      onClick: () => navigate('/center/studies'),
      requiresVerification: false,
    },
    {
      title: t('dashboard:center.quickActions.radiologists.title'),
      description: t('dashboard:center.quickActions.radiologists.description'),
      icon: Users,
      onClick: () => navigate('/center/radiologists'),
      requiresVerification: true,
    },
  ];

  const centerTourSteps: TourStep[] = [
    { target: '[data-tour="welcome"]', title: t('dashboard:center.tour.welcome.title'), content: t('dashboard:center.tour.welcome.content'), placement: 'bottom' },
    { target: '[data-tour="stats"]', title: t('dashboard:center.tour.stats.title'), content: t('dashboard:center.tour.stats.content'), placement: 'bottom' },
    { target: '[data-tour="upload"]', title: t('dashboard:center.tour.upload.title'), content: t('dashboard:center.tour.upload.content'), placement: 'bottom' },
    { target: '[data-tour="studies"]', title: t('dashboard:center.tour.studies.title'), content: t('dashboard:center.tour.studies.content'), placement: 'top' },
    { target: '[data-tour="pricing"]', title: t('dashboard:center.tour.pricing.title'), content: t('dashboard:center.tour.pricing.content'), placement: 'right' },
  ];

  // ✅ FIX: Single loading guard — was checking !status.isVerified as well, which caused
  // the spinner to never show for verified centers while centerId was being fetched.
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
        <p className="text-red-600">{error}</p>
        <Button variant="secondary" onClick={fetchData} className="mt-3 text-sm">
          {t('dashboard:center.retry')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Verification Status Banner */}
      {!statusLoading && status && !status.isVerified && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-lg">
              <Clock className="text-amber-600" size={20} />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-amber-800">{t('dashboard:center.verificationBanner.title')}</h3>
              <p className="text-sm text-amber-700 mt-1">
                {t('dashboard:center.verificationBanner.description')}
              </p>
              <ul className="mt-2 space-y-1 text-sm text-amber-600 list-disc list-inside">
                <li>{t('dashboard:center.verificationBanner.cannotUpload')}</li>
                <li>{t('dashboard:center.verificationBanner.cannotManagePricing')}</li>
                <li>{t('dashboard:center.verificationBanner.cannotInviteRadiologists')}</li>
                <li>{t('dashboard:center.verificationBanner.canViewStudies')}</li>
              </ul>
              <p className="text-xs text-amber-500 mt-3">
                {t('dashboard:center.verificationBanner.contactSupport')}
              </p>
            </div>
          </div>
        </div>
      )}

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <div data-tour="welcome" className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-secondary-900">{t('dashboard:center.title')}</h1>
            <p className="text-secondary-500 mt-1">
              {t('dashboard:center.welcomeBack', { firstName: user?.firstName, lastName: user?.lastName })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 px-3 py-2 bg-blue-50 text-blue-700 rounded-xl">
              <Activity size={18} />
              <span className="text-sm font-medium truncate max-w-[10rem] sm:max-w-xs">
                {user?.medicalCenter?.name ?? t('dashboard:center.medicalCenterFallback')}
              </span>
            </span>
            {status?.isVerified ? (
              <span className="flex items-center gap-2 px-3 py-2 bg-green-50 text-green-700 rounded-xl">
                <Shield size={18} />
                <span className="text-sm font-medium">{t('dashboard:center.verified')}</span>
              </span>
            ) : (
              <span className="flex items-center gap-2 px-3 py-2 bg-amber-50 text-amber-700 rounded-xl">
                <Clock size={18} />
                <span className="text-sm font-medium">{t('dashboard:center.pendingVerification')}</span>
              </span>
            )}
          </div>
        </div>

        <div className="bg-linear-to-r from-blue-50 to-blue-100 border-s-4 border-blue-500 rounded-2xl p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-700">{t('dashboard:center.performanceSnapshot.label')}</p>
              <p className="text-secondary-700 mt-1">
                {t('dashboard:center.performanceSnapshot.description', {
                  pendingPhrase: t('dashboard:center.performanceSnapshot.pendingCount', { count: stats.pendingStudies }),
                  completedPhrase: t('dashboard:center.performanceSnapshot.completedCount', { count: stats.completedStudies }),
                })}
              </p>
            </div>
            <Button variant="primary"
              onClick={() => navigate('/center/studies')}
              className="inline-flex items-center gap-2 self-start"
            >
              {t('dashboard:center.performanceSnapshot.viewAll')}
              <ArrowRight size={16} />
            </Button>
          </div>
        </div>

        {/* Stat cards */}
        <div data-tour="stats" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {statCards.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08, duration: 0.4, ease: 'easeOut' }}
                whileHover={{ y: -3, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}
                className="stat-card cursor-default"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className={cn('p-3 rounded-xl', stat.accent)}>
                    <Icon size={24} />
                  </div>
                  <span className="text-xs text-secondary-500">{stat.meta}</span>
                </div>
                <h3 className="text-2xl font-bold text-secondary-900">{stat.value}</h3>
                <p className="text-secondary-500 text-sm mt-1">{stat.title}</p>
              </motion.div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Recent Studies table */}
          <div data-tour="studies" className="xl:col-span-2 card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-secondary-900">{t('dashboard:center.recentStudies.title')}</h2>
                <p className="text-sm text-secondary-500 mt-1">{t('dashboard:center.recentStudies.subtitle')}</p>
              </div>
              <Button variant="secondary"
                onClick={() => navigate('/center/studies')}
                className="inline-flex items-center gap-2"
              >
                {t('dashboard:center.recentStudies.viewAll')}
                <ArrowRight size={16} />
              </Button>
            </div>

            {/* Table — sm and up */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full">
                <thead>
                  <tr className="table-row">
                    <th className="table-header text-start px-4 py-3">{t('dashboard:center.recentStudies.table.studyId')}</th>
                    <th className="table-header text-start px-4 py-3">{t('dashboard:center.recentStudies.table.patient')}</th>
                    <th className="table-header text-start px-4 py-3">{t('dashboard:center.recentStudies.table.modality')}</th>
                    <th className="table-header text-start px-4 py-3">{t('dashboard:center.recentStudies.table.status')}</th>
                    <th className="table-header text-start px-4 py-3">{t('dashboard:center.recentStudies.table.deadline')}</th>
                    <th className="table-header text-start px-4 py-3">{t('dashboard:center.recentStudies.table.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {studies.length > 0 ? (
                    studies.map((study) => (
                      <tr key={study.id} className="table-row">
                        <td className="px-4 py-4 text-sm text-secondary-900">
                          <div className="max-w-44 truncate">{study.studyInstanceUID}</div>
                        </td>
                        <td className="px-4 py-4 text-sm text-secondary-700">{study.patientName}</td>
                        <td className="px-4 py-4 text-sm text-secondary-700">{study.modality}</td>
                        <td className="px-4 py-4">
                          <span className={cn(getStatusTone(study.status))}>
                            {t(`dashboard:center.studyStatus.${study.status}`, { defaultValue: study.status })}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-sm text-secondary-700">
                          {format(new Date(study.deadline), 'PPp', { locale: dateFnsLocale() })}
                        </td>
                        <td className="px-4 py-4">
                          <Button
                            variant="link"
                            onClick={() => navigate(`/center/studies/${study.id}`)}
                            className="text-blue-600 hover:text-blue-700 text-sm font-medium gap-1"
                          >
                            {t('dashboard:center.recentStudies.view')}
                            <ArrowRight size={14} />
                          </Button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-secondary-500">
                        {t('dashboard:center.recentStudies.empty')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Cards — below sm, every column stays visible without horizontal scrolling */}
            <div className="divide-y divide-secondary-50 sm:hidden">
              {studies.length > 0 ? (
                studies.map((study) => (
                  <div key={study.id} className="space-y-2 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-secondary-900">{study.patientName}</p>
                        <p className="truncate text-xs text-secondary-500">{study.studyInstanceUID}</p>
                      </div>
                      <span className={cn('shrink-0', getStatusTone(study.status))}>
                        {t(`dashboard:center.studyStatus.${study.status}`, { defaultValue: study.status })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-secondary-700">{study.modality}</span>
                      <Button
                        variant="link"
                        onClick={() => navigate(`/center/studies/${study.id}`)}
                        className="shrink-0 gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                      >
                        {t('dashboard:center.recentStudies.view')}
                        <ArrowRight size={14} />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                      <span>{format(new Date(study.deadline), 'PPp', { locale: dateFnsLocale() })}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center text-secondary-500">
                  {t('dashboard:center.recentStudies.empty')}
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div data-tour="upload" className="card p-6 bg-linear-to-br from-[#0f172a] to-[#1e293b] text-white">
            <h2 className="text-lg font-semibold mb-4">{t('dashboard:center.quickActions.title')}</h2>
            <div className="space-y-3">
              {quickActions.map((action) => {
                const Icon = action.icon;
                const isDisabled = action.requiresVerification && !status?.isVerified;
                return (
                  <button
                    key={action.title}
                    onClick={isDisabled ? undefined : action.onClick}
                    disabled={isDisabled}
                    className={cn(
                      'w-full p-4 rounded-xl transition-all text-start',
                      isDisabled
                        ? 'bg-white/5 border border-white/10 opacity-50 cursor-not-allowed'
                        : 'bg-white/5 hover:bg-white/10 border border-white/10'
                    )}
                    title={isDisabled ? t('dashboard:center.quickActions.verificationRequired') : ''}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'p-2 rounded-lg',
                          isDisabled ? 'bg-white/5 text-slate-500' : 'bg-white/10 text-blue-300'
                        )}
                      >
                        <Icon size={18} />
                      </div>
                      <div>
                        <p
                          className={cn(
                            'font-medium',
                            isDisabled ? 'text-slate-400' : 'text-white'
                          )}
                        >
                          {action.title}
                        </p>
                        <p
                          className={cn(
                            'text-sm mt-1',
                            isDisabled ? 'text-slate-500' : 'text-[#cbd5e1]'
                          )}
                        >
                          {action.description}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 mt-4 border-t border-[#334155] space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#cbd5e1]">{t('dashboard:center.panel.centerStatus')}</span>
                <span className={status?.isVerified ? 'text-green-400' : 'text-amber-400'}>
                  {status?.isVerified ? t('dashboard:center.verified') : t('dashboard:center.pendingVerification')}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#cbd5e1]">{t('dashboard:center.panel.pendingQueue')}</span>
                <span className="text-amber-400">{t('dashboard:center.panel.pendingQueueValue', { count: stats.pendingStudies })}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#cbd5e1]">{t('dashboard:center.panel.completedQueue')}</span>
                <span className="text-green-400">{t('dashboard:center.panel.completedQueueValue', { count: stats.completedStudies })}</span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Only auto-start the tour after onboarding is done */}
      <AppTour
        steps={centerTourSteps}
        tourKey="center-dashboard"
        autoStart={
          !!user?.onboardingComplete ||
          !!sessionStorage.getItem(`onboarding_dismissed_${user?.id}`)
        }
      />
    </div>
  );
};

export default CenterDashboard;
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';
import {
  Star,
  School,
  Stethoscope,
  Clock,
  Banknote,
  Award,
  FileText,
  Users,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import { getMyConsultations, respondToConsultation } from '../../api/collaboration';
import { useAuth } from '../../hooks/useAuth';
import * as radiologistsApi from '../../api/radiologists';
import type { PerformanceMetrics } from '../../api/radiologists';
import * as slotsApi from '../../api/slots';
import type { SlotUtilization } from '../../api/slots';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import AppTour from '../common/AppTour';
import type { TourStep } from '../common/AppTour';
import DoctorConsultInbox from './DoctorConsultInbox';
import type { Consultation } from '../../api/collaboration';
import { consultationRoute } from '../../lib/notificationRoute';
import Button from '../common/Button';
import { formatDate, formatDateTime, formatCurrency } from '../../lib/formatters';

interface Payout {
  id: string;
  createdAt: string;
  amount: number;
  status: string;
  referenceId?: string | null;
  study?: { modality?: string };
}

/** Zeroed-out metrics shown while `getPerformance` is loading, so the dashboard renders its full layout immediately instead of waiting on the fetch. */
const DEFAULT_METRICS: PerformanceMetrics = {
  totalReports: 0,
  completedReports: 0,
  completionRate: 0,
  averageRating: 0,
  totalEarnings: 0,
  currentTier: 'STARTING',
  availableSlots: 3,
};

const DEFAULT_UTILIZATION: SlotUtilization = {
  totalSlots: 3,
  usedSlots: 0,
  availableSlots: 3,
  utilizationRate: 0,
  activeStudies: [],
  completedToday: 0,
  tier: 'STARTING',
};

/**
 * Landing dashboard for a radiologist: performance metrics, slot
 * utilization/tier, recent payouts, pending peer-consultation requests (with
 * inline accept/respond), and the embedded {@link DoctorConsultInbox}, plus
 * an onboarding {@link AppTour}.
 */
const RadiologistDashboard: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [utilization, setUtilization] = useState<SlotUtilization | null>(null);
  const [loading, setLoading] = useState(true);
  const [myConsultations, setMyConsultations] = useState<Consultation[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const { status, loading: statusLoading } = useVerificationStatus();

  useEffect(() => {
    fetchDashboardData();
    loadMyConsultations();
  }, []);

  const loadMyConsultations = async () => {
    try {
      const data = await getMyConsultations({ as: 'consultant' });
      // Show all non-resolved consultations (pending and active)
      const active = (Array.isArray(data) ? data : []).filter((c) => !c.isResolved);
      setMyConsultations(active);
    } catch (err) {
      console.error('Failed to load consultations:', err);
    }
  };

  const handleAcceptConsultation = async (consultationId: string) => {
    setAcceptingId(consultationId);
    try {
      await respondToConsultation(consultationId, { response: 'Accepted', isResolved: false });
      await loadMyConsultations();
    } catch (err) {
      console.error('Failed to accept consultation:', err);
    } finally {
      setAcceptingId(null);
    }
  };

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [perfData, slotData] = await Promise.all([
        radiologistsApi.getPerformance(),
        slotsApi.getSlotUtilization(),
      ]);
      setMetrics(perfData || DEFAULT_METRICS);
      setUtilization(slotData || DEFAULT_UTILIZATION);
      // Load own payouts
      import('../../api/axios').then(({ default: api }) =>
        api.get('/radiologists/my-payouts')
          .then(r => setPayouts(r.data?.data ?? r.data ?? []))
          .catch(() => {})
      );
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      setMetrics(DEFAULT_METRICS);
      setUtilization(DEFAULT_UTILIZATION);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  const activeStudies = utilization?.activeStudies || [];

  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.4, ease: 'easeOut' as const } }),
  };

  const radTourSteps: TourStep[] = [
    { target: '[data-tour="rad-welcome"]', title: t('dashboard:radiologist.tour.welcome.title'), content: t('dashboard:radiologist.tour.welcome.content'), placement: 'bottom' },
    { target: '[data-tour="rad-metrics"]', title: t('dashboard:radiologist.tour.metrics.title'), content: t('dashboard:radiologist.tour.metrics.content'), placement: 'bottom' },
    { target: '[data-tour="rad-available"]', title: t('dashboard:radiologist.tour.available.title'), content: t('dashboard:radiologist.tour.available.content'), placement: 'bottom' },
    { target: '[data-tour="rad-slots"]', title: t('dashboard:radiologist.tour.slots.title'), content: t('dashboard:radiologist.tour.slots.content'), placement: 'left' },
    { target: '[data-tour="rad-consult"]', title: t('dashboard:radiologist.tour.consult.title'), content: t('dashboard:radiologist.tour.consult.content'), placement: 'top' },
  ];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {!statusLoading && !status.isVerified && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-lg">
              <Clock className="text-amber-600" size={20} />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-amber-800">{t('dashboard:radiologist.verificationBanner.title')}</h3>
              <p className="text-sm text-amber-700 mt-1">
                {t('dashboard:radiologist.verificationBanner.description')}
              </p>
              <ul className="mt-2 space-y-1 text-sm text-amber-600">
                <li>• {t('dashboard:radiologist.verificationBanner.cannotClaim')}</li>
                <li>• {t('dashboard:radiologist.verificationBanner.viewOnly')}</li>
                <li>• {t('dashboard:radiologist.verificationBanner.cannotSubmit')}</li>
              </ul>
              <p className="text-xs text-amber-500 mt-3">
                {t('dashboard:radiologist.verificationBanner.contactSupport')}
              </p>
            </div>
          </div>
        </div>
      )}

      <div data-tour="rad-welcome" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">
            {t('dashboard:radiologist.welcomeBack', { lastName: user?.lastName || t('dashboard:radiologist.defaultLastName') })}
          </h1>
          <p className="mt-1 text-secondary-500">
            {t('dashboard:radiologist.specialistTitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'badge',
              utilization?.tier === 'PERFORMANCE' ? 'badge-success' : 'badge-info'
            )}
          >
            <Award size={14} className="inline me-1" />
            {t('dashboard:radiologist.tierBadge', {
              tier: t(`dashboard:radiologist.tier.${utilization?.tier || 'STARTING'}`, { defaultValue: utilization?.tier || 'STARTING' }),
            })}
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div data-tour="rad-metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          {
            icon: <FileText className="text-blue-600" size={20} />,
            bg: 'bg-blue-100',
            label: t('dashboard:radiologist.stats.reports.label'),
            value: metrics?.totalReports || 0,
            sub: t('dashboard:radiologist.stats.reports.sub', { count: metrics?.completedReports || 0 }),
          },
          {
            icon: <Star className="text-amber-600" size={20} />,
            bg: 'bg-amber-100',
            label: t('dashboard:radiologist.stats.rating.label'),
            value: metrics?.averageRating?.toFixed(1) || '0',
            sub: '★',
          },
          {
            icon: <Clock className="text-purple-600" size={20} />,
            bg: 'bg-purple-100',
            label: t('dashboard:radiologist.stats.slots.label'),
            value: `${utilization?.availableSlots || 0}/${utilization?.totalSlots || 3}`,
            sub: t('dashboard:radiologist.stats.slots.sub'),
          },
          {
            icon: <Banknote className="text-green-600" size={20} />,
            bg: 'bg-green-100',
            label: t('dashboard:radiologist.stats.earnings.label'),
            value: `${formatCurrency(metrics?.totalEarnings || 0)}`,
            sub: t('dashboard:radiologist.stats.earnings.sub'),
          },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            custom={i}
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            whileHover={{ y: -3, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}
            className="stat-card cursor-default"
            {...(i === 2 ? { 'data-tour': 'rad-slots' } : {})}
          >
            <div className="flex items-center gap-3 mb-2">
              <div className={`p-2 ${card.bg} rounded-xl`}>{card.icon}</div>
              <span className="text-sm text-secondary-500">{card.label}</span>
            </div>
            <p className="text-3xl font-bold text-secondary-900">{card.value}</p>
            <p className="text-xs text-secondary-500">{card.sub}</p>
          </motion.div>
        ))}
      </div>

      {/* Active Studies */}
      <div data-tour="rad-available" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">{t('dashboard:radiologist.activeStudies.title')}</h2>
            <Button
              variant="link"
              onClick={() => navigate('/radiologist/my-studies')}
              className="text-sm text-blue-600 hover:text-blue-400"
            >
              {t('dashboard:radiologist.activeStudies.viewAll')}
            </Button>
          </div>

          {activeStudies.length === 0 ? (
            <div className="text-center py-8">
              <Stethoscope size={48} className="mx-auto mb-3 text-secondary-300" />
              <p className="text-secondary-500">{t('dashboard:radiologist.activeStudies.emptyTitle')}</p>
              <Button variant="primary"
                onClick={() => navigate('/radiologist/available')}
                className="mt-4 inline-block"
              >
                {t('dashboard:radiologist.browseAvailableStudies')}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {activeStudies.map((claim) => (
                <div key={claim.id} className="p-4 bg-secondary-50 rounded-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-secondary-900">
                        {claim.study?.patientName || t('dashboard:radiologist.activeStudies.unknownPatient')}
                      </p>
                      <p className="text-sm text-secondary-500">
                        {claim.study?.modality || t('dashboard:radiologist.activeStudies.unknownModality')}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-secondary-600">
                        {t('dashboard:radiologist.activeStudies.deadline')}{' '}
                        {claim.study?.deadline
                          ? formatDateTime(claim.study.deadline)
                          : t('dashboard:radiologist.activeStudies.deadlineNA')}
                      </p>
                    </div>
                    <Button variant="primary"
                      onClick={() => navigate(`/radiologist/studies/${claim.studyId}`)}
                      className="text-sm py-2"
                    >
                      {t('dashboard:radiologist.activeStudies.continue')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* Consultation Inbox (pending + active) */}
          {myConsultations.length > 0 && (
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                  <Users size={18} className="text-blue-600" />
                  {t('dashboard:radiologist.consultations.title')}
                </h2>
                <div className="flex items-center gap-1.5">
                  {myConsultations.filter((c) => !c.response).length > 0 && (
                    <span className="text-xs font-semibold bg-orange-100 text-orange-700 rounded-full px-2 py-0.5">
                      {t('dashboard:radiologist.consultations.pendingCount', { count: myConsultations.filter((c) => !c.response).length })}
                    </span>
                  )}
                  {myConsultations.filter((c) => c.response).length > 0 && (
                    <span className="text-xs font-semibold bg-green-100 text-green-700 rounded-full px-2 py-0.5">
                      {t('dashboard:radiologist.consultations.activeCount', { count: myConsultations.filter((c) => c.response).length })}
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-3">
                {myConsultations.map((c) => {
                  const accepted = !!c.response;
                  const requester = c.requestingRadiologist;
                  const firstName = requester?.user?.firstName || '';
                  const lastName = requester?.user?.lastName || '';
                  const initials = `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase() || t('dashboard:radiologist.consultations.initialsFallback');
                  return (
                    <div
                      key={c.id}
                      className={cn(
                        'rounded-2xl border shadow-sm overflow-hidden',
                        accepted ? 'border-blue-100 bg-slate-100' : 'border-orange-100 bg-slate-100'
                      )}
                    >
                      {/* Colored top accent bar */}
                      <div className={cn('h-1 w-full', accepted ? 'bg-blue-500' : 'bg-orange-400')} />

                      <div className="p-4">
                        {/* Header row: avatar + name + badge */}
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 rounded-full bg-linear-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm">
                            {initials}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-secondary-900 truncate">
                              {t('dashboard:radiologist.consultations.drName', { firstName, lastName })}
                            </p>
                            <p className="text-xs text-secondary-400 truncate">
                              {requester?.specialization?.join(', ') || t('dashboard:radiologist.consultations.specializationFallback')}
                            </p>
                          </div>
                          <span className={cn(
                            'shrink-0 text-[11px] font-semibold rounded-full px-2.5 py-0.5',
                            accepted
                              ? 'bg-blue-100 text-blue-300'
                              : 'bg-orange-100 text-orange-700'
                          )}>
                            {accepted ? t('dashboard:radiologist.consultations.statusActive') : t('dashboard:radiologist.consultations.statusPending')}
                          </span>
                        </div>

                        {/* Message preview */}
                        <p className="text-xs text-secondary-600 leading-relaxed mb-4 line-clamp-2 ps-13">
                          {c.message}
                        </p>

                        {/* Actions */}
                        <div className="flex items-center gap-2 ps-13">
                          {!accepted ? (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => handleAcceptConsultation(c.id)}
                              disabled={acceptingId === c.id}
                              className="gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                            >
                              <CheckCircle2 size={13} />
                              {acceptingId === c.id ? t('dashboard:radiologist.consultations.accepting') : t('dashboard:radiologist.consultations.accept')}
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => navigate(consultationRoute(c.id))}
                              className="gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                            >
                              <MessageSquare size={13} />
                              {t('dashboard:radiologist.consultations.openChat')}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => navigate(`${consultationRoute(c.id)}#case`)}
                            className="rounded-lg border border-secondary-200 hover:border-secondary-300 text-secondary-600"
                          >
                            {t('dashboard:radiologist.consultations.viewStudy')}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">{t('dashboard:radiologist.quickActions.title')}</h2>
            <div className="space-y-3">
              <Button variant="primary"
                onClick={() => navigate('/radiologist/available')}
                className="w-full flex items-center justify-center gap-2"
              >
                <Stethoscope size={16} />
                {t('dashboard:radiologist.browseAvailableStudies')}
              </Button>
              <Button variant="secondary"
                onClick={() => navigate('/radiologist/teaching')}
                className="w-full flex items-center justify-center gap-2"
              >
                <School size={16} />
                {t('dashboard:radiologist.quickActions.teachingLibrary')}
              </Button>
              <Button variant="secondary"
                onClick={() => navigate('/radiologist/profile')}
                className="w-full flex items-center justify-center gap-2"
              >
                <FileText size={16} />
                {t('dashboard:radiologist.quickActions.updateProfile')}
              </Button>
            </div>
          </div>

          {/* Performance Summary */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">{t('dashboard:radiologist.performance.title')}</h2>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-secondary-500">{t('dashboard:radiologist.performance.completionRate')}</span>
                  <span className="font-medium text-secondary-900">
                    {metrics?.completionRate?.toFixed(1) || 0}%
                  </span>
                </div>
                <div className="h-2 bg-secondary-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${metrics?.completionRate || 0}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-secondary-100">
                <span className="text-secondary-500">{t('dashboard:radiologist.performance.todaysCompletions')}</span>
                <span className="font-semibold text-secondary-900">
                  {utilization?.completedToday || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-secondary-500">{t('dashboard:radiologist.performance.slotUtilization')}</span>
                <span className="font-semibold text-secondary-900">
                  {utilization?.utilizationRate?.toFixed(0) || 0}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Doctor Consultation Inbox */}
      <motion.div
        data-tour="rad-consult"
        custom={6}
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        className="bg-slate-100 rounded-2xl shadow-sm border border-secondary-100 p-6"
      >
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 bg-blue-50 rounded-xl">
            <MessageSquare size={18} className="text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-secondary-900">{t('dashboard:radiologist.doctorConsultInbox.title')}</h3>
            <p className="text-xs text-secondary-400">{t('dashboard:radiologist.doctorConsultInbox.subtitle')}</p>
          </div>
        </div>
        <DoctorConsultInbox />
      </motion.div>

      {/* Payout History */}
      {payouts.length > 0 && (
        <motion.div custom={7} variants={cardVariants} initial="hidden" animate="visible"
          className="bg-slate-100 rounded-2xl shadow-sm border border-secondary-100 p-6">
          <h3 className="font-semibold text-secondary-900 mb-4">{t('dashboard:radiologist.paymentHistory.title')}</h3>
          {/* Table — sm and up */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="text-xs text-secondary-500 uppercase border-b border-secondary-100">
                <tr>
                  {[
                    t('dashboard:radiologist.paymentHistory.table.date'),
                    t('dashboard:radiologist.paymentHistory.table.amount'),
                    t('dashboard:radiologist.paymentHistory.table.status'),
                    t('dashboard:radiologist.paymentHistory.table.reference'),
                    t('dashboard:radiologist.paymentHistory.table.study'),
                  ].map(h =>
                    <th key={h} className="text-start pb-2 pe-4 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {payouts.slice(0, 10).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50">
                    <td className="py-2 pe-4 text-secondary-500">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="py-2 pe-4 font-mono font-semibold text-secondary-900">{formatCurrency(p.amount)}</td>
                    <td className="py-2 pe-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        p.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                        p.status === 'PENDING'   ? 'bg-amber-100 text-amber-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>{t(`dashboard:radiologist.paymentHistory.status.${p.status}`, { defaultValue: p.status })}</span>
                    </td>
                    <td className="py-2 pe-4 text-secondary-500 font-mono text-xs">{p.referenceId ?? '—'}</td>
                    <td className="py-2 text-secondary-500">{p.study?.modality ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards — below sm, every column stays visible without horizontal scrolling */}
          <div className="divide-y divide-secondary-50 sm:hidden">
            {payouts.slice(0, 10).map((p) => (
              <div key={p.id} className="space-y-2 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-mono font-semibold text-secondary-900">{formatCurrency(p.amount)}</p>
                    <p className="text-xs text-secondary-500">
                      {formatDate(p.createdAt)}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    p.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                    p.status === 'PENDING'   ? 'bg-amber-100 text-amber-700' :
                    'bg-slate-100 text-slate-600'
                  }`}>{t(`dashboard:radiologist.paymentHistory.status.${p.status}`, { defaultValue: p.status })}</span>
                </div>
                <div className="text-sm text-secondary-700">{p.study?.modality ?? '—'}</div>
                {p.referenceId && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                    <span className="font-mono">{p.referenceId}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </motion.div>
      )}

      <AppTour
        steps={radTourSteps}
        tourKey="rad-dashboard"
        autoStart={
          !!user?.onboardingComplete ||
          !!sessionStorage.getItem(`onboarding_dismissed_${user?.id}`)
        }
      />
    </motion.div>
  );
};

export default RadiologistDashboard;
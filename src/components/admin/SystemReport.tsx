import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import Button from '../common/Button';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  RefreshCw,
  Stethoscope,
  TrendingUp,
  Users,
  FileText,
  AlertCircle,
  Activity,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { getAppStats, getCentersReport, type AppStats, type CenterStat } from '../../api/admin';
import { format } from '../../lib/dateTime';
import { formatNumber, dateFnsLocale } from '../../lib/formatters';

const StatCard: React.FC<{
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color: string;
  delay?: number;
}> = ({ icon: Icon, label, value, sub, color, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay }}
    className="rounded-2xl bg-slate-100 border border-slate-200 p-5 shadow-sm"
  >
    <div className="flex items-center justify-between mb-3">
      <p className="text-sm text-slate-500 font-medium">{label}</p>
      <div className={cn('rounded-xl p-2', color)}>
        <Icon size={18} className="text-white" />
      </div>
    </div>
    <p className="text-2xl font-bold text-slate-900">{value}</p>
    {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
  </motion.div>
);

/** Platform-wide analytics report (studies, revenue, per-center breakdowns) for a selectable date range, with export/download support. */
const SystemReport: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const [stats, setStats] = useState<AppStats | null>(null);
  const [centers, setCenters] = useState<CenterStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      const [statsData, centersData] = await Promise.all([
        getAppStats(fromDate || undefined, toDate || undefined),
        getCentersReport(),
      ]);
      setStats(statsData);
      setCenters(Array.isArray(centersData) ? centersData : (centersData?.centers ?? []));
      setLastUpdated(new Date());
    } catch {
      setError(t('admin:systemReport.loadError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fromDate, toDate, t]);

  // Intentionally mount-only: fromDate/toDate start empty and are only
  // applied when the user clicks Refresh (fetchData(true) below), not
  // automatically as they're edited.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchData(); }, []);

  const handleExportCSV = () => {
    if (!stats) return;
    const rows = [
      [t('admin:systemReport.csv.metric'), t('admin:systemReport.csv.value')],
      [t('admin:systemReport.csv.totalStudies'), stats.studies.total],
      [t('admin:systemReport.csv.completedStudies'), stats.studies.completed],
      [t('admin:systemReport.csv.pendingStudies'), stats.studies.pending],
      [t('admin:systemReport.csv.totalRadiologists'), stats.radiologists.total],
      [t('admin:systemReport.csv.verifiedRadiologists'), stats.radiologists.verified],
      [t('admin:systemReport.csv.medicalCenters'), stats.centers.total],
      [t('admin:systemReport.csv.totalRevenue'), stats.revenue.total.toFixed(2)],
      [],
      [t('admin:systemReport.csv.modality'), t('admin:systemReport.csv.count')],
      ...(stats.studiesByModality?.map((m) => [m.modality, m.count]) ?? []),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sudarad-report-${format(new Date(), 'yyyy-MM-dd', { locale: dateFnsLocale() })}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
        <AlertCircle className="shrink-0 text-red-500" size={20} />
        <p className="text-red-700">{error}</p>
      </div>
    );
  }

  const completionRate = stats && stats.studies.total > 0
    ? ((stats.studies.completed / stats.studies.total) * 100).toFixed(1)
    : '0';
  const verificationRate = stats && stats.radiologists.total > 0
    ? ((stats.radiologists.verified / stats.radiologists.total) * 100).toFixed(1)
    : '0';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('admin:systemReport.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t('admin:systemReport.lastUpdated', { date: format(lastUpdated, 'MMM d, yyyy HH:mm', { locale: dateFnsLocale() }) })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            title={t('admin:systemReport.fromDateLabel')}
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            title={t('admin:systemReport.toDateLabel')}
          />
          <Button
            variant="ghost"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="gap-2 border border-slate-200 bg-slate-100 text-sm text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={15} className={cn(refreshing && 'animate-spin')} />
            {t('admin:systemReport.refresh')}
          </Button>
          <Button
            variant="primary"
            onClick={handleExportCSV}
            className="gap-2 text-sm"
          >
            <Download size={15} />
            {t('admin:systemReport.exportCsv')}
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={FileText}
          label={t('admin:systemReport.totalStudies')}
          value={stats?.studies.total ?? 0}
          sub={t('admin:systemReport.completionRateSub', { rate: completionRate })}
          color="bg-blue-500"
          delay={0}
        />
        <StatCard
          icon={CheckCircle2}
          label={t('admin:systemReport.completed')}
          value={stats?.studies.completed ?? 0}
          sub={t('admin:systemReport.pendingSub', { count: stats?.studies.pending ?? 0 })}
          color="bg-emerald-500"
          delay={0.05}
        />
        <StatCard
          icon={Stethoscope}
          label={t('admin:systemReport.radiologists')}
          value={stats?.radiologists.total ?? 0}
          sub={t('admin:systemReport.verifiedSub', { rate: verificationRate })}
          color="bg-violet-500"
          delay={0.1}
        />
        <StatCard
          icon={DollarSign}
          label={t('admin:systemReport.revenue')}
          value={formatNumber(stats?.revenue.total ?? 0, undefined, { maximumFractionDigits: 0 })}
          sub={t('admin:systemReport.totalPlatformRevenue')}
          color="bg-amber-500"
          delay={0.15}
        />
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-2xl bg-slate-100 border border-slate-200 p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-4">
            <Activity size={18} className="text-blue-600" />
            <h3 className="font-semibold text-slate-800">{t('admin:systemReport.studyStatus')}</h3>
          </div>
          <div className="space-y-3">
            {[
              { label: t('admin:systemReport.completedLabel'), value: stats?.studies.completed ?? 0, color: 'bg-emerald-500' },
              { label: t('admin:systemReport.pendingLabel'), value: stats?.studies.pending ?? 0, color: 'bg-amber-400' },
              {
                label: t('admin:systemReport.inProgress'),
                value: (stats?.studies.total ?? 0) - (stats?.studies.completed ?? 0) - (stats?.studies.pending ?? 0),
                color: 'bg-blue-500',
              },
            ].map((item) => {
              const pct = stats?.studies.total ? (item.value / stats.studies.total) * 100 : 0;
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600">{item.label}</span>
                    <span className="font-medium text-slate-800">{item.value}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className={cn('h-2 rounded-full transition-all', item.color)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="rounded-2xl bg-slate-100 border border-slate-200 p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={18} className="text-violet-600" />
            <h3 className="font-semibold text-slate-800">{t('admin:systemReport.studiesByModality')}</h3>
          </div>
          <div className="space-y-2">
            {(stats?.studiesByModality ?? []).slice(0, 6).map((m) => {
              const total = stats?.studies.total ?? 1;
              const pct = (m.count / total) * 100;
              return (
                <div key={m.modality}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600">{m.modality}</span>
                    <span className="font-medium text-slate-800">{m.count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100">
                    <div className="h-1.5 rounded-full bg-violet-500 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {(stats?.studiesByModality?.length ?? 0) === 0 && (
              <p className="text-sm text-slate-400">{t('admin:systemReport.noDataAvailable')}</p>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-2xl bg-slate-100 border border-slate-200 p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-4">
            <Users size={18} className="text-emerald-600" />
            <h3 className="font-semibold text-slate-800">{t('admin:systemReport.radiologistVerification')}</h3>
          </div>
          <div className="flex flex-col items-center justify-center h-32 gap-2">
            <div className="relative h-24 w-24">
              <svg viewBox="0 0 36 36" className="rotate-[-90deg]">
                <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--color-slate-200, #e2e8f0)" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15.9155" fill="none"
                  stroke="var(--color-emerald-500, #10b981)" strokeWidth="3"
                  strokeDasharray={`${verificationRate} ${100 - parseFloat(verificationRate)}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-bold text-slate-800">{verificationRate}%</span>
              </div>
            </div>
            <p className="text-sm text-slate-500">
              {t('admin:systemReport.verifiedOfTotal', { verified: stats?.radiologists.verified ?? 0, total: stats?.radiologists.total ?? 0 })}
            </p>
          </div>
        </motion.div>
      </div>

      {/* Centers Table */}
      {centers.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="rounded-2xl bg-slate-100 border border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="flex items-center gap-2 px-6 py-4 border-b border-slate-100">
            <Building2 size={18} className="text-blue-600" />
            <h3 className="font-semibold text-slate-800">{t('admin:systemReport.medicalCentersOverview')}</h3>
            <span className="ms-auto text-xs text-slate-400">{t('admin:systemReport.centersCount', { count: centers.length })}</span>
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="px-6 py-3 text-start font-medium text-slate-500">{t('admin:systemReport.centerColumn')}</th>
                  <th className="px-4 py-3 text-end font-medium text-slate-500">{t('admin:systemReport.totalStudiesColumn')}</th>
                  <th className="px-4 py-3 text-end font-medium text-slate-500">{t('admin:systemReport.completedColumn')}</th>
                  <th className="px-4 py-3 text-end font-medium text-slate-500">{t('admin:systemReport.pendingColumn')}</th>
                  <th className="px-4 py-3 text-end font-medium text-slate-500">{t('admin:systemReport.completionPercentColumn')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {centers.map((c) => {
                  const rate = c.totalStudies > 0 ? ((c.completedStudies / c.totalStudies) * 100).toFixed(0) : '0';
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3 font-medium text-slate-800">{c.name}</td>
                      <td className="px-4 py-3 text-end text-slate-600">{c.totalStudies}</td>
                      <td className="px-4 py-3 text-end text-emerald-600">{c.completedStudies}</td>
                      <td className="px-4 py-3 text-end text-amber-600">{c.pendingStudies}</td>
                      <td className="px-4 py-3 text-end">
                        <span className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-medium',
                          Number(rate) >= 80 ? 'bg-emerald-50 text-emerald-700'
                          : Number(rate) >= 50 ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                        )}>
                          {rate}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-slate-100 sm:hidden">
            {centers.map((c) => {
              const rate = c.totalStudies > 0 ? ((c.completedStudies / c.totalStudies) * 100).toFixed(0) : '0';
              return (
                <div key={c.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate font-medium text-slate-800">{c.name}</p>
                    <span className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                      Number(rate) >= 80 ? 'bg-emerald-50 text-emerald-700'
                      : Number(rate) >= 50 ? 'bg-amber-50 text-amber-700'
                      : 'bg-red-50 text-red-700'
                    )}>
                      {t('admin:systemReport.completionPercent', { rate })}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>{t('admin:systemReport.totalLabel')}: <span className="text-slate-700">{c.totalStudies}</span></span>
                    <span>{t('admin:systemReport.completedLabel')}: <span className="text-emerald-600">{c.completedStudies}</span></span>
                    <span>{t('admin:systemReport.pendingLabel')}: <span className="text-amber-600">{c.pendingStudies}</span></span>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Summary Footer */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="rounded-2xl bg-linear-to-r from-blue-600 to-blue-800 p-5 text-white"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <TrendingUp size={22} className="shrink-0" />
            <div>
              <p className="font-semibold">{t('admin:systemReport.platformHealth')}</p>
              <p className="text-sm text-white/70">
                {t('admin:systemReport.healthSummary', { completionRate, verificationRate })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Clock size={15} />
            <span className="text-white/70">{format(lastUpdated, 'MMM d, HH:mm', { locale: dateFnsLocale() })}</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default SystemReport;

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { DollarSign, TrendingUp, TrendingDown, Clock, CheckCircle2, Receipt, RefreshCw, BookOpen, Stethoscope, Landmark } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { accountantApi } from '../../api/accountant';
import type { AccountantDashboardStats } from '../../api/accountant';
import { toast } from 'react-toastify';
import Button from '../../components/common/Button';
import { formatNumber } from '../../lib/formatters';

const fmt = (n: number) => formatNumber(n, undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Revenue/payout/receipt summary dashboard for the accountant role, with a manually-applied (not live-as-typed) date range filter. */
export default function AccountantDashboard() {
  const { t } = useTranslation(['dashboard', 'common']);
  const [stats, setStats]   = useState<AccountantDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo]     = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await accountantApi.getDashboard({ from: from || undefined, to: to || undefined });
      setStats(data);
    } catch { toast.error(t('dashboard:accountant.loadError')); }
    finally { setLoading(false); }
  }, [from, to, t]);

  // Intentionally mount-only: from/to start empty and are only applied
  // when the user clicks Apply (load() below), not automatically as edited.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const cards = stats ? [
    { label: t('dashboard:accountant.cards.totalRevenue'),    value: `SDG ${fmt(stats.totalRevenue)}`,   icon: DollarSign,    color: 'from-blue-500 to-blue-800' },
    { label: t('dashboard:accountant.cards.platform', { percent: stats.platformPercent }), value: `SDG ${fmt(stats.platformShare)}`, icon: TrendingUp, color: 'from-purple-500 to-violet-600' },
    { label: t('dashboard:accountant.cards.doctorShare', { percent: stats.doctorsPercent }), value: `SDG ${fmt(stats.doctorsShare)}`,   icon: TrendingDown,  color: 'from-emerald-500 to-teal-600' },
    { label: t('dashboard:accountant.cards.totalPaidOut'),   value: `SDG ${fmt(stats.totalPaidOut)}`,   icon: CheckCircle2,  color: 'from-green-500 to-emerald-600' },
    { label: t('dashboard:accountant.cards.pendingPayouts'),  value: `SDG ${fmt(stats.pendingPayouts)}`, icon: Clock,         color: 'from-amber-500 to-orange-500' },
    { label: t('dashboard:accountant.cards.completedStudies'),value: stats.completedStudies.toString(),  icon: Receipt,       color: 'from-slate-600 to-slate-700' },
    // Platform-only income streams — rendered only when the backend reports them.
    ...(stats.totalPlatformIncome !== undefined ? [
      { label: t('dashboard:accountant.cards.librarySubscriptions', { count: stats.librarySubscriptionCount ?? 0 }), value: `SDG ${fmt(stats.librarySubscriptionRevenue ?? 0)}`, icon: BookOpen, color: 'from-indigo-500 to-indigo-700' },
      { label: t('dashboard:accountant.cards.secondOpinionFees', { count: stats.secondOpinionCount ?? 0 }), value: `SDG ${fmt(stats.secondOpinionRevenue ?? 0)}`, icon: Stethoscope, color: 'from-cyan-500 to-sky-700' },
      { label: t('dashboard:accountant.cards.totalPlatformIncome'), value: `SDG ${fmt(stats.totalPlatformIncome)}`, icon: Landmark, color: 'from-violet-600 to-purple-800' },
    ] : []),
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="accountant-dashboard-from" className="block text-xs font-medium text-slate-600 mb-1">{t('dashboard:accountant.dateFrom')}</label>
          <input id="accountant-dashboard-from" type="date" value={from} onChange={e => setFrom(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" />
        </div>
        <div>
          <label htmlFor="accountant-dashboard-to" className="block text-xs font-medium text-slate-600 mb-1">{t('dashboard:accountant.dateTo')}</label>
          <input id="accountant-dashboard-to" type="date" value={to} onChange={e => setTo(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" />
        </div>
        <Button variant="success" onClick={load} className="gap-2">
          <RefreshCw size={15} /> {t('dashboard:accountant.apply')}
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array(6).fill(0).map((_, i) => <div key={i} className="h-32 rounded-2xl bg-slate-100 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {cards.map((c, i) => (
            <motion.div key={c.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
              className="rounded-2xl p-5 text-white bg-gradient-to-br shadow-md" style={{ backgroundImage: `linear-gradient(135deg, var(--tw-gradient-stops))` }}>
              <div className={`bg-gradient-to-br ${c.color} rounded-2xl p-5 text-white shadow-md`}>
                <div className="flex items-center justify-between mb-3">
                  <c.icon size={22} className="opacity-80" />
                </div>
                <p className="text-2xl font-bold">{c.value}</p>
                <p className="text-sm opacity-80 mt-1">{c.label}</p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: t('dashboard:accountant.receiptStats.total'),    value: stats.receiptStats.total,    color: 'text-slate-700',   bg: 'bg-slate-50' },
            { label: t('dashboard:accountant.receiptStats.pending'),  value: stats.receiptStats.pending,  color: 'text-amber-700',   bg: 'bg-amber-50' },
            { label: t('dashboard:accountant.receiptStats.approved'), value: stats.receiptStats.approved, color: 'text-emerald-700', bg: 'bg-emerald-50' },
            { label: t('dashboard:accountant.receiptStats.rejected'), value: stats.receiptStats.rejected, color: 'text-rose-700',    bg: 'bg-rose-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-2xl p-4 text-center`}>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-slate-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

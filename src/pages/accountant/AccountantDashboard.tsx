import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { DollarSign, TrendingUp, TrendingDown, Clock, CheckCircle2, Receipt, RefreshCw } from 'lucide-react';
import { accountantApi } from '../../api/accountant';
import { toast } from 'react-toastify';

interface Stats {
  totalRevenue: number; platformShare: number; doctorsShare: number;
  platformPercent: number; totalPaidOut: number; pendingPayouts: number;
  completedStudies: number;
  receiptStats: { total: number; pending: number; approved: number; rejected: number };
}

const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function AccountantDashboard() {
  const [stats, setStats]   = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo]     = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await accountantApi.getDashboard({ from: from || undefined, to: to || undefined });
      setStats(data);
    } catch { toast.error('Failed to load dashboard'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const cards = stats ? [
    { label: 'Total Revenue',    value: `SDG ${fmt(stats.totalRevenue)}`,   icon: DollarSign,    color: 'from-blue-500 to-indigo-600' },
    { label: `Platform (${stats.platformPercent}%)`, value: `SDG ${fmt(stats.platformShare)}`, icon: TrendingUp, color: 'from-purple-500 to-violet-600' },
    { label: 'Doctor Share',     value: `SDG ${fmt(stats.doctorsShare)}`,   icon: TrendingDown,  color: 'from-emerald-500 to-teal-600' },
    { label: 'Total Paid Out',   value: `SDG ${fmt(stats.totalPaidOut)}`,   icon: CheckCircle2,  color: 'from-green-500 to-emerald-600' },
    { label: 'Pending Payouts',  value: `SDG ${fmt(stats.pendingPayouts)}`, icon: Clock,         color: 'from-amber-500 to-orange-500' },
    { label: 'Completed Studies',value: stats.completedStudies.toString(),  icon: Receipt,       color: 'from-slate-600 to-slate-700' },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="accountant-dashboard-from" className="block text-xs font-medium text-slate-600 mb-1">From</label>
          <input id="accountant-dashboard-from" type="date" value={from} onChange={e => setFrom(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" />
        </div>
        <div>
          <label htmlFor="accountant-dashboard-to" className="block text-xs font-medium text-slate-600 mb-1">To</label>
          <input id="accountant-dashboard-to" type="date" value={to} onChange={e => setTo(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" />
        </div>
        <button onClick={load} className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700">
          <RefreshCw size={15} /> Apply
        </button>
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
            { label: 'Total',    value: stats.receiptStats.total,    color: 'text-slate-700',   bg: 'bg-slate-50' },
            { label: 'Pending',  value: stats.receiptStats.pending,  color: 'text-amber-700',   bg: 'bg-amber-50' },
            { label: 'Approved', value: stats.receiptStats.approved, color: 'text-emerald-700', bg: 'bg-emerald-50' },
            { label: 'Rejected', value: stats.receiptStats.rejected, color: 'text-rose-700',    bg: 'bg-rose-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-2xl p-4 text-center`}>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-slate-500 mt-1">{s.label} Receipts</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

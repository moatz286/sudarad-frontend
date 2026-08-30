import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Ticket, AlertTriangle, Clock, Activity } from 'lucide-react';
import * as supportApi from '../../../api/support';
import { ticketPriorityBadge, slaStatusBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

// Fixed categorical order reused from the app's existing semantic accent
// palette (stat-card icons, badges) — never cycled.
const CHART_COLORS = {
  primary: 'var(--color-blue-500, #3b82f6)',
  success: 'var(--color-emerald-500, #10b981)',
  warning: 'var(--color-amber-500, #f59e0b)',
  danger: 'var(--color-rose-500, #f43f5e)',
};

type CenterHealth = Awaited<ReturnType<typeof supportApi.getAllCentersHealth>>[number];

/**
 * Landing page of the support desk: aggregate ticket/SLA stats with trend
 * and category charts, the latest unacknowledged system alerts, a preview of
 * recent tickets, and an at-a-glance summary of agent health across centers.
 */
const SupportDashboard: React.FC = () => {
  const { t } = useTranslation('support');
  const navigate = useNavigate();
  const [stats, setStats] = useState<supportApi.SupportStats | null>(null);
  const [alerts, setAlerts] = useState<supportApi.SystemAlert[]>([]);
  const [tickets, setTickets] = useState<supportApi.SupportTicket[]>([]);
  const [health, setHealth] = useState<CenterHealth[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supportApi.getStats(),
      supportApi.listAlerts(),
      supportApi.listTickets({ limit: 6 }),
      supportApi.getAllCentersHealth(),
    ]).then(([s, a, t, h]) => {
      setStats(s);
      setAlerts(a.slice(0, 6));
      setTickets(t.data);
      setHealth(h);
    }).finally(() => setLoading(false));
  }, []);

  if (loading || !stats) return <div className="p-8 text-center text-secondary-500">{t('supportDashboard.loading')}</div>;

  const allOnline = health.length > 0 && health.every((c) => c.status === 'ONLINE');
  const topCategories = stats.topCategories.map((c) => ({
    ...c,
    category: t(`newTicket.categories.${c.category}`, { defaultValue: c.category }),
  }));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <h1 className="text-xl font-semibold text-secondary-900">{t('supportDashboard.title')}</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400"><Ticket size={20} /></div>
          </div>
          <p className="text-2xl font-bold text-secondary-100">{stats.tickets.open}</p>
          <p className="text-secondary-500 text-sm">{t('supportDashboard.openTickets')}</p>
          <div className="flex gap-2 mt-2 text-xs">
            <span className="flex items-center gap-1 text-secondary-400"><span className="h-1.5 w-1.5 rounded-full bg-blue-400" /> {t('supportDashboard.inProgressCount', { count: stats.tickets.inProgress })}</span>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="stat-card">
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 w-fit mb-3"><Clock size={20} /></div>
          <p className="text-2xl font-bold text-secondary-100">{stats.slaComplianceRate.toFixed(0)}%</p>
          <p className="text-secondary-500 text-sm">{t('supportDashboard.slaCompliance')}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card">
          <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400 w-fit mb-3"><AlertTriangle size={20} /></div>
          <p className={cn('text-2xl font-bold', stats.tickets.slaBreached > 0 ? 'text-rose-400 animate-pulse' : 'text-secondary-100')}>{stats.tickets.slaBreached}</p>
          <p className="text-secondary-500 text-sm">{t('supportDashboard.slaBreached')}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="stat-card">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 w-fit mb-3"><Activity size={20} /></div>
          <p className="text-2xl font-bold text-secondary-100">{stats.avgResponseTimeHours.toFixed(1)}h</p>
          <p className="text-secondary-500 text-sm">{t('supportDashboard.avgResponseTime')}</p>
        </motion.div>
      </div>

      {/* Agent health overview */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-secondary-400 uppercase tracking-wide">{t('common:nav.agentHealth')}</h2>
        {allOnline && <div className="card p-3 bg-emerald-500/10 border-emerald-500/30 text-emerald-300 text-sm">{t('agentHealthMonitor.allCentersOnline')}</div>}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {health.map((c) => (
            <div key={c.centerId} onClick={() => navigate(`/admin/support/agent-health/${c.centerId}`)} className="card p-3 cursor-pointer hover:border-blue-500/50">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-secondary-200 truncate">{c.centerName}</p>
                <span className={cn('h-2 w-2 rounded-full shrink-0', c.status === 'ONLINE' ? 'bg-emerald-400' : c.status === 'DEGRADED' ? 'bg-amber-400' : 'bg-rose-400')} />
              </div>
              <p className="text-xs text-secondary-500">{timeAgo(c.lastSeen)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Open tickets */}
        <div className="card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-secondary-400 uppercase tracking-wide">{t('supportDashboard.openTickets')}</h2>
          <div className="space-y-2">
            {tickets.map((ticket) => (
              <div key={ticket.id} onClick={() => navigate(`/admin/support/tickets/${ticket.id}`)} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
                <div className="min-w-0">
                  <p className="text-sm text-secondary-200 truncate">{ticket.title}</p>
                  <p className="text-xs text-secondary-500">{ticket.center?.name ?? '—'} · {timeAgo(ticket.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={ticketPriorityBadge(ticket.priority)}>{t(`newTicket.priorities.${ticket.priority}.label`)}</span>
                  <span className={slaStatusBadge(ticket.slaStatus)}>{t(`tickets.slaStatuses.${ticket.slaStatus}`)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Alerts */}
        <div className="card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-secondary-400 uppercase tracking-wide">{t('systemAlerts.title')}</h2>
          <div className="space-y-2">
            {alerts.length === 0 && <p className="text-sm text-secondary-500">{t('supportDashboard.noAlerts')}</p>}
            {alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/50">
                <div className="min-w-0">
                  <p className="text-sm text-secondary-200 truncate">{a.title}</p>
                  <p className="text-xs text-secondary-500">{timeAgo(a.createdAt)}</p>
                </div>
                <Button variant="secondary" onClick={async () => { await supportApi.acknowledgeAlert(a.id); setAlerts((prev) => prev.filter((x) => x.id !== a.id)); }} className="text-xs py-1 px-2 shrink-0">
                  {t('systemAlerts.acknowledge')}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-4">
          <h2 className="text-sm font-semibold text-secondary-400 uppercase tracking-wide mb-3">{t('supportDashboard.ticketsTrend')}</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={stats.ticketsTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-slate-200, #1e2d45)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--color-slate-400, #64748b)' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-slate-400, #64748b)' }} />
              <Tooltip contentStyle={{ background: 'var(--color-slate-100, #111827)', border: '1px solid var(--color-slate-200, #1e2d45)', borderRadius: 12 }} />
              <Line type="monotone" dataKey="count" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-4">
          <h2 className="text-sm font-semibold text-secondary-400 uppercase tracking-wide mb-3">{t('supportDashboard.topCategories')}</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={topCategories} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-slate-200, #1e2d45)" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-slate-400, #64748b)' }} />
              <YAxis type="category" dataKey="category" width={110} tick={{ fontSize: 11, fill: 'var(--color-slate-400, #64748b)' }} />
              <Tooltip contentStyle={{ background: 'var(--color-slate-100, #111827)', border: '1px solid var(--color-slate-200, #1e2d45)', borderRadius: 12 }} />
              <Bar dataKey="count" fill={CHART_COLORS.primary} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
};

export default SupportDashboard;

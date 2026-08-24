import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import { Activity, ArrowLeft } from 'lucide-react';
import * as supportApi from '../../../api/support';
import { agentStatusBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';
import { formatDateTime } from '../../../lib/formatters';

type CenterHealth = Awaited<ReturnType<typeof supportApi.getAllCentersHealth>>[number];

const AgentHealthMonitor: React.FC = () => {
  const { centerId } = useParams<{ centerId?: string }>();
  const navigate = useNavigate();
  const [centers, setCenters] = useState<CenterHealth[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof supportApi.getCenterHealth>> | null>(null);
  const [prevCenterId, setPrevCenterId] = useState(centerId);

  useEffect(() => {
    supportApi.getAllCentersHealth().then(setCenters).finally(() => setLoading(false));
  }, []);

  // Reset stale detail synchronously when the route's centerId changes,
  // instead of from inside the fetch effect below.
  if (centerId !== prevCenterId) {
    setPrevCenterId(centerId);
    setDetail(null);
  }

  useEffect(() => {
    if (!centerId) return;
    supportApi.getCenterHealth(centerId).then(setDetail);
  }, [centerId]);

  const allOnline = centers.length > 0 && centers.every((c) => c.status === 'ONLINE');

  if (centerId) {
    const center = centers.find((c) => c.centerId === centerId);
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <Button variant="link" onClick={() => navigate('/admin/support/agent-health')} className="gap-1 text-sm text-secondary-400 hover:text-secondary-200">
          <ArrowLeft size={16} /> Back to all centers
        </Button>
        <h1 className="text-xl font-semibold text-secondary-900">{center?.centerName ?? 'Center'} — Agent Health</h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="stat-card">
            <p className="text-secondary-400 text-sm">24h uptime</p>
            <p className="text-2xl font-bold text-secondary-100">{detail ? detail.uptimePercentage.toFixed(1) : '—'}%</p>
          </div>
          <div className="stat-card">
            <p className="text-secondary-400 text-sm">Current status</p>
            <span className={agentStatusBadge(center?.status ?? null)}>{center?.status ?? 'UNKNOWN'}</span>
          </div>
          <div className="stat-card">
            <p className="text-secondary-400 text-sm">Unlinked studies</p>
            <p className="text-2xl font-bold text-secondary-100">{center?.unlinked ?? 0}</p>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead><tr className="table-header">
              <th className="px-4 py-3 text-start">Checked At</th>
              <th className="px-4 py-3 text-start">Status</th>
              <th className="px-4 py-3 text-start">Version</th>
              <th className="px-4 py-3 text-start">Queue</th>
              <th className="px-4 py-3 text-start">Unlinked</th>
            </tr></thead>
            <tbody>
              {(detail?.logs ?? []).slice(-20).reverse().map((log) => (
                <tr key={log.id} className="table-row">
                  <td className="px-4 py-3 text-secondary-400">{formatDateTime(log.checkedAt)}</td>
                  <td className="px-4 py-3"><span className={agentStatusBadge(log.status)}>{log.status}</span></td>
                  <td className="px-4 py-3 text-secondary-400">{log.agentVersion}</td>
                  <td className="px-4 py-3 text-secondary-400">
                    {log.queue?.pending ?? 0} pending / {log.queue?.uploading ?? 0} uploading / {log.queue?.failed ?? 0} failed
                  </td>
                  <td className="px-4 py-3 text-secondary-400">{log.unlinked}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          <div className="divide-y divide-secondary-800 sm:hidden">
            {(detail?.logs ?? []).slice(-20).reverse().map((log) => (
              <div key={log.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="truncate text-sm text-secondary-200">{formatDateTime(log.checkedAt)}</p>
                  <span className={`shrink-0 ${agentStatusBadge(log.status)}`}>{log.status}</span>
                </div>
                <div className="text-xs text-secondary-400">
                  {log.queue?.pending ?? 0} pending / {log.queue?.uploading ?? 0} uploading / {log.queue?.failed ?? 0} failed
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                  <span>Version: {log.agentVersion}</span>
                  <span>Unlinked: {log.unlinked}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <h1 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
        <Activity size={22} className="text-blue-500" /> Agent Health
      </h1>

      {allOnline && (
        <div className="card p-4 bg-emerald-500/10 border-emerald-500/30 text-emerald-300 text-sm font-medium">
          ✓ All centers online
        </div>
      )}

      {loading && <p className="text-secondary-500">Loading…</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {centers.map((c) => (
          <div key={c.centerId} onClick={() => navigate(`/admin/support/agent-health/${c.centerId}`)} className="card p-4 space-y-2 cursor-pointer hover:border-blue-500/50">
            <div className="flex items-center justify-between">
              <p className="font-medium text-secondary-100 text-sm">{c.centerName}</p>
              <span className={cn('h-2.5 w-2.5 rounded-full', c.status === 'ONLINE' ? 'bg-emerald-400 animate-pulse' : c.status === 'DEGRADED' ? 'bg-amber-400' : 'bg-rose-400')} />
            </div>
            <p className="text-xs text-secondary-500">
              {c.status === 'OFFLINE' ? `OFFLINE — ${timeAgo(c.lastSeen)}` : `Last seen ${timeAgo(c.lastSeen)}`}
            </p>
            <div className="flex gap-3 text-xs text-secondary-400">
              <span>Pending: {c.queue?.pending ?? 0}</span>
              <span>Failed: {c.queue?.failed ?? 0}</span>
            </div>
            <p className="text-xs text-secondary-500">Unlinked: {c.unlinked}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export default AgentHealthMonitor;

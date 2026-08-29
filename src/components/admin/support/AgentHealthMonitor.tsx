import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Activity, ArrowLeft } from 'lucide-react';
import * as supportApi from '../../../api/support';
import { agentStatusBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';
import { formatDateTime } from '../../../lib/formatters';

type CenterHealth = Awaited<ReturnType<typeof supportApi.getAllCentersHealth>>[number];

const agentStatusKey = (status: string | null | undefined) =>
  status && ['ONLINE', 'DEGRADED', 'OFFLINE'].includes(status) ? status : 'UNKNOWN';

/**
 * Ops view of every center's on-site upload agent status. Doubles as both
 * the "all centers" grid and, when `centerId` is present in the route, a
 * drill-down into one center's health history — same component, switched by
 * route param rather than a separate detail component. Resets stale
 * `detail` state synchronously (not inside the fetch effect) when
 * `centerId` changes, so a center's old data never flashes while the new
 * fetch is in flight.
 */
const AgentHealthMonitor: React.FC = () => {
  const { t } = useTranslation('support');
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
          <ArrowLeft size={16} /> {t('agentHealthMonitor.backToAllCenters')}
        </Button>
        <h1 className="text-xl font-semibold text-secondary-900">{t('agentHealthMonitor.centerHeading', { name: center?.centerName ?? t('agentHealthMonitor.defaultCenterName') })}</h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="stat-card">
            <p className="text-secondary-400 text-sm">{t('agentHealthMonitor.uptimeLabel')}</p>
            <p className="text-2xl font-bold text-secondary-100">{detail ? detail.uptimePercentage.toFixed(1) : '—'}%</p>
          </div>
          <div className="stat-card">
            <p className="text-secondary-400 text-sm">{t('agentHealthMonitor.currentStatusLabel')}</p>
            <span className={agentStatusBadge(center?.status ?? null)}>{t(`agentHealthMonitor.statuses.${agentStatusKey(center?.status)}`)}</span>
          </div>
          <div className="stat-card">
            <p className="text-secondary-400 text-sm">{t('agentHealthMonitor.unlinkedStudiesLabel')}</p>
            <p className="text-2xl font-bold text-secondary-100">{center?.unlinked ?? 0}</p>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead><tr className="table-header">
              <th className="px-4 py-3 text-start">{t('agentHealthMonitor.table.checkedAt')}</th>
              <th className="px-4 py-3 text-start">{t('agentHealthMonitor.table.status')}</th>
              <th className="px-4 py-3 text-start">{t('agentHealthMonitor.table.version')}</th>
              <th className="px-4 py-3 text-start">{t('agentHealthMonitor.table.queue')}</th>
              <th className="px-4 py-3 text-start">{t('agentHealthMonitor.table.unlinked')}</th>
            </tr></thead>
            <tbody>
              {(detail?.logs ?? []).slice(-20).reverse().map((log) => (
                <tr key={log.id} className="table-row">
                  <td className="px-4 py-3 text-secondary-400">{formatDateTime(log.checkedAt)}</td>
                  <td className="px-4 py-3"><span className={agentStatusBadge(log.status)}>{t(`agentHealthMonitor.statuses.${agentStatusKey(log.status)}`)}</span></td>
                  <td className="px-4 py-3 text-secondary-400">{log.agentVersion}</td>
                  <td className="px-4 py-3 text-secondary-400">
                    {t('agentHealthMonitor.queueSummary', { pending: log.queue?.pending ?? 0, uploading: log.queue?.uploading ?? 0, failed: log.queue?.failed ?? 0 })}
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
                  <span className={`shrink-0 ${agentStatusBadge(log.status)}`}>{t(`agentHealthMonitor.statuses.${agentStatusKey(log.status)}`)}</span>
                </div>
                <div className="text-xs text-secondary-400">
                  {t('agentHealthMonitor.queueSummary', { pending: log.queue?.pending ?? 0, uploading: log.queue?.uploading ?? 0, failed: log.queue?.failed ?? 0 })}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                  <span>{t('agentHealthMonitor.versionLabel', { version: log.agentVersion })}</span>
                  <span>{t('agentHealthMonitor.unlinkedCountLabel', { count: log.unlinked })}</span>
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
        <Activity size={22} className="text-blue-500" /> {t('agentHealthMonitor.title')}
      </h1>

      {allOnline && (
        <div className="card p-4 bg-emerald-500/10 border-emerald-500/30 text-emerald-300 text-sm font-medium">
          {t('agentHealthMonitor.allCentersOnline')}
        </div>
      )}

      {loading && <p className="text-secondary-500">{t('helpCenter.loading')}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {centers.map((c) => (
          <div key={c.centerId} onClick={() => navigate(`/admin/support/agent-health/${c.centerId}`)} className="card p-4 space-y-2 cursor-pointer hover:border-blue-500/50">
            <div className="flex items-center justify-between">
              <p className="font-medium text-secondary-100 text-sm">{c.centerName}</p>
              <span className={cn('h-2.5 w-2.5 rounded-full', c.status === 'ONLINE' ? 'bg-emerald-400 animate-pulse' : c.status === 'DEGRADED' ? 'bg-amber-400' : 'bg-rose-400')} />
            </div>
            <p className="text-xs text-secondary-500">
              {c.status === 'OFFLINE' ? t('agentHealthMonitor.offlineSinceLabel', { time: timeAgo(c.lastSeen) }) : t('agentHealthMonitor.lastSeenLabel', { time: timeAgo(c.lastSeen) })}
            </p>
            <div className="flex gap-3 text-xs text-secondary-400">
              <span>{t('agentHealthMonitor.pendingCountLabel', { count: c.queue?.pending ?? 0 })}</span>
              <span>{t('agentHealthMonitor.failedCountLabel', { count: c.queue?.failed ?? 0 })}</span>
            </div>
            <p className="text-xs text-secondary-500">{t('agentHealthMonitor.unlinkedCountLabel', { count: c.unlinked })}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export default AgentHealthMonitor;

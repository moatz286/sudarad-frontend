import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Check } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { SystemAlert } from '../../../api/support';
import { alertSeverityBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

/** Feed of system alerts (e.g. an agent gone offline), filterable by severity, with an acknowledge action; polls every 60s for new alerts. */
const SystemAlerts: React.FC = () => {
  const { t } = useTranslation('support');
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [severity, setSeverity] = useState('');

  const load = () => {
    supportApi.listAlerts({ severity: severity || undefined }).then(setAlerts).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 60_000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [severity]);

  const acknowledge = async (id: string) => {
    await supportApi.acknowledgeAlert(id);
    load();
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
          <AlertTriangle size={22} className="text-amber-500" /> {t('systemAlerts.title')}
        </h1>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50 text-secondary-900">
          <option value="">{t('systemAlerts.allSeverities')}</option>
          <option value="CRITICAL">{t('systemAlerts.severities.CRITICAL')}</option>
          <option value="WARNING">{t('systemAlerts.severities.WARNING')}</option>
          <option value="INFO">{t('systemAlerts.severities.INFO')}</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm">
          <thead><tr className="table-header">
            <th className="px-4 py-3 text-start">{t('systemAlerts.table.type')}</th>
            <th className="px-4 py-3 text-start">{t('systemAlerts.table.severity')}</th>
            <th className="px-4 py-3 text-start">{t('systemAlerts.table.center')}</th>
            <th className="px-4 py-3 text-start">{t('systemAlerts.table.message')}</th>
            <th className="px-4 py-3 text-start">{t('systemAlerts.table.created')}</th>
            <th className="px-4 py-3 text-start">{t('systemAlerts.table.actions')}</th>
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="px-4 py-8 text-center text-secondary-500">{t('helpCenter.loading')}</td></tr>}
            {!loading && alerts.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-secondary-500">{t('systemAlerts.noAlerts')}</td></tr>}
            {!loading && alerts.map((a) => (
              <tr key={a.id} className={cn('table-row', !a.acknowledged && 'bg-rose-500/5')}>
                <td className="px-4 py-3 text-secondary-300">{a.type.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3"><span className={alertSeverityBadge(a.severity)}>{t(`systemAlerts.severities.${a.severity}`, { defaultValue: a.severity })}</span></td>
                <td className="px-4 py-3 text-secondary-400">{a.center?.name ?? '—'}</td>
                <td className="px-4 py-3 text-secondary-200 max-w-md">
                  <p className="font-medium">{a.title}</p>
                  <p className="text-xs text-secondary-500">{a.message}</p>
                </td>
                <td className="px-4 py-3 text-secondary-500">{timeAgo(a.createdAt)}</td>
                <td className="px-4 py-3">
                  {!a.acknowledged && (
                    <Button variant="secondary" onClick={() => acknowledge(a.id)} className="flex items-center gap-1 text-xs py-1.5">
                      <Check size={12} /> {t('systemAlerts.acknowledge')}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        <div className="divide-y divide-secondary-800 sm:hidden">
          {loading && <div className="px-4 py-8 text-center text-secondary-500">{t('helpCenter.loading')}</div>}
          {!loading && alerts.length === 0 && <div className="px-4 py-8 text-center text-secondary-500">{t('systemAlerts.noAlerts')}</div>}
          {!loading && alerts.map((a) => (
            <div key={a.id} className={cn('space-y-2 p-4', !a.acknowledged && 'bg-rose-500/5')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-secondary-200">{a.title}</p>
                  <p className="text-xs text-secondary-500">{a.type.replace(/_/g, ' ')}</p>
                </div>
                <span className={`shrink-0 ${alertSeverityBadge(a.severity)}`}>{t(`systemAlerts.severities.${a.severity}`, { defaultValue: a.severity })}</span>
              </div>
              <p className="text-sm text-secondary-400">{a.message}</p>
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-secondary-500">
                  <span>{a.center?.name ?? '—'}</span>
                  <span>{timeAgo(a.createdAt)}</span>
                </div>
                {!a.acknowledged && (
                  <Button variant="secondary" onClick={() => acknowledge(a.id)} className="shrink-0 flex items-center gap-1 text-xs py-1.5">
                    <Check size={12} /> {t('systemAlerts.acknowledge')}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default SystemAlerts;

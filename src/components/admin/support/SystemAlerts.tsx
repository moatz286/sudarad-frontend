import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Check } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { SystemAlert } from '../../../api/support';
import { alertSeverityBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

const SystemAlerts: React.FC = () => {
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
          <AlertTriangle size={22} className="text-amber-500" /> System Alerts
        </h1>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="border border-slate-700 rounded-xl px-3 py-2 text-sm bg-slate-900">
          <option value="">All severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="WARNING">Warning</option>
          <option value="INFO">Info</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="table-header">
            <th className="px-4 py-3 text-start">Type</th>
            <th className="px-4 py-3 text-start">Severity</th>
            <th className="px-4 py-3 text-start">Center</th>
            <th className="px-4 py-3 text-start">Message</th>
            <th className="px-4 py-3 text-start">Created</th>
            <th className="px-4 py-3 text-start">Actions</th>
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="px-4 py-8 text-center text-secondary-500">Loading…</td></tr>}
            {!loading && alerts.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-secondary-500">No unacknowledged alerts 🎉</td></tr>}
            {!loading && alerts.map((a) => (
              <tr key={a.id} className={cn('table-row', !a.acknowledged && 'bg-rose-500/5')}>
                <td className="px-4 py-3 text-secondary-300">{a.type.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3"><span className={alertSeverityBadge(a.severity)}>{a.severity}</span></td>
                <td className="px-4 py-3 text-secondary-400">{a.center?.name ?? '—'}</td>
                <td className="px-4 py-3 text-secondary-200 max-w-md">
                  <p className="font-medium">{a.title}</p>
                  <p className="text-xs text-secondary-500">{a.message}</p>
                </td>
                <td className="px-4 py-3 text-secondary-500">{timeAgo(a.createdAt)}</td>
                <td className="px-4 py-3">
                  {!a.acknowledged && (
                    <Button variant="secondary" onClick={() => acknowledge(a.id)} className="flex items-center gap-1 text-xs py-1.5">
                      <Check size={12} /> Acknowledge
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
};

export default SystemAlerts;

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import { formatDateTime } from '../../lib/formatters';
import Button from '../common/Button';
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  Cpu,
  Database,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import axios from 'axios';

const healthBase = ((import.meta.env.VITE_API_URL as string) ?? '').replace(/\/v\d+\/?$/, '');

interface SystemHealth {
  status: 'healthy' | 'warning' | 'error';
  database: {
    status: 'up' | 'down';
    responseTime: number;
  };
  memory: {
    heap: number;
    rss: number;
    heapPercent: number;
    rssPercent: number;
  };
  api: {
    uptime: number;
    avgResponseTime: number;
  };
}

interface EndpointHealth {
  path: string;
  label: string;
  status: 'operational' | 'down';
  latency: number | null;
}

/**
 * Live backend health dashboard: overall status, database connectivity,
 * memory usage, and per-endpoint latency/uptime checks. `healthBase` strips
 * the versioned `/v1` suffix from the API URL since health-check endpoints
 * live outside the versioned API path.
 */
const SystemMonitor: React.FC = () => {
  const { t } = useTranslation(['admin', 'common']);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [endpointHealths, setEndpointHealths] = useState<EndpointHealth[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchSystemData = useCallback(async () => {
    try {
      setLoading(true);

      const endpointDefs = [
        { path: `${healthBase}/health`, label: t('admin:systemMonitor.endpoints.generalHealth') },
        { path: `${healthBase}/health/liveness`, label: t('admin:systemMonitor.endpoints.liveness') },
        { path: `${healthBase}/health/readiness`, label: t('admin:systemMonitor.endpoints.readiness') },
      ];

      const [readinessResult, ...endpointResults] = await Promise.allSettled([
        axios.get(`${healthBase}/health/readiness`),
        ...endpointDefs.map(async (ep) => {
          const start = Date.now();
          try {
            await axios.get(ep.path);
            return { ...ep, status: 'operational' as const, latency: Date.now() - start };
          } catch {
            return { ...ep, status: 'down' as const, latency: null };
          }
        }),
      ]);

      setEndpointHealths(
        endpointResults.map((r, i) =>
          r.status === 'fulfilled'
            ? (r.value as EndpointHealth)
            : { ...endpointDefs[i], status: 'down' as const, latency: null }
        )
      );

      if (readinessResult.status === 'fulfilled') {
        const raw = readinessResult.value.data;
        const d = raw?.data ?? raw;
        const mem = d?.memory ?? d?.memoryUsage ?? {};
        const okStatuses = ['ok', 'healthy', 'up', 'running'];
        const isHealthy = okStatuses.includes(String(d?.status).toLowerCase());
        const dbUp =
          d?.database === 'connected' ||
          d?.database?.status === 'connected' ||
          d?.db?.status === 'up' ||
          d?.database?.status === 'up';
        const heapUsed = mem.heapUsed ?? mem.heapUsedMB ?? 0;
        const rss = mem.rss ?? mem.rssMB ?? 0;
        const heapPct =
          mem.heapPercent ??
          (mem.heapUsed && mem.heapTotal ? (mem.heapUsed / mem.heapTotal) * 100 : 0);
        const rssPct =
          mem.rssPercent ??
          (mem.rss && mem.rssTotal ? (mem.rss / mem.rssTotal) * 100 : 0);
        const dbMs = d?.dbResponseTime ?? d?.database?.responseTime ?? d?.db?.responseTime ?? 0;
        setHealth({
          status: isHealthy ? 'healthy' : 'warning',
          database: { status: dbUp ? 'up' : 'down', responseTime: dbMs },
          memory: { heap: heapUsed, rss, heapPercent: heapPct, rssPercent: rssPct },
          api: { uptime: d?.uptime ?? d?.uptimeSeconds ?? 0, avgResponseTime: dbMs },
        });
        setError('');
      } else {
        setHealth(null);
        setError(t('admin:systemMonitor.readinessError'));
      }

      setLastUpdated(new Date());
    } catch {
      setError(t('admin:systemMonitor.fetchError'));
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchSystemData();
    const interval = setInterval(fetchSystemData, 30000);
    return () => clearInterval(interval);
  }, [fetchSystemData]);

  const getStatusIcon = (status: string) => {
    if (status === 'healthy' || status === 'up' || status === 'operational') {
      return <CheckCircle className="text-green-500" size={20} />;
    }
    if (status === 'warning') {
      return <AlertTriangle className="text-amber-500" size={20} />;
    }
    return <XCircle className="text-red-500" size={20} />;
  };

  const formatUptime = (seconds: number) => {
    if (!seconds) return t('admin:systemMonitor.uptimeUnknown');
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (days > 0) return t('admin:systemMonitor.uptimeDaysHours', { days, hours });
    if (hours > 0) return t('admin:systemMonitor.uptimeHoursMinutes', { hours, minutes });
    return t('admin:systemMonitor.uptimeMinutes', { minutes });
  };

  if (loading && !health) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('admin:systemMonitor.title')}</h1>
          <p className="mt-1 text-secondary-500">{t('admin:systemMonitor.subtitle')}</p>
        </div>
        <div className="flex items-center gap-4">
          <p className="hidden text-sm text-secondary-400 sm:block">
            {t('admin:systemMonitor.lastUpdated', { time: formatDateTime(lastUpdated) })}
          </p>
          <Button
            variant="ghost"
            icon
            size="md"
            onClick={fetchSystemData}
            disabled={loading}
            title={t('admin:systemMonitor.refresh')}
          >
            <RefreshCw size={20} className={cn('text-secondary-600', loading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {health && (
        <div
          className={cn(
            'flex items-center gap-3 rounded-2xl p-4',
            health.status === 'healthy' ? 'bg-green-50' : 'bg-amber-50'
          )}
        >
          {getStatusIcon(health.status)}
          <span className={cn('font-medium', health.status === 'healthy' ? 'text-green-700' : 'text-amber-700')}>
            {t('admin:systemMonitor.systemStatus')}{' '}
            <strong>
              {health.status === 'healthy'
                ? t('admin:systemMonitor.allSystemsOperational')
                : t('admin:systemMonitor.someIssuesDetected')}
            </strong>
          </span>
        </div>
      )}

      {health && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="stat-card">
            <div className="mb-2 flex items-center justify-between">
              <Clock className="text-blue-600" size={24} />
              <span className="text-2xl font-bold text-secondary-900">
                {formatUptime(health.api.uptime)}
              </span>
            </div>
            <p className="text-sm text-secondary-500">{t('admin:systemMonitor.systemUptime')}</p>
          </div>

          <div className="stat-card">
            <div className="mb-2 flex items-center justify-between">
              <Database className="text-green-600" size={24} />
              <span className="text-2xl font-bold text-secondary-900">
                {health.database.responseTime}ms
              </span>
            </div>
            <p className="text-sm text-secondary-500">{t('admin:systemMonitor.dbResponseTime')}</p>
          </div>

          <div className="stat-card">
            <div className="mb-2 flex items-center justify-between">
              <Cpu className="text-purple-600" size={24} />
              <span className="text-2xl font-bold text-secondary-900">
                {health.memory.heapPercent.toFixed(1)}%
              </span>
            </div>
            <p className="text-sm text-secondary-500">{t('admin:systemMonitor.heapMemoryUsed')}</p>
          </div>
        </div>
      )}

      {health && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="text-blue-600" size={20} />
                <h3 className="font-semibold text-secondary-900">{t('admin:systemMonitor.database')}</h3>
              </div>
              {getStatusIcon(health.database.status)}
            </div>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-secondary-500">{t('admin:systemMonitor.responseTime')}</span>
                <span className="font-medium text-secondary-900">{health.database.responseTime}ms</span>
              </div>
              <div className="mt-4 border-t border-secondary-100 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-secondary-500">{t('admin:systemMonitor.health')}</span>
                  <span
                    className={cn(
                      'text-sm font-medium',
                      health.database.status === 'up' ? 'text-green-600' : 'text-red-600'
                    )}
                  >
                    {health.database.status === 'up' ? t('admin:systemMonitor.operational') : t('admin:systemMonitor.down')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="text-purple-600" size={20} />
                <h3 className="font-semibold text-secondary-900">{t('admin:systemMonitor.memoryUsage')}</h3>
              </div>
              <Activity className="text-green-500" size={20} />
            </div>
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-secondary-500">{t('admin:systemMonitor.heapMemory')}</span>
                  <span className="font-medium text-secondary-900">{health.memory.heap} MB</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary-100">
                  <div
                    className={cn(
                      'h-full rounded-full',
                      health.memory.heapPercent > 80
                        ? 'bg-red-500'
                        : health.memory.heapPercent > 60
                        ? 'bg-amber-500'
                        : 'bg-green-500'
                    )}
                    style={{ width: `${Math.min(100, health.memory.heapPercent)}%` }}
                  />
                </div>
                <p className="text-end text-xs text-secondary-400">{health.memory.heapPercent.toFixed(1)}%</p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-secondary-500">{t('admin:systemMonitor.rssMemory')}</span>
                  <span className="font-medium text-secondary-900">{health.memory.rss} MB</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary-100">
                  <div
                    className={cn(
                      'h-full rounded-full',
                      health.memory.rssPercent > 80
                        ? 'bg-red-500'
                        : health.memory.rssPercent > 60
                        ? 'bg-amber-500'
                        : 'bg-green-500'
                    )}
                    style={{ width: `${Math.min(100, health.memory.rssPercent)}%` }}
                  />
                </div>
                <p className="text-end text-xs text-secondary-400">{health.memory.rssPercent.toFixed(1)}%</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {endpointHealths.length > 0 && (
        <div className="card p-6">
          <h3 className="mb-4 font-semibold text-secondary-900">{t('admin:systemMonitor.apiHealthChecks')}</h3>
          <div className="space-y-3">
            {endpointHealths.map((ep) => (
              <div
                key={ep.path}
                className="flex items-center justify-between border-b border-secondary-100 py-2 last:border-0"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'h-2 w-2 rounded-full',
                      ep.status === 'operational' ? 'bg-green-500' : 'bg-red-500'
                    )}
                  />
                  <div>
                    <span className="text-sm font-medium text-secondary-700">{ep.path}</span>
                    <p className="text-xs text-secondary-400">{ep.label}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-secondary-500">
                    {ep.latency !== null ? `${ep.latency}ms` : '—'}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs',
                      ep.status === 'operational'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    )}
                  >
                    {ep.status === 'operational'
                      ? t('admin:systemMonitor.statusOperational')
                      : t('admin:systemMonitor.statusDown')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default SystemMonitor;

import { useCallback, useEffect, useState } from 'react';
import { accountantApi } from '../../api/accountant';
import type { AccountantAuditEntry } from '../../api/accountant';
import { toast } from 'react-toastify';
import { format } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import { Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import Button from '../../components/common/Button';

const ACTION_COLORS: Record<string, string> = {
  RECEIPT_APPROVED:   'bg-emerald-100 text-emerald-700',
  RECEIPT_REJECTED:   'bg-rose-100 text-rose-700',
  PAYOUT_CREATED:     'bg-blue-100 text-blue-700',
  PAYOUT_COMPLETED:   'bg-emerald-100 text-emerald-700',
  PAYOUT_CANCELLED:   'bg-slate-100 text-slate-600',
  PRICING_UPDATED:    'bg-amber-100 text-amber-700',
  CENTER_SUSPENDED:   'bg-rose-100 text-rose-700',
  CENTER_UNSUSPENDED: 'bg-emerald-100 text-emerald-700',
};

/** Financial audit trail viewer for the accountant role — receipt approvals, payouts, pricing overrides, center suspensions — filterable by entity type and date range, color-coded per action type. */
export default function AuditLogPage() {
  const [logs, setLogs]   = useState<AccountantAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo]     = useState('');
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ total: 0, totalPages: 0 });
  const PAGE_SIZE = 50;

  // Takes the target page explicitly (rather than reading the `page` state)
  // so Apply can jump back to page 0 in the same call that also changes the
  // filters, without a stale-closure race between setPage and this fetch.
  const load = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const { data, meta: pageMeta } = await accountantApi.getAuditLog({
        entityType: entityType || undefined,
        from: from || undefined,
        to:   to   || undefined,
        page: targetPage + 1,
        limit: PAGE_SIZE,
      });
      setLogs(data);
      setMeta(pageMeta);
      setPage(targetPage);
    } catch { toast.error('Failed to load audit log'); }
    finally { setLoading(false); }
  }, [entityType, from, to, page]);

  // Intentionally mount-only: filters start empty and are only applied
  // when the user clicks Apply (load() below), not automatically as edited.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(0); }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-2">
          <Filter size={15} className="text-slate-400" />
          <select value={entityType} onChange={e => setEntityType(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300">
            <option value="">All entity types</option>
            {['Receipt', 'Payout', 'CenterPricing', 'MedicalCenter'].map(t => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="audit-log-from" className="block text-xs font-medium text-slate-600 mb-1">From</label>
          <input id="audit-log-from" type="date" value={from} onChange={e => setFrom(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" />
        </div>
        <div>
          <label htmlFor="audit-log-to" className="block text-xs font-medium text-slate-600 mb-1">To</label>
          <input id="audit-log-to" type="date" value={to} onChange={e => setTo(e.target.value)}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300" />
        </div>
        <Button variant="success" onClick={() => load(0)}>Apply</Button>
      </div>

      {loading ? <div className="h-48 bg-slate-100 animate-pulse rounded-2xl" /> : (
        <div className="bg-slate-100 rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Table — sm and up */}
          <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>{['Timestamp', 'Action', 'Entity', 'Performed By', 'Change'].map(h => (
                <th key={h} className="px-4 py-3 text-start text-xs font-semibold text-slate-500 uppercase">{h}</th>
              ))}</tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {logs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{format(new Date(log.createdAt), 'dd MMM yyyy HH:mm', { locale: dateFnsLocale() })}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${ACTION_COLORS[log.action] ?? 'bg-slate-100 text-slate-600'}`}>
                      {log.action.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <span className="font-medium">{log.entityType}</span>
                    <span className="text-slate-400 text-xs ms-1.5 font-mono">{log.entityId.slice(0, 8)}…</span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{log.performedBy?.firstName} {log.performedBy?.lastName}</td>
                  <td className="px-4 py-3">
                    {!!log.oldValue && !!log.newValue && (
                      <span className="text-xs text-slate-500">
                        {JSON.stringify(log.oldValue).slice(0, 30)} → {JSON.stringify(log.newValue).slice(0, 30)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No audit entries</td></tr>}
            </tbody>
          </table>
          </div>

          {/* Cards — below sm, every column stays visible without horizontal scrolling */}
          <div className="divide-y divide-slate-50 sm:hidden">
            {logs.map(log => (
              <div key={log.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">
                      {log.entityType}
                      <span className="ms-1.5 font-mono text-xs text-slate-400">{log.entityId.slice(0, 8)}…</span>
                    </p>
                    <p className="text-xs text-slate-500">{log.performedBy?.firstName} {log.performedBy?.lastName}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_COLORS[log.action] ?? 'bg-slate-100 text-slate-600'}`}>
                    {log.action.replace(/_/g, ' ')}
                  </span>
                </div>
                {!!log.oldValue && !!log.newValue && (
                  <div className="text-sm text-slate-600">
                    {JSON.stringify(log.oldValue).slice(0, 30)} → {JSON.stringify(log.newValue).slice(0, 30)}
                  </div>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>{format(new Date(log.createdAt), 'dd MMM yyyy HH:mm', { locale: dateFnsLocale() })}</span>
                </div>
              </div>
            ))}
            {logs.length === 0 && <div className="px-4 py-10 text-center text-slate-400">No audit entries</div>}
          </div>
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="ghost" icon size="md" onClick={() => load(Math.max(0, page - 1))} disabled={page === 0} className="rounded-lg">
            <ChevronLeft size={18} />
          </Button>
          <span className="px-4 py-2 bg-slate-100 rounded-lg text-sm">Page {page + 1} of {meta.totalPages}</span>
          <Button variant="ghost" icon size="md" onClick={() => load(page + 1)} disabled={page + 1 >= meta.totalPages} className="rounded-lg">
            <ChevronRight size={18} />
          </Button>
        </div>
      )}
    </div>
  );
}

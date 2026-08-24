import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Search, Ticket as TicketIcon } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { SupportTicket, TicketStatus, TicketPriority } from '../../../api/support';
import { ticketStatusBadge, ticketPriorityBadge, slaStatusBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

const STATUS_TABS: { label: string; value: TicketStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Open', value: 'OPEN' },
  { label: 'In Progress', value: 'IN_PROGRESS' },
  { label: 'Waiting', value: 'WAITING_FOR_CENTER' },
  { label: 'Resolved', value: 'RESOLVED' },
  { label: 'Closed', value: 'CLOSED' },
];

const PRIORITIES: TicketPriority[] = ['URGENT', 'HIGH', 'NORMAL', 'LOW'];

const SupportTicketList: React.FC = () => {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<TicketStatus | 'ALL'>('ALL');
  const [priority, setPriority] = useState<TicketPriority | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // setLoading(true)/setError('') must re-arm on every filter/page change so
  // the list re-enters a loading state between queries; genuine
  // refetch-on-filter-change, not redundant.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    supportApi
      .listTickets({
        status: status === 'ALL' ? undefined : status,
        priority: priority || undefined,
        search: search || undefined,
        page,
        limit: 20,
      })
      .then((res) => {
        if (cancelled) return;
        setTickets(res.data);
        setMeta(res.meta);
      })
      .catch(() => !cancelled && setError('Failed to load tickets.'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [status, priority, search, page]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
          <TicketIcon size={22} className="text-blue-500" /> Support Tickets
        </h1>
      </div>

      {/* Filters */}
      <div className="card p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab.value}
              variant="ghost"
              size="xs"
              onClick={() => { setStatus(tab.value); setPage(1); }}
              className={cn(
                'rounded-xl',
                status === tab.value ? 'bg-blue-600 text-white hover:bg-blue-600' : 'bg-slate-800 text-secondary-400 hover:bg-slate-700',
              )}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-500" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search title, description, ticket #, center…"
              className="w-full border border-slate-200 rounded-xl ps-9 pe-3 py-2 text-sm bg-slate-50 text-secondary-900 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={priority}
            onChange={(e) => { setPriority(e.target.value as TicketPriority | ''); setPage(1); }}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50 text-secondary-900"
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-start">Ticket #</th>
                <th className="px-4 py-3 text-start">Priority</th>
                <th className="px-4 py-3 text-start">Category</th>
                <th className="px-4 py-3 text-start">Center</th>
                <th className="px-4 py-3 text-start">Title</th>
                <th className="px-4 py-3 text-start">Status</th>
                <th className="px-4 py-3 text-start">SLA</th>
                <th className="px-4 py-3 text-start">Created</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-secondary-500">Loading…</td></tr>
              )}
              {!loading && error && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-rose-400">{error}</td></tr>
              )}
              {!loading && !error && tickets.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-secondary-500">No tickets found.</td></tr>
              )}
              {!loading && tickets.map((t) => (
                <tr
                  key={t.id}
                  className="table-row cursor-pointer"
                  onClick={() => navigate(`/admin/support/tickets/${t.id}`)}
                >
                  <td className="px-4 py-3 font-mono text-xs text-blue-400">{t.ticketNumber}</td>
                  <td className="px-4 py-3"><span className={ticketPriorityBadge(t.priority)}>{t.priority}</span></td>
                  <td className="px-4 py-3 text-secondary-400">{t.category}</td>
                  <td className="px-4 py-3 text-secondary-300">{t.center?.name ?? '—'}</td>
                  <td className="px-4 py-3 max-w-[240px] truncate text-secondary-200">{t.title}</td>
                  <td className="px-4 py-3"><span className={ticketStatusBadge(t.status)}>{t.status.replace(/_/g, ' ')}</span></td>
                  <td className="px-4 py-3"><span className={slaStatusBadge(t.slaStatus)}>{t.slaStatus.replace('_', ' ')}</span></td>
                  <td className="px-4 py-3 text-secondary-500">{timeAgo(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cards — below sm, every column stays visible without horizontal scrolling */}
        <div className="divide-y divide-secondary-800 sm:hidden">
          {loading && (
            <div className="px-4 py-8 text-center text-secondary-500">Loading…</div>
          )}
          {!loading && error && (
            <div className="px-4 py-8 text-center text-rose-400">{error}</div>
          )}
          {!loading && !error && tickets.length === 0 && (
            <div className="px-4 py-8 text-center text-secondary-500">No tickets found.</div>
          )}
          {!loading && tickets.map((t) => (
            <div
              key={t.id}
              className="cursor-pointer space-y-2 p-4"
              onClick={() => navigate(`/admin/support/tickets/${t.id}`)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-secondary-200">{t.title}</p>
                  <p className="font-mono text-xs text-blue-400">{t.ticketNumber}</p>
                </div>
                <span className={cn('shrink-0', ticketStatusBadge(t.status))}>{t.status.replace(/_/g, ' ')}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-sm text-secondary-300">{t.center?.name ?? '—'}</span>
                <span className={ticketPriorityBadge(t.priority)}>{t.priority}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                <span>{t.category}</span>
                <span className={slaStatusBadge(t.slaStatus)}>{t.slaStatus.replace('_', ' ')}</span>
                <span>{timeAgo(t.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800 text-sm text-secondary-400">
            <span>Page {meta.page} of {meta.totalPages} ({meta.total} total)</span>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40 px-3 py-1.5">Prev</Button>
              <Button variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40 px-3 py-1.5">Next</Button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default SupportTicketList;

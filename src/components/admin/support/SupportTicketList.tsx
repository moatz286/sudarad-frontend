import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Search, Ticket as TicketIcon } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { SupportTicket, TicketStatus, TicketPriority } from '../../../api/support';
import { ticketStatusBadge, ticketPriorityBadge, slaStatusBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

const STATUS_TABS: (TicketStatus | 'ALL')[] = ['ALL', 'OPEN', 'IN_PROGRESS', 'WAITING_FOR_CENTER', 'RESOLVED', 'CLOSED'];

const PRIORITIES: TicketPriority[] = ['URGENT', 'HIGH', 'NORMAL', 'LOW'];

/** Paginated, filterable (status tab, priority, free-text search) list of all support tickets for staff triage. */
const SupportTicketList: React.FC = () => {
  const { t } = useTranslation('support');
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
      .catch(() => !cancelled && setError(t('supportTicketList.error')))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [status, priority, search, page, t]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-secondary-900 flex items-center gap-2">
          <TicketIcon size={22} className="text-blue-500" /> {t('supportTicketList.title')}
        </h1>
      </div>

      {/* Filters */}
      <div className="card p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab}
              variant="ghost"
              size="xs"
              onClick={() => { setStatus(tab); setPage(1); }}
              className={cn(
                'rounded-xl',
                status === tab ? 'bg-blue-600 text-white hover:bg-blue-600' : 'bg-slate-800 text-secondary-400 hover:bg-slate-700',
              )}
            >
              {t(`supportTicketList.statusTabs.${tab}`)}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-500" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder={t('supportTicketList.searchPlaceholder')}
              className="w-full border border-slate-200 rounded-xl ps-9 pe-3 py-2 text-sm bg-slate-50 text-secondary-900 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={priority}
            onChange={(e) => { setPriority(e.target.value as TicketPriority | ''); setPage(1); }}
            className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50 text-secondary-900"
          >
            <option value="">{t('supportTicketList.allPriorities')}</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{t(`newTicket.priorities.${p}.label`)}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.ticketNumber')}</th>
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.priority')}</th>
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.category')}</th>
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.center')}</th>
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.title')}</th>
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.status')}</th>
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.sla')}</th>
                <th className="px-4 py-3 text-start">{t('supportTicketList.table.created')}</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-secondary-500">{t('helpCenter.loading')}</td></tr>
              )}
              {!loading && error && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-rose-400">{error}</td></tr>
              )}
              {!loading && !error && tickets.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-secondary-500">{t('supportTicketList.noTickets')}</td></tr>
              )}
              {!loading && tickets.map((ticket) => (
                <tr
                  key={ticket.id}
                  className="table-row cursor-pointer"
                  onClick={() => navigate(`/admin/support/tickets/${ticket.id}`)}
                >
                  <td className="px-4 py-3 font-mono text-xs text-blue-400">{ticket.ticketNumber}</td>
                  <td className="px-4 py-3"><span className={ticketPriorityBadge(ticket.priority)}>{t(`newTicket.priorities.${ticket.priority}.label`)}</span></td>
                  <td className="px-4 py-3 text-secondary-400">{t(`newTicket.categories.${ticket.category}`, { defaultValue: ticket.category })}</td>
                  <td className="px-4 py-3 text-secondary-300">{ticket.center?.name ?? '—'}</td>
                  <td className="px-4 py-3 max-w-[240px] truncate text-secondary-200">{ticket.title}</td>
                  <td className="px-4 py-3"><span className={ticketStatusBadge(ticket.status)}>{t(`tickets.statuses.${ticket.status}`)}</span></td>
                  <td className="px-4 py-3"><span className={slaStatusBadge(ticket.slaStatus)}>{t(`tickets.slaStatuses.${ticket.slaStatus}`)}</span></td>
                  <td className="px-4 py-3 text-secondary-500">{timeAgo(ticket.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cards — below sm, every column stays visible without horizontal scrolling */}
        <div className="divide-y divide-secondary-800 sm:hidden">
          {loading && (
            <div className="px-4 py-8 text-center text-secondary-500">{t('helpCenter.loading')}</div>
          )}
          {!loading && error && (
            <div className="px-4 py-8 text-center text-rose-400">{error}</div>
          )}
          {!loading && !error && tickets.length === 0 && (
            <div className="px-4 py-8 text-center text-secondary-500">{t('supportTicketList.noTickets')}</div>
          )}
          {!loading && tickets.map((ticket) => (
            <div
              key={ticket.id}
              className="cursor-pointer space-y-2 p-4"
              onClick={() => navigate(`/admin/support/tickets/${ticket.id}`)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-secondary-200">{ticket.title}</p>
                  <p className="font-mono text-xs text-blue-400">{ticket.ticketNumber}</p>
                </div>
                <span className={cn('shrink-0', ticketStatusBadge(ticket.status))}>{t(`tickets.statuses.${ticket.status}`)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-sm text-secondary-300">{ticket.center?.name ?? '—'}</span>
                <span className={ticketPriorityBadge(ticket.priority)}>{t(`newTicket.priorities.${ticket.priority}.label`)}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                <span>{t(`newTicket.categories.${ticket.category}`, { defaultValue: ticket.category })}</span>
                <span className={slaStatusBadge(ticket.slaStatus)}>{t(`tickets.slaStatuses.${ticket.slaStatus}`)}</span>
                <span>{timeAgo(ticket.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800 text-sm text-secondary-400">
            <span>{t('supportTicketList.pagination', { page: meta.page, totalPages: meta.totalPages, total: meta.total })}</span>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40 px-3 py-1.5">{t('supportTicketList.prev')}</Button>
              <Button variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40 px-3 py-1.5">{t('supportTicketList.next')}</Button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default SupportTicketList;

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Send, ArrowLeft } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { SupportTicket, TicketStatus } from '../../../api/support';
import { ticketStatusBadge, ticketPriorityBadge, timeAgo } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';
import { formatDateTime } from '../../../lib/formatters';

const TABS: { labelKey: string; value: 'OPEN' | 'RESOLVED' | 'ALL' }[] = [
  { labelKey: 'tickets.tabs.open', value: 'OPEN' },
  { labelKey: 'tickets.tabs.resolved', value: 'RESOLVED' },
  { labelKey: 'tickets.tabs.all', value: 'ALL' },
];

/**
 * A center's own support ticket list/detail view (tabbed open/resolved/all).
 * The "open" tab additionally filters out `RESOLVED`/`CLOSED` tickets
 * client-side since the backend's status filter alone can't express "not
 * resolved or closed" in one call.
 */
const CenterTicketList: React.FC = () => {
  const { t } = useTranslation('support');
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const [tab, setTab] = useState<'OPEN' | 'RESOLVED' | 'ALL'>('OPEN');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<SupportTicket | null>(null);
  const [message, setMessage] = useState('');

  // setLoading(true) must re-arm on every tab change; genuine
  // refetch-on-filter-change, not redundant.
  useEffect(() => {
    if (id) return;
    setLoading(true);
    const statusFilter: TicketStatus | undefined = tab === 'OPEN' ? undefined : tab === 'RESOLVED' ? 'RESOLVED' : undefined;
    supportApi.listTickets({ status: statusFilter, limit: 50 })
      .then((res) => {
        const filtered = tab === 'OPEN' ? res.data.filter((t) => t.status !== 'RESOLVED' && t.status !== 'CLOSED') : res.data;
        setTickets(filtered);
      })
      .finally(() => setLoading(false));
  }, [tab, id]);

  useEffect(() => {
    if (!id) return;
    const fetchOne = () => supportApi.getTicket(id).then(setDetail);
    fetchOne();
    const interval = setInterval(fetchOne, 30_000);
    return () => clearInterval(interval);
  }, [id]);

  const send = async () => {
    if (!id || !message.trim()) return;
    await supportApi.addMessage(id, { message: message.trim() });
    setMessage('');
    const updated = await supportApi.getTicket(id);
    setDetail(updated);
  };

  if (id) {
    if (!detail) return <div className="p-8 text-center text-secondary-500">{t('tickets.loading')}</div>;
    const visibleMessages = detail.messages.filter((m) => !m.isInternal);
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 max-w-3xl">
        <Button variant="link" onClick={() => navigate('/center/support/tickets')} className="gap-1 text-sm text-secondary-400 hover:text-secondary-200">
          <ArrowLeft size={16} /> {t('tickets.back')}
        </Button>
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm text-blue-400">{detail.ticketNumber}</span>
          <h1 className="text-lg font-semibold text-secondary-900 flex-1">{detail.title}</h1>
          <span className={ticketStatusBadge(detail.status)}>{detail.status.replace(/_/g, ' ')}</span>
        </div>
        <div className="card flex flex-col h-[60vh]">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {visibleMessages.map((m) => {
              const isOwn = m.senderRole !== 'SYSTEM_ADMIN';
              return (
                <div key={m.id} className={cn('flex', isOwn ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[80%] space-y-1 flex flex-col', isOwn ? 'items-end' : 'items-start')}>
                    <div className={cn('rounded-2xl px-4 py-2 text-sm', isOwn ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-slate-800 text-secondary-100 rounded-tl-sm')}>
                      {!isOwn && <p className="text-[10px] font-semibold text-blue-300 mb-0.5">{t('tickets.sudaradSupport')}</p>}
                      {m.message}
                    </div>
                    <p className="text-[10px] text-secondary-500">{formatDateTime(m.createdAt)}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {detail.status !== 'CLOSED' && (
            <div className="border-t border-slate-800 p-3 flex gap-2">
              <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('tickets.typeMessagePlaceholder')} className="flex-1 text-sm border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 outline-none focus:ring-2 focus:ring-blue-500" onKeyDown={(e) => e.key === 'Enter' && send()} />
              <Button variant="primary" onClick={send} disabled={!message.trim()} className="flex items-center gap-2 disabled:opacity-50"><Send size={15} /></Button>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-secondary-900">{t('tickets.myTickets')}</h1>
        <Button variant="primary" onClick={() => navigate('/center/support/new')} className="flex items-center gap-2"><Plus size={16} /> {t('tickets.newTicket')}</Button>
      </div>

      <div className="flex gap-2">
        {TABS.map((tabItem) => (
          <Button key={tabItem.value} variant="ghost" size="xs" onClick={() => setTab(tabItem.value)} className={cn('rounded-xl', tab === tabItem.value ? 'bg-blue-600 text-white hover:bg-blue-600' : 'bg-slate-800 text-secondary-400 hover:bg-slate-700')}>
            {t(tabItem.labelKey)}
          </Button>
        ))}
      </div>

      {loading && <p className="text-secondary-500">{t('tickets.loading')}</p>}
      {!loading && tickets.length === 0 && <p className="text-secondary-500">{t('tickets.noTicketsYet')}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tickets.map((ticket) => (
          <div key={ticket.id} onClick={() => navigate(`/center/support/tickets/${ticket.id}`)} className="card p-4 space-y-2 cursor-pointer hover:border-blue-500/50">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-blue-400">{ticket.ticketNumber}</span>
              <span className={ticketPriorityBadge(ticket.priority)}>{ticket.priority}</span>
            </div>
            <p className="text-sm font-medium text-secondary-100 truncate">{ticket.title}</p>
            <div className="flex items-center justify-between">
              <span className={ticketStatusBadge(ticket.status)}>{ticket.status.replace(/_/g, ' ')}</span>
              <span className="text-xs text-secondary-500">{timeAgo(ticket.createdAt)}</span>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export default CenterTicketList;

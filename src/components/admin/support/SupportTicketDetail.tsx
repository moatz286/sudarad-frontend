import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import { Send, Paperclip, ArrowLeft, MessageSquareLock } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { SupportTicket, TicketStatus, TicketPriority } from '../../../api/support';
import { ticketStatusBadge, ticketPriorityBadge, slaStatusBadge } from '../../../lib/supportBadges';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';
import { formatDateTime } from '../../../lib/formatters';

const STATUSES: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CENTER', 'RESOLVED', 'CLOSED'];
const PRIORITIES: TicketPriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

/**
 * Full view of a single support ticket: message thread (with an
 * internal-note toggle for staff-only replies), status/priority controls,
 * and a resolution form (resolution/root cause/prevention action) shown when
 * closing it out. Polls `getTicket` every 30s to pick up the requester's
 * replies without a manual refresh, and auto-scrolls to the newest message
 * whenever the thread grows.
 */
const SupportTicketDetail: React.FC = () => {
  const { t } = useTranslation('support');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const [resolution, setResolution] = useState({ resolution: '', rootCause: '', preventionAction: '' });
  const [showResolve, setShowResolve] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const fetchTicket = useCallback(async () => {
    if (!id) return;
    try {
      const data = await supportApi.getTicket(id);
      setTicket(data);
    } catch {
      // keep last known state on transient poll failure
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTicket();
    const interval = setInterval(fetchTicket, 30_000);
    return () => clearInterval(interval);
  }, [fetchTicket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [ticket?.messages?.length]);

  const handleSend = async () => {
    if (!id || !message.trim()) return;
    setSending(true);
    try {
      await supportApi.addMessage(id, { message: message.trim(), isInternal });
      setMessage('');
      setIsInternal(false);
      await fetchTicket();
    } finally {
      setSending(false);
    }
  };

  const handleUpdate = async (patch: Partial<{ status: TicketStatus; priority: TicketPriority; assignedTo: string }>) => {
    if (!id) return;
    const updated = await supportApi.updateTicket(id, patch);
    setTicket((prev) => (prev ? { ...prev, ...updated } : updated));
  };

  const handleResolve = async () => {
    if (!id) return;
    await supportApi.updateTicket(id, { status: 'RESOLVED', ...resolution });
    setShowResolve(false);
    fetchTicket();
  };

  if (loading) return <div className="p-8 text-center text-secondary-500">{t('supportTicketDetail.loading')}</div>;
  if (!ticket) return <div className="p-8 text-center text-rose-400">{t('supportTicketDetail.notFound')}</div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <Button variant="link" onClick={() => navigate('/admin/support/tickets')} className="gap-1 text-sm text-secondary-400 hover:text-secondary-200">
        <ArrowLeft size={16} /> {t('supportTicketDetail.backToTickets')}
      </Button>

      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-sm text-blue-400">{ticket.ticketNumber}</span>
        <h1 className="text-lg font-semibold text-secondary-900 flex-1">{ticket.title}</h1>
        <span className={ticketStatusBadge(ticket.status)}>{t(`tickets.statuses.${ticket.status}`)}</span>
        <span className={ticketPriorityBadge(ticket.priority)}>{t(`newTicket.priorities.${ticket.priority}.label`)}</span>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Conversation */}
        <div className="xl:col-span-2 card flex flex-col h-[70vh]">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {ticket.messages.map((m) => {
              const isOwn = m.senderRole === 'SYSTEM_ADMIN';
              if (m.isInternal) {
                return (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[80%] rounded-2xl px-4 py-2 text-sm bg-amber-500/10 border border-amber-500/30 text-amber-200">
                      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-400 mb-1">
                        <MessageSquareLock size={12} /> {t('supportTicketDetail.internal')}
                      </div>
                      {m.message}
                      <p className="text-[10px] text-amber-500/70 mt-1">{formatDateTime(m.createdAt)}</p>
                    </div>
                  </div>
                );
              }
              return (
                <div key={m.id} className={cn('flex', isOwn ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[80%] space-y-1 flex flex-col', isOwn ? 'items-end' : 'items-start')}>
                    <div className={cn(
                      'rounded-2xl px-4 py-2 text-sm',
                      isOwn ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-slate-800 text-secondary-100 rounded-tl-sm',
                    )}>
                      {m.message}
                    </div>
                    <p className="text-[10px] text-secondary-500">{formatDateTime(m.createdAt)}</p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-slate-800 p-3 space-y-2">
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('supportTicketDetail.replyPlaceholder')}
              rows={2}
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-secondary-400">
                <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                {t('supportTicketDetail.internalNoteLabel')}
              </label>
              <div className="flex items-center gap-2">
                <Button variant="secondary" className="p-2" title={t('supportTicketDetail.attachFile')} aria-label={t('supportTicketDetail.attachFile')}><Paperclip size={16} /></Button>
                <Button variant="primary" onClick={handleSend} disabled={sending || !message.trim()} className="flex items-center gap-2 disabled:opacity-50">
                  <Send size={15} /> {t('supportTicketDetail.send')}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Info sidebar */}
        <div className="space-y-4">
          <div className="card p-4 space-y-3">
            <div>
              <label htmlFor="ticket-status" className="text-xs text-secondary-500">{t('supportTicketDetail.fields.status')}</label>
              <select
                id="ticket-status"
                value={ticket.status}
                onChange={(e) => handleUpdate({ status: e.target.value as TicketStatus })}
                className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50 text-secondary-900"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{t(`tickets.statuses.${s}`)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ticket-priority" className="text-xs text-secondary-500">{t('supportTicketDetail.fields.priority')}</label>
              <select
                id="ticket-priority"
                value={ticket.priority}
                onChange={(e) => handleUpdate({ priority: e.target.value as TicketPriority })}
                className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50 text-secondary-900"
              >
                {PRIORITIES.map((p) => <option key={p} value={p}>{t(`newTicket.priorities.${p}.label`)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-secondary-500">{t('supportTicketDetail.fields.category')}</label>
              <p className="text-sm text-secondary-200 mt-1">{t(`newTicket.categories.${ticket.category}`, { defaultValue: ticket.category })}</p>
            </div>
          </div>

          <div className="card p-4 space-y-2">
            <p className="text-xs text-secondary-500 uppercase tracking-wide">{t('supportTicketDetail.center')}</p>
            <p className="text-sm text-secondary-200">{ticket.center?.name ?? t('supportTicketDetail.notAvailable')}</p>
            <p className="text-xs text-secondary-500 uppercase tracking-wide pt-2">{t('supportTicketDetail.submittedBy')}</p>
            <p className="text-sm text-secondary-200">{ticket.user ? `${ticket.user.firstName} ${ticket.user.lastName}` : '—'}</p>
          </div>

          {ticket.deviceInfo && (
            <div className="card p-4 space-y-1">
              <p className="text-xs text-secondary-500 uppercase tracking-wide">{t('supportTicketDetail.device')}</p>
              <pre className="text-xs text-secondary-300 whitespace-pre-wrap break-words">{JSON.stringify(ticket.deviceInfo, null, 2)}</pre>
            </div>
          )}

          <div className="card p-4 space-y-2">
            <p className="text-xs text-secondary-500 uppercase tracking-wide">{t('supportTicketDetail.sla')}</p>
            <span className={slaStatusBadge(ticket.slaStatus)}>{t(`tickets.slaStatuses.${ticket.slaStatus}`)}</span>
            <p className="text-xs text-secondary-400">{t('supportTicketDetail.responseDue', { date: formatDateTime(ticket.responseDeadline) })}</p>
            <p className="text-xs text-secondary-400">{t('supportTicketDetail.resolutionDue', { date: formatDateTime(ticket.resolutionDeadline) })}</p>
          </div>

          {ticket.attachments.length > 0 && (
            <div className="card p-4 space-y-2">
              <p className="text-xs text-secondary-500 uppercase tracking-wide">{t('supportTicketDetail.attachments')}</p>
              {ticket.attachments.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noreferrer" className="block text-xs text-blue-400 hover:underline truncate">
                  {t('supportTicketDetail.attachmentLabel', { index: i + 1 })}
                </a>
              ))}
            </div>
          )}

          {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' && (
            <div className="card p-4 space-y-3">
              {!showResolve ? (
                <Button variant="primary" onClick={() => setShowResolve(true)} className="w-full">{t('supportTicketDetail.resolveTicket')}</Button>
              ) : (
                <>
                  <textarea placeholder={t('supportTicketDetail.resolutionPlaceholder')} value={resolution.resolution} onChange={(e) => setResolution((r) => ({ ...r, resolution: e.target.value }))} className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900" rows={2} />
                  <textarea placeholder={t('supportTicketDetail.rootCausePlaceholder')} value={resolution.rootCause} onChange={(e) => setResolution((r) => ({ ...r, rootCause: e.target.value }))} className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900" rows={2} />
                  <textarea placeholder={t('supportTicketDetail.preventionActionPlaceholder')} value={resolution.preventionAction} onChange={(e) => setResolution((r) => ({ ...r, preventionAction: e.target.value }))} className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900" rows={2} />
                  <Button variant="primary" onClick={handleResolve} className="w-full">{t('supportTicketDetail.confirmResolve')}</Button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default SupportTicketDetail;

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Send, ChevronDown, ChevronUp, User, Clock, Paperclip, FileText, LoaderCircle } from 'lucide-react';
import { format } from '../../lib/dateTime';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '../../lib/utils';
import { dateFnsLocale } from '../../lib/formatters';
import api from '../../api/axios';
import Button from '../common/Button';

interface ConsultMessage {
  id: string;
  senderType: 'doctor' | 'radiologist';
  senderId: string;
  text: string;
  sentAt: string;
  fileUrl?: string;
  fileName?: string;
  fileMimeType?: string;
}

interface ConsultSession {
  id: string;
  doctorName: string;
  doctorEmail?: string;
  isActive: boolean;
  reportId: string;
  createdAt: string;
  updatedAt: string;
}

interface SessionDetail extends ConsultSession {
  messages: ConsultMessage[];
}

/** Unwraps the doctor-consult API's `{ statusCode, data }` envelope when present, otherwise returns the payload as-is. */
const unwrap = <T,>(res: { data: unknown }): T => {
  const d = res?.data;
  return (d !== null && typeof d === 'object' && 'statusCode' in d && 'data' in d ? (d as { data: T }).data : d) as T;
};

const isImage = (mime?: string) => mime?.startsWith('image/') ?? false;

/**
 * Radiologist-side inbox for asynchronous doctor-consult threads tied to
 * submitted reports (a referring doctor can ask follow-up questions about a
 * report post-submission). Expandable session list, each loading its full
 * message thread (with image/file attachments) on demand rather than
 * upfront.
 */
// Active threads are naturally few (currently-ongoing conversations), so
// they're fetched in one shot; closed ones accumulate forever, so they're
// paginated with a "load more" affordance instead.
const CLOSED_PAGE_SIZE = 20;

const DoctorConsultInbox: React.FC = () => {
  const [activeSessions, setActiveSessions] = useState<ConsultSession[]>([]);
  const [closedSessions, setClosedSessions] = useState<ConsultSession[]>([]);
  const [closedPage, setClosedPage] = useState(0);
  const [closedTotalPages, setClosedTotalPages] = useState(0);
  const [loadingMoreClosed, setLoadingMoreClosed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [closing, setClosing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchSessions();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detail?.messages]);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const [activeRes, closedRes] = await Promise.all([
        api.get('/doctor-consult/my-sessions', { params: { isActive: true, limit: 100 } }),
        api.get('/doctor-consult/my-sessions', { params: { isActive: false, page: 1, limit: CLOSED_PAGE_SIZE } }),
      ]);
      const active = unwrap<{ data: ConsultSession[] }>(activeRes);
      const closed = unwrap<{ data: ConsultSession[]; meta: { totalPages: number } }>(closedRes);
      setActiveSessions(Array.isArray(active?.data) ? active.data : []);
      setClosedSessions(Array.isArray(closed?.data) ? closed.data : []);
      setClosedTotalPages(closed?.meta?.totalPages ?? 0);
      setClosedPage(1);
    } catch {
      setActiveSessions([]);
      setClosedSessions([]);
    } finally {
      setLoading(false);
    }
  };

  const loadMoreClosed = async () => {
    setLoadingMoreClosed(true);
    try {
      const nextPage = closedPage + 1;
      const res = await api.get('/doctor-consult/my-sessions', {
        params: { isActive: false, page: nextPage, limit: CLOSED_PAGE_SIZE },
      });
      const closed = unwrap<{ data: ConsultSession[] }>(res);
      setClosedSessions((prev) => [...prev, ...(Array.isArray(closed?.data) ? closed.data : [])]);
      setClosedPage(nextPage);
    } finally {
      setLoadingMoreClosed(false);
    }
  };

  const openSession = async (session: ConsultSession) => {
    if (expandedId === session.id) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(session.id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await api.get(`/doctor-consult/session/${session.id}`);
      const data = unwrap<SessionDetail>(res);
      setDetail(data);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSend = async () => {
    const text = replyText.trim();
    if (!text || sending || !expandedId) return;
    setReplyText('');
    setSending(true);
    try {
      const res = await api.post(`/doctor-consult/session/${expandedId}/reply`, { text });
      const msg = unwrap<ConsultMessage>(res);
      setDetail((prev) => prev ? { ...prev, messages: [...prev.messages, msg] } : prev);
    } catch {
      setReplyText(text); // restore on error
    } finally {
      setSending(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !expandedId) return;
    e.target.value = '';
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post(`/doctor-consult/session/${expandedId}/upload-reply`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const msg = unwrap<ConsultMessage>(res);
      setDetail((prev) => prev ? { ...prev, messages: [...prev.messages, msg] } : prev);
    } catch {
      // silently ignore
    } finally {
      setUploading(false);
    }
  };

  const handleCloseSession = async () => {
    if (!expandedId || closing) return;
    setClosing(true);
    try {
      await api.post(`/doctor-consult/session/${expandedId}/close`);
      setActiveSessions((prev) => {
        const closedSession = prev.find((s) => s.id === expandedId);
        if (closedSession) {
          setClosedSessions((c) => [{ ...closedSession, isActive: false }, ...c]);
        }
        return prev.filter((s) => s.id !== expandedId);
      });
      setDetail((prev) => (prev ? { ...prev, isActive: false } : prev));
    } finally {
      setClosing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (activeSessions.length === 0 && closedSessions.length === 0) {
    return (
      <div className="text-center py-8 text-secondary-400">
        <MessageSquare size={32} className="mx-auto mb-2 opacity-40" />
        <p className="text-sm">No doctor consultation sessions yet.</p>
        <p className="text-xs mt-1">Doctors can start a session by scanning the QR code on any of your reports.</p>
      </div>
    );
  }

  const renderSession = (session: ConsultSession) => {
    const isOpen = expandedId === session.id;
    return (
      <div key={session.id} className="border border-secondary-100 rounded-2xl overflow-hidden">
        <Button
          variant="ghost"
          onClick={() => openSession(session)}
          className="w-full gap-3 px-4 py-3 hover:bg-secondary-50 text-start"
        >
          <div className="shrink-0 w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center">
            <User size={16} className="text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-secondary-900 text-sm truncate">{session.doctorName}</p>
            {session.doctorEmail && (
              <p className="text-xs text-secondary-400 truncate">{session.doctorEmail}</p>
            )}
          </div>
          <div className="shrink-0 flex items-center gap-2">
            <div className="flex items-center gap-1 text-xs text-secondary-400">
              <Clock size={11} />
              {formatDistanceToNow(new Date(session.updatedAt), { addSuffix: true })}
            </div>
            {session.isActive
              ? <span className="w-2 h-2 rounded-full bg-green-400 shrink-0" />
              : <span className="w-2 h-2 rounded-full bg-secondary-300 shrink-0" />}
            {isOpen ? <ChevronUp size={14} className="text-secondary-400" /> : <ChevronDown size={14} className="text-secondary-400" />}
          </div>
        </Button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="border-t border-secondary-100 overflow-hidden"
            >
              {detailLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
                </div>
              ) : detail ? (
                <div>
                  {/* Messages */}
                  <div className="max-h-72 overflow-y-auto px-4 py-3 space-y-2 bg-secondary-50/50">
                    {detail.messages.length === 0 && (
                      <p className="text-xs text-secondary-400 text-center py-4">No messages yet.</p>
                    )}
                    {detail.messages.map((msg, i) => {
                      const isRad = msg.senderType === 'radiologist';
                      return (
                        <div key={msg.id ?? i} className={cn('flex', isRad ? 'justify-end' : 'justify-start')}>
                          <div className={cn('max-w-[75%] space-y-1', isRad ? 'items-end flex flex-col' : 'items-start flex flex-col')}>
                            {!isRad && (
                              <p className="text-xs text-secondary-400 ms-1">{session.doctorName}</p>
                            )}
                            {msg.text && (
                              <div className={cn(
                                'rounded-2xl px-3 py-2 text-sm leading-relaxed',
                                isRad
                                  ? 'bg-blue-600 text-white rounded-tr-sm'
                                  : 'bg-slate-100 border border-secondary-200 text-secondary-900 rounded-tl-sm',
                              )}>
                                {msg.text}
                              </div>
                            )}
                            {msg.fileUrl && (
                              isImage(msg.fileMimeType) ? (
                                <a href={msg.fileUrl} target="_blank" rel="noopener noreferrer">
                                  <img src={msg.fileUrl} alt={msg.fileName ?? 'attachment'} className="max-w-[180px] rounded-xl border border-white/20 object-cover" />
                                </a>
                              ) : (
                                <a
                                  href={msg.fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={cn(
                                    'flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs transition-colors',
                                    isRad
                                      ? 'bg-blue-500 hover:bg-blue-400 text-white'
                                      : 'bg-slate-100 hover:bg-secondary-50 text-secondary-700 border border-secondary-200',
                                  )}
                                >
                                  <FileText size={12} className="shrink-0" />
                                  <span className="truncate max-w-[120px]">{msg.fileName ?? 'File'}</span>
                                </a>
                              )
                            )}
                            <p className={cn('text-xs text-secondary-400', isRad ? 'text-end me-1' : 'ms-1')}>
                              {format(new Date(msg.sentAt), 'HH:mm', { locale: dateFnsLocale() })}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Reply input — only for active sessions */}
                  {session.isActive && (
                    <div className="px-4 py-2 border-t border-secondary-100 flex justify-end bg-slate-100">
                      <Button
                        variant="ghost"
                        onClick={handleCloseSession}
                        disabled={closing}
                        className="text-xs text-secondary-400 hover:text-red-600 disabled:opacity-40"
                      >
                        {closing ? 'Closing…' : 'Close session'}
                      </Button>
                    </div>
                  )}
                  {session.isActive && (
                    <div className="px-4 py-3 border-t border-secondary-100 flex items-end gap-2 bg-slate-100">
                      <input
                        ref={fileInputRef}
                        type="file"
                        className="hidden"
                        accept="image/*,.pdf,.doc,.docx"
                        onChange={handleFileChange}
                      />
                      <Button
                        variant="ghost"
                        icon
                        size="md"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="text-secondary-400 hover:text-blue-600 hover:bg-blue-50 shrink-0 disabled:opacity-40"
                        title="Attach file"
                      >
                        {uploading
                          ? <LoaderCircle size={15} className="animate-spin" />
                          : <Paperclip size={15} />}
                      </Button>
                      <textarea
                        rows={1}
                        placeholder="Reply to doctor…"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={handleKeyDown}
                        className="flex-1 resize-none px-3 py-1.5 text-sm border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                      <Button
                        variant="primary"
                        icon
                        size="md"
                        onClick={handleSend}
                        disabled={!replyText.trim() || sending}
                        className="disabled:opacity-40 shrink-0"
                      >
                        {sending
                          ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          : <Send size={15} />}
                      </Button>
                    </div>
                  )}
                  {!session.isActive && (
                    <div className="px-4 py-2 bg-secondary-50 border-t border-secondary-100">
                      <p className="text-xs text-secondary-400 text-center">This consultation session is closed.</p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-secondary-400 text-center py-4">Failed to load messages.</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {activeSessions.length > 0 && (
        <div className="space-y-2">
          {activeSessions.map(renderSession)}
        </div>
      )}
      {closedSessions.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-xs text-secondary-400 hover:text-secondary-600 list-none flex items-center gap-1 py-1">
            <ChevronDown size={12} className="group-open:rotate-180 transition-transform" />
            {closedSessions.length} closed session{closedSessions.length !== 1 ? 's' : ''}
          </summary>
          <div className="mt-2 space-y-2 opacity-70">
            {closedSessions.map(renderSession)}
          </div>
          {closedPage < closedTotalPages && (
            <Button
              variant="link"
              onClick={loadMoreClosed}
              disabled={loadingMoreClosed}
              className="mt-2 text-xs text-secondary-500 hover:text-secondary-700"
            >
              {loadingMoreClosed ? <LoaderCircle size={12} className="animate-spin" /> : 'Load more'}
            </Button>
          )}
        </details>
      )}
    </div>
  );
};

export default DoctorConsultInbox;

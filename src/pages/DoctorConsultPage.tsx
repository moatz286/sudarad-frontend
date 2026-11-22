import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Send, AlertCircle, User, Mail, MessageSquare, Stethoscope, Paperclip, FileText, X, LoaderCircle, ImageIcon } from 'lucide-react';
import { cn, getErrorMessage } from '../lib/utils';
import { dateFnsLocale } from '../lib/formatters';
import { format } from '../lib/dateTime';
import Button from '../components/common/Button';

// Public axios instance — no auth interceptor, no token injection.
// Fallback must match src/api/axios.ts's default exactly — a QR/consult
// token is signed by whichever backend generated it, so verifying it
// against a different environment's backend always fails with a generic
// "expired or invalid" error, even for a token that's perfectly valid.
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)
  || 'https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1';

/**
 * Unauthenticated axios instance for this page — a referring doctor reaches
 * it via a signed link, never logging in, so no Authorization header or
 * refresh-token interceptor applies here (unlike the shared `api/axios.ts`
 * instance used everywhere else in the app).
 */
const publicApi = axios.create({ baseURL: API_BASE });

// Unwrap the global TransformInterceptor envelope { statusCode, message, data, timestamp, path }
publicApi.interceptors.response.use((res) => {
  if (res.data !== null && typeof res.data === 'object' && 'statusCode' in res.data && 'data' in res.data) {
    res.data = res.data.data;
  }
  return res;
});

interface ConsultInfo {
  reportId: string;
  studyId: string;
  radiologistId: string;
  radiologistName: string;
  radiologistSpecialization: string;
  reportSummary: string;
}

interface Message {
  id?: string;
  text: string;
  senderType: 'doctor' | 'radiologist';
  sentAt: string;
  fileUrl?: string;
  fileName?: string;
  fileMimeType?: string;
}

type Step = 'verifying' | 'invalid' | 'form' | 'chatting';

const initials = (name: string | undefined | null) =>
  (name ?? '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

const isImage = (mime?: string) => mime?.startsWith('image/') ?? false;

const FileAttachment: React.FC<{ msg: Message; isDoctor: boolean }> = ({ msg, isDoctor }) => {
  if (!msg.fileUrl) return null;

  if (isImage(msg.fileMimeType)) {
    return (
      <a href={msg.fileUrl} target="_blank" rel="noopener noreferrer">
        <img
          src={msg.fileUrl}
          alt={msg.fileName ?? 'attachment'}
          className="max-w-[220px] rounded-xl mt-1 border border-white/20 object-cover"
        />
      </a>
    );
  }

  return (
    <a
      href={msg.fileUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'flex items-center gap-2 mt-1 rounded-xl px-3 py-2 text-sm transition-colors',
        isDoctor
          ? 'bg-blue-500 hover:bg-blue-400 text-white'
          : 'bg-slate-100 hover:bg-slate-50 text-slate-700 border border-slate-200',
      )}
    >
      <FileText size={15} className="shrink-0" />
      <span className="truncate max-w-[160px]">{msg.fileName ?? 'File'}</span>
    </a>
  );
};

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-linear-to-br from-blue-50 to-blue-200 flex flex-col items-center p-4">
    <div className="w-full max-w-2xl">
      <div className="text-center py-8">
        <div className="inline-flex items-center justify-center w-14 h-14 bg-linear-to-br from-blue-600 to-blue-800 rounded-2xl mb-3">
          <Activity size={28} className="text-white" />
        </div>
        <p className="text-xl font-bold text-secondary-900">Sudarad</p>
        <p className="text-xs text-secondary-500">Medical Imaging Marketplace</p>
      </div>
      {children}
      <p className="text-center text-secondary-400 text-xs mt-6 pb-8">
        © {new Date().getFullYear()} Sudarad. This session is end-to-end encrypted.
      </p>
    </div>
  </div>
);

/**
 * Public landing page for a doctor-consult link shared alongside a finished
 * report: verifies the link token, lets the referring doctor identify
 * themselves, then opens a live chat with the reporting radiologist over a
 * Socket.IO connection (separate from the in-app `useCollaboration` socket,
 * since this visitor is never authenticated).
 */
const DoctorConsultPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') ?? '';

  const [step, setStep] = useState<Step>('verifying');
  const [consultInfo, setConsultInfo] = useState<ConsultInfo | null>(null);

  const [doctorName, setDoctorName] = useState('');
  const [doctorEmail, setDoctorEmail] = useState('');
  const [firstMessage, setFirstMessage] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // 1. Verify token on mount
  useEffect(() => {
    if (!urlToken) { setStep('invalid'); return; }

    publicApi
      .get<ConsultInfo>('/doctor-consult/verify', { params: { token: urlToken } })
      .then(({ data }) => {
        setConsultInfo(data);
        setStep('form');
      })
      .catch(() => setStep('invalid'));
  }, [urlToken]);

  // 2. Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 3. Connect socket when entering chat
  useEffect(() => {
    if (step !== 'chatting' || !sessionId) return;

    const serverRoot = API_BASE.replace(/\/api\/v1\/?$/, '');
    const socket = io(`${serverRoot}/doctor-consult`, { transports: ['websocket'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('joinSession', { sessionId });
    });

    socket.on('newMessage', (message: Message) => {
      setMessages((prev) => {
        if (message.id && prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
    });

    socket.on('radiologistTyping', () => {
      setIsTyping(true);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => setIsTyping(false), 3000);
    });

    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [step, sessionId]);

  // 4. Start consultation — create session then send first message
  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!doctorName.trim() || !firstMessage.trim()) return;
    setFormLoading(true);
    try {
      const { data: sessionData } = await publicApi.post<{ sessionId: string }>(
        '/doctor-consult/session/start',
        { token: urlToken, doctorName: doctorName.trim(), doctorEmail: doctorEmail.trim() || undefined },
      );

      const sid = sessionData.sessionId;
      if (!sid) throw new Error('No session ID in response');
      setSessionId(sid);

      const { data: firstMsg } = await publicApi.post<Message>(
        `/doctor-consult/session/${sid}/message`,
        { text: firstMessage.trim() },
      );
      setMessages([firstMsg]);
      setStep('chatting');
    } catch (err) {
      setFormError(
        axios.isAxiosError(err) && err.response?.status === 401
          ? 'This QR code link has expired or is invalid.'
          : 'Failed to start the consultation. Please try again.',
      );
    } finally {
      setFormLoading(false);
    }
  };

  // 5. Send text message
  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || sending || !sessionId) return;
    setInputText('');
    setSending(true);
    try {
      const { data: msg } = await publicApi.post<Message>(
        `/doctor-consult/session/${sessionId}/message`,
        { text },
      );
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    } catch {
      // silently ignore — user can retry
    } finally {
      setSending(false);
    }
  };

  // 6. Upload file
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sessionId) return;
    e.target.value = '';

    setUploadError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const { data: msg } = await publicApi.post<Message>(
        `/doctor-consult/session/${sessionId}/upload`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Failed to upload file.'));
      setTimeout(() => setUploadError(''), 5000);
    } finally {
      setUploading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  // Paste image from clipboard (Ctrl+V / mobile long-press paste)
  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData.items);
    const imageItem = items.find((i) => i.type.startsWith('image/'));
    if (!imageItem || !sessionId) return;
    e.preventDefault();
    const file = imageItem.getAsFile();
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file, `paste-${Date.now()}.png`);
      const { data: msg } = await publicApi.post<Message>(
        `/doctor-consult/session/${sessionId}/upload`,
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Failed to upload pasted image.'));
      setTimeout(() => setUploadError(''), 5000);
    } finally {
      setUploading(false);
    }
  };

  if (step === 'verifying') {
    return (
      <Shell>
        <div className="bg-slate-100 rounded-3xl shadow-xl p-10 text-center space-y-4">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-blue-600 border-t-transparent mx-auto" />
          <p className="text-secondary-600 text-sm">Verifying your consultation link…</p>
        </div>
      </Shell>
    );
  }

  if (step === 'invalid') {
    return (
      <Shell>
        <div className="bg-slate-100 rounded-3xl shadow-xl p-10 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 rounded-full">
            <AlertCircle size={32} className="text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-secondary-900">Link expired or invalid</h2>
          <p className="text-secondary-500 text-sm leading-relaxed">
            This QR code link has expired or is invalid.<br />
            Please ask for a new report with a fresh QR code.
          </p>
        </div>
      </Shell>
    );
  }

  if (step === 'form') {
    return (
      <Shell>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-100 rounded-3xl shadow-xl overflow-hidden"
        >
          <div className="bg-linear-to-r from-blue-600 to-blue-800 px-6 py-5 flex items-center gap-4">
            <div className="shrink-0 w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-white font-bold text-lg">
              {initials(consultInfo!.radiologistName)}
            </div>
            <div>
              <p className="text-white font-semibold">{consultInfo!.radiologistName}</p>
              <p className="text-white/70 text-sm">{consultInfo!.radiologistSpecialization}</p>
            </div>
            <Stethoscope size={20} className="ms-auto text-white/60" />
          </div>

          <div className="p-6 space-y-6">
            {consultInfo!.reportSummary && (
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
                <p className="text-xs font-semibold text-blue-700 mb-1 uppercase tracking-wide">Report Summary</p>
                <p className="text-sm text-secondary-700 leading-relaxed">{consultInfo!.reportSummary}</p>
              </div>
            )}

            <div>
              <h2 className="text-lg font-bold text-secondary-900 mb-1">Start a Consultation</h2>
              <p className="text-secondary-500 text-sm">
                Introduce yourself and send your first question to the radiologist.
              </p>
            </div>

            {formError && (
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2"
              >
                <AlertCircle size={16} className="text-red-500 shrink-0" />
                <p className="text-red-600 text-sm">{formError}</p>
              </motion.div>
            )}

            <form onSubmit={handleStart} className="space-y-4">
              <div>
                <label htmlFor="doctor-consult-name" className="block text-sm font-medium text-secondary-700 mb-1">
                  Your Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={18} />
                  <input
                    id="doctor-consult-name"
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="Dr. Jane Smith"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="doctor-consult-email" className="block text-sm font-medium text-secondary-700 mb-1">
                  Your Email <span className="text-secondary-400 font-normal">(optional)</span>
                </label>
                <div className="relative">
                  <Mail className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={18} />
                  <input
                    id="doctor-consult-email"
                    type="email"
                    value={doctorEmail}
                    onChange={(e) => setDoctorEmail(e.target.value)}
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="jane@clinic.com"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="doctor-consult-question" className="block text-sm font-medium text-secondary-700 mb-1">
                  Your Question <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <MessageSquare className="absolute start-3 top-3 text-secondary-400" size={18} />
                  <textarea
                    id="doctor-consult-question"
                    rows={3}
                    value={firstMessage}
                    onChange={(e) => setFirstMessage(e.target.value)}
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="What would you like to discuss about this report?"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="ghost"
                disabled={formLoading || !doctorName.trim() || !firstMessage.trim()}
                className={cn(
                  'w-full py-3 px-4 bg-linear-to-r from-blue-600 to-blue-800 text-white',
                  'hover:from-blue-700 hover:to-blue-900 transition-all duration-200',
                  'gap-2',
                )}
              >
                {formLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                    Starting…
                  </>
                ) : (
                  'Start Consultation'
                )}
              </Button>
            </form>
          </div>
        </motion.div>
      </Shell>
    );
  }

  // Chat view
  return (
    <Shell>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-slate-100 rounded-3xl shadow-xl overflow-hidden flex flex-col"
        style={{ height: 'calc(100vh - 160px)', minHeight: '480px' }}
      >
        {/* Header */}
        <div className="bg-linear-to-r from-blue-600 to-blue-800 px-5 py-4 flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white font-bold text-sm shrink-0">
            {initials(consultInfo!.radiologistName)}
          </div>
          <div className="min-w-0">
            <p className="text-white font-semibold text-sm truncate">{consultInfo!.radiologistName}</p>
            <p className="text-white/70 text-xs truncate">{consultInfo!.radiologistSpecialization}</p>
          </div>
          <div className="ms-auto flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            <span className="text-white/70 text-xs">Live</span>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.map((msg, i) => {
            const isDoctor = msg.senderType === 'doctor';
            return (
              <motion.div
                key={msg.id ?? i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn('flex', isDoctor ? 'justify-end' : 'justify-start')}
              >
                <div className={cn('max-w-[78%] space-y-1', isDoctor ? 'items-end flex flex-col' : 'items-start flex flex-col')}>
                  {!isDoctor && (
                    <p className="text-xs text-secondary-500 ms-1">{consultInfo!.radiologistName}</p>
                  )}
                  {msg.text && (
                    <div className={cn(
                      'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                      isDoctor
                        ? 'bg-blue-600 text-white rounded-tr-sm'
                        : 'bg-secondary-100 text-secondary-900 rounded-tl-sm',
                    )}>
                      {msg.text}
                    </div>
                  )}
                  {msg.fileUrl && <FileAttachment msg={msg} isDoctor={isDoctor} />}
                  <p className={cn('text-xs text-secondary-400', isDoctor ? 'text-end me-1' : 'ms-1')}>
                    {format(new Date(msg.sentAt), 'HH:mm', { locale: dateFnsLocale() })}
                  </p>
                </div>
              </motion.div>
            );
          })}

          <AnimatePresence>
            {isTyping && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="flex items-center gap-2"
              >
                <div className="bg-secondary-100 rounded-2xl rounded-tl-sm px-4 py-2.5 flex gap-1 items-center">
                  {[0, 150, 300].map((delay) => (
                    <span
                      key={delay}
                      className="w-1.5 h-1.5 rounded-full bg-secondary-400 animate-bounce"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={messagesEndRef} />
        </div>

        {/* Upload error banner */}
        <AnimatePresence>
          {uploadError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="px-4 overflow-hidden"
            >
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 mb-2">
                <AlertCircle size={14} className="shrink-0" />
                {uploadError}
                <Button variant="link" onClick={() => setUploadError('')} className="ms-auto text-red-400 hover:text-red-600">
                  <X size={14} />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input */}
        <div className="border-t border-secondary-100 p-4 shrink-0">
          <div className="flex items-end gap-2">
            {/* Hidden file inputs */}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.txt"
              onChange={handleFileChange}
            />
            <input
              ref={imageInputRef}
              type="file"
              className="hidden"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
            />
            {/* Image button */}
            <Button
              variant="ghost"
              icon
              size="lg"
              onClick={() => imageInputRef.current?.click()}
              disabled={uploading}
              title="Upload image or take photo"
              className="text-secondary-400 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-40 shrink-0"
            >
              {uploading
                ? <LoaderCircle size={18} className="animate-spin" />
                : <ImageIcon size={18} />
              }
            </Button>
            {/* Attach file button */}
            <Button
              variant="ghost"
              icon
              size="lg"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Attach PDF or document"
              className="text-secondary-400 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-40 shrink-0"
            >
              <Paperclip size={18} />
            </Button>

            <textarea
              rows={1}
              placeholder="Type your message… (Ctrl+V to paste image)"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              className="flex-1 resize-none px-3 py-2 text-sm border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <Button
              variant="primary"
              icon
              size="lg"
              onClick={handleSend}
              disabled={!inputText.trim() || sending}
              className="disabled:opacity-40 shrink-0"
              aria-label="Send"
            >
              {sending
                ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Send size={18} />
              }
            </Button>
          </div>
          <p className="text-xs text-secondary-400 mt-1">Enter to send · Shift+Enter for newline · 🖼 image · 📎 PDF/doc · Ctrl+V paste</p>
        </div>
      </motion.div>
    </Shell>
  );
};

export default DoctorConsultPage;

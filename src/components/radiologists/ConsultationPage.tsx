import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { toast } from 'react-toastify';
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock3, Eye, EyeOff, Send, Star } from 'lucide-react';
import { cn } from '../../lib/utils';
import { format, isToday, isYesterday } from '../../lib/dateTime';
import { dateFnsLocale } from '../../lib/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useCollaboration } from '../../hooks/useCollaboration';
import {
  getConsultation,
  rateConsultation,
  resolveConsultation,
  respondToConsultation,
} from '../../api/collaboration';
import type { Consultation } from '../../api/collaboration';
import { markConsultationNotificationsRead } from '../../lib/notificationRoute';
import { OHIFViewer } from '../common/OHIFViewer';
import Button from '../common/Button';

/** `respond` with this text is how the app records "accepted" (see the dashboard inbox and StudyDetails). */
const ACCEPTED_RESPONSE = 'Accepted';

type LoadState = 'loading' | 'ready' | 'forbidden' | 'notfound' | 'error';

interface BubbleProps {
  text: string;
  sentAt: string;
  isSelf: boolean;
  initials: string;
}

const Bubble: React.FC<BubbleProps> = ({ text, sentAt, isSelf, initials }) => {
  const { t } = useTranslation('studies');
  const d = new Date(sentAt);
  const stamp = Number.isNaN(d.getTime())
    ? ''
    : isToday(d)
      ? format(d, 'HH:mm', { locale: dateFnsLocale() })
      : isYesterday(d)
        ? `${t('details.yesterday')} · ${format(d, 'HH:mm', { locale: dateFnsLocale() })}`
        : format(d, 'MMM d · HH:mm', { locale: dateFnsLocale() });
  return (
    <div className={cn('flex items-end gap-2 w-full', isSelf ? 'justify-end' : 'justify-start')}>
      {!isSelf && (
        <div className="w-7 h-7 rounded-full bg-linear-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
          {initials}
        </div>
      )}
      <div
        className={cn(
          'max-w-[75%] rounded-2xl px-3 py-2.5 shadow-sm flex flex-col',
          isSelf
            ? 'bg-blue-600 text-white rounded-br-sm'
            : 'bg-slate-100 border border-secondary-100 text-secondary-900 rounded-bl-sm',
        )}
      >
        <p className="text-xs leading-relaxed wrap-break-word whitespace-pre-wrap">{text}</p>
        <p className={cn('text-[10px] mt-1.5 self-end whitespace-nowrap', isSelf ? 'text-blue-100' : 'text-secondary-400')}>
          {stamp}
        </p>
      </div>
    </div>
  );
};

/**
 * One radiologist-to-radiologist consultation, for either party: the original
 * request, the live chat, the case (read-only, patient identity masked) with
 * the DICOM viewer, and the lifecycle actions — accept, send a final answer,
 * resolve, rate. This is where every CONSULTATION_* notification, push and
 * dashboard button lands, so a consultant never needs to have claimed the study.
 *
 * Access is enforced by the API: the consultation and its chat are only
 * returned to the two parties, and the viewer token is only issued to the
 * consultant while the consultation is unresolved. This page merely reflects it.
 */
const ConsultationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation(['studies', 'common']);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  // The dashboard's "View study" button links with #case to open the images straight away.
  const [showViewer, setShowViewer] = useState(location.hash === '#case');
  const [viewerFailed, setViewerFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState<'accept' | 'answer' | 'resolve' | 'rate' | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoadState('loading');
      try {
        setConsultation(await getConsultation(id));
        setLoadState('ready');
      } catch (err) {
        if (silent) return; // a failed background refresh keeps what's on screen
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        setLoadState(status === 403 ? 'forbidden' : status === 404 ? 'notfound' : 'error');
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Clear this consultation's unread notifications however the user got here.
  useEffect(() => {
    if (id) void markConsultationNotificationsRead(id);
  }, [id]);

  const { connected, messages, consultationUpdate, error: chatError, sendMessage } = useCollaboration({
    consultationId: loadState === 'ready' ? id : undefined,
  });

  // The other party accepted / answered / resolved — re-read the consultation.
  useEffect(() => {
    if (consultationUpdate) void load(true);
  }, [consultationUpdate, load]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages]);

  if (loadState === 'loading') {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (loadState !== 'ready' || !consultation) {
    const message =
      loadState === 'forbidden'
        ? t('studies:consultation.noAccess')
        : loadState === 'notfound'
          ? t('studies:consultation.notFound')
          : t('studies:consultation.loadFailed');
    return (
      <div className="card p-10 text-center space-y-4" role="alert">
        <AlertTriangle className="mx-auto text-amber-500" size={40} />
        <p className="text-secondary-700">{message}</p>
        <div className="flex justify-center gap-3">
          {loadState === 'error' && (
            <Button variant="primary" onClick={() => void load()}>
              {t('studies:consultation.retry')}
            </Button>
          )}
          <Button variant="secondary" onClick={() => navigate('/radiologist/dashboard')}>
            {t('studies:consultation.backToDashboard')}
          </Button>
        </div>
      </div>
    );
  }

  const requester = consultation.requestingRadiologist;
  const consultant = consultation.consultingRadiologist;
  const isConsultant = consultant?.user?.id === user?.id || (!!user?.email && consultant?.user?.email === user.email);
  const isRequester = !isConsultant && (requester?.user?.id === user?.id || requester?.user?.email === user?.email);
  const other = isConsultant ? requester : consultant;
  const myRadiologistId = (isConsultant ? consultant : requester)?.id;
  const otherInitials = `${other?.user?.firstName?.[0] ?? ''}${other?.user?.lastName?.[0] ?? ''}`.toUpperCase();

  const resolved = consultation.isResolved;
  const accepted = !!consultation.response;
  const finalAnswer = consultation.response && consultation.response !== ACCEPTED_RESPONSE ? consultation.response : null;
  const study = consultation.study;
  // A consultant's image access ends with the consultation (enforced server-side too).
  const canViewImages = !(isConsultant && resolved);
  const originalRequest = consultation.message?.split('\n\n[')[0].trim() ?? '';

  const isSelf = (m: { senderUserId?: string; senderId: string }) =>
    m.senderUserId ? m.senderUserId === user?.id : !!myRadiologistId && m.senderId === myRadiologistId;

  /** Runs a lifecycle action, then re-reads the consultation. Resolves true on success. */
  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<unknown>, failKey: string): Promise<boolean> => {
    setBusy(kind);
    try {
      await action();
      await load(true);
      return true;
    } catch (err) {
      console.error(`Consultation ${kind} failed:`, err);
      toast.error(t(failKey));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleSend = () => {
    const text = draft.trim();
    if (!text || !connected) return;
    sendMessage(text);
    setDraft('');
  };

  const statusLabel = resolved
    ? t('studies:consultation.statusResolved')
    : accepted
      ? t('studies:consultation.statusActive')
      : t('studies:consultation.statusPending');

  const infoRows: Array<[string, string | undefined]> = [
    [t('studies:consultation.modality'), [study?.modality, study?.modalitySubtype].filter(Boolean).join(' · ') || undefined],
    [t('studies:consultation.center'), study?.center?.name],
    [
      t('studies:consultation.ageGender'),
      [study?.patientAge != null ? String(study.patientAge) : '', study?.patientGender ?? ''].filter(Boolean).join(' / ') || undefined,
    ],
    [
      t('studies:consultation.uploaded'),
      study?.createdAt ? format(new Date(study.createdAt), 'MMM d, yyyy', { locale: dateFnsLocale() }) : undefined,
    ],
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          icon
          size="md"
          onClick={() => navigate('/radiologist/dashboard')}
          aria-label={t('studies:consultation.backToDashboard')}
          className="rtl:rotate-180"
        >
          <ArrowLeft size={18} />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-secondary-900 truncate">
            {t(isConsultant ? 'studies:consultation.requestFrom' : 'studies:consultation.consultationWith', {
              firstName: other?.user?.firstName ?? '',
              lastName: other?.user?.lastName ?? '',
            })}
          </h1>
        </div>
        <span
          className={cn(
            'shrink-0 text-xs font-semibold rounded-full px-3 py-1',
            resolved
              ? 'bg-green-100 text-green-700'
              : accepted
                ? 'bg-blue-100 text-blue-700'
                : 'bg-orange-100 text-orange-700',
          )}
        >
          {statusLabel}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Case */}
        <section className="lg:col-span-3 space-y-4" aria-label={t('studies:consultation.caseTitle')}>
          <div className="card p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-secondary-900">{t('studies:consultation.caseTitle')}</h2>
                <p className="text-xs text-secondary-500 mt-0.5">{t('studies:consultation.readOnlyNote')}</p>
              </div>
              <div className="flex flex-wrap gap-1.5 justify-end">
                {study?.isUrgent && (
                  <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 bg-red-100 text-red-700">
                    {t('studies:consultation.urgent')}
                  </span>
                )}
                {study?.isTumorCase && (
                  <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 bg-amber-100 text-amber-700">
                    {t('studies:consultation.tumorCase')}
                  </span>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {infoRows
                .filter(([, value]) => !!value)
                .map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-secondary-400">{label}</dt>
                    <dd className="text-secondary-800">{value}</dd>
                  </div>
                ))}
            </dl>
            {study?.description && <p className="text-sm text-secondary-600 wrap-break-word">{study.description}</p>}

            {canViewImages ? (
              <Button
                variant={showViewer ? 'secondary' : 'primary'}
                onClick={() => {
                  setShowViewer((v) => !v);
                  setViewerFailed(false);
                }}
                className="gap-2"
              >
                {showViewer ? <EyeOff size={16} /> : <Eye size={16} />}
                {showViewer ? t('studies:consultation.hideImages') : t('studies:consultation.showImages')}
              </Button>
            ) : (
              <p className="text-sm text-secondary-500">{t('studies:consultation.imagesEnded')}</p>
            )}
          </div>

          {canViewImages && showViewer && (
            <div className="space-y-2">
              <OHIFViewer studyId={consultation.studyId} onError={() => setViewerFailed(true)} />
              {viewerFailed && <p className="text-xs text-red-600">{t('studies:consultation.imagesFailed')}</p>}
            </div>
          )}
        </section>

        {/* Conversation */}
        <section
          className="lg:col-span-2 card flex flex-col overflow-hidden min-h-120 max-h-[75vh]"
          aria-label={t('studies:consultation.title')}
        >
          <div className="flex-1 overflow-y-auto bg-slate-50 px-4 py-4 space-y-3 min-h-0">
            {originalRequest && (
              <div className="space-y-1">
                <p className="text-[10px] font-semibold text-secondary-400 uppercase tracking-wide">
                  {t('studies:consultation.originalRequest')}
                </p>
                <Bubble
                  text={originalRequest}
                  sentAt={consultation.createdAt}
                  isSelf={isRequester}
                  initials={isRequester ? '' : otherInitials}
                />
              </div>
            )}

            {!accepted && !resolved && isConsultant && (
              <p className="text-xs text-secondary-500">{t('studies:consultation.acceptToChat')}</p>
            )}
            {!accepted && !resolved && isRequester && (
              <div className="flex items-center gap-2 text-secondary-500">
                <Clock3 size={16} className="text-amber-500" />
                <p className="text-xs">
                  {t('studies:details.awaitingResponse')} —{' '}
                  {t('studies:details.hasBeenNotified', {
                    firstName: consultant?.user?.firstName ?? '',
                    lastName: consultant?.user?.lastName ?? '',
                  })}
                </p>
              </div>
            )}

            {accepted &&
              messages.map((m, idx) => (
                <Bubble
                  key={`${m.message.sentAt}-${idx}`}
                  text={m.message.text}
                  sentAt={m.message.sentAt}
                  isSelf={isSelf(m)}
                  initials={otherInitials}
                />
              ))}

            {finalAnswer && (
              <div className="rounded-2xl border border-green-200 bg-green-50 p-3">
                <p className="text-[10px] font-semibold text-green-700 uppercase tracking-wide mb-1">
                  {t('studies:consultation.consultantAnswer', {
                    firstName: consultant?.user?.firstName ?? '',
                    lastName: consultant?.user?.lastName ?? '',
                  })}
                </p>
                <p className="text-xs text-secondary-800 leading-relaxed whitespace-pre-wrap wrap-break-word">{finalAnswer}</p>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Footer: depends on role + lifecycle */}
          <div className="border-t border-secondary-100 px-4 py-3 shrink-0 bg-slate-100 space-y-2">
            {resolved ? (
              <div className="space-y-2">
                <p className="flex items-center gap-2 text-xs text-secondary-600">
                  <CheckCircle2 size={14} className="text-green-600 shrink-0" />
                  {t('studies:consultation.resolvedNotice')}
                </p>
                {isRequester &&
                  (consultation.consultationRating != null ? (
                    <p className="text-xs text-secondary-500">
                      {t('studies:details.yourRating')}: {t('studies:details.starRating', { count: consultation.consultationRating })}
                    </p>
                  ) : (
                    <div>
                      <p className="text-xs text-secondary-600 mb-1">
                        {t('studies:details.howWasConsultation', { firstName: consultant?.user?.firstName ?? '' })}
                      </p>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Button
                            key={s}
                            variant="ghost"
                            icon
                            size="xs"
                            disabled={busy === 'rate'}
                            onClick={() => void run('rate', () => rateConsultation(consultation.id, s), 'studies:consultation.rateFailed')}
                            aria-label={t('studies:details.starRating', { count: s })}
                          >
                            <Star size={18} className="text-amber-400" />
                          </Button>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            ) : !accepted ? (
              isConsultant && (
                <Button
                  variant="primary"
                  className="w-full gap-2"
                  disabled={busy === 'accept'}
                  onClick={() =>
                    void run(
                      'accept',
                      () => respondToConsultation(consultation.id, { response: ACCEPTED_RESPONSE, isResolved: false }),
                      'studies:consultation.acceptFailed',
                    )
                  }
                >
                  <CheckCircle2 size={16} />
                  {busy === 'accept' ? t('studies:details.accepting') : t('studies:details.acceptAndStartChat')}
                </Button>
              )
            ) : (
              <>
                {chatError && <p className="text-xs text-red-500">{chatError}</p>}
                <div className="flex items-end gap-2">
                  <textarea
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    disabled={!connected}
                    placeholder={connected ? t('studies:details.typeMessage') : t('studies:details.connecting')}
                    aria-label={t('studies:details.typeMessage')}
                    className="flex-1 resize-none px-3 py-2.5 text-xs border border-secondary-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 bg-slate-50"
                  />
                  <Button
                    variant="primary"
                    icon
                    size="lg"
                    onClick={handleSend}
                    disabled={!draft.trim() || !connected}
                    aria-label={t('studies:details.send')}
                    className="rounded-2xl shrink-0"
                  >
                    <Send size={14} />
                  </Button>
                </div>

                {isConsultant && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold text-secondary-500">{t('studies:consultation.finalAnswerTitle')}</p>
                    <textarea
                      rows={2}
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder={t('studies:consultation.finalAnswerPlaceholder')}
                      aria-label={t('studies:consultation.finalAnswerTitle')}
                      className="w-full resize-none px-3 py-2 text-xs border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                    />
                    <Button
                      variant="success"
                      size="xs"
                      disabled={!answer.trim() || busy === 'answer'}
                      onClick={() =>
                        void run(
                          'answer',
                          () => respondToConsultation(consultation.id, { response: answer.trim(), isResolved: true }),
                          'studies:consultation.answerFailed',
                        ).then((ok) => {
                          if (ok) setAnswer('');
                        })
                      }
                    >
                      {busy === 'answer' ? t('studies:consultation.sendingAnswer') : t('studies:consultation.sendFinalAnswer')}
                    </Button>
                  </div>
                )}

                {isRequester && (
                  <Button
                    variant="link"
                    disabled={busy === 'resolve'}
                    onClick={() => void run('resolve', () => resolveConsultation(consultation.id), 'studies:consultation.resolveFailed')}
                    className="w-full py-1 text-[11px] font-medium text-secondary-500 hover:text-secondary-700"
                  >
                    {busy === 'resolve' ? t('studies:details.resolving') : t('studies:details.markAsResolved')}
                  </Button>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default ConsultationPage;

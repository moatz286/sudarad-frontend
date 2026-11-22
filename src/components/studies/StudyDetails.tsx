import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { showReportMotivation, showClaimMotivation } from '../common/MotivationalToast';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  Ban,
  CheckCircle2,
  Clock3,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  LoaderCircle,
  MessageSquare,
  Mic,
  MicOff,
  PlayCircle,
  Search,
  Send,
  ShieldCheck,
  Star,
  Stethoscope,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format, isToday, isYesterday } from '../../lib/dateTime';
import type { Radiologist, ReleaseStatusInfo, Report, SpeechToTextState, Study } from '../../types';
import { formatDictation, type DictationLang } from '../../utils/dictationCommands';
import axios from 'axios';
import api from '../../api/axios';
import * as studiesApi from '../../api/studies';
import * as reportsApi from '../../api/reports';
import { getConsultUrl, listMyTemplates, createMyTemplate, extractTemplateText, createRegistrarReport, type SavedTemplate } from '../../api/reports';
import { useAuth } from '../../hooks/useAuth';
import { cn, getErrorMessage } from '../../lib/utils';
import { dateFnsLocale } from '../../lib/formatters';
import { getTemplatesForModality } from '../../lib/reportTemplates';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import { deleteStudy } from '../../api/studies';
import { OHIFViewer } from '../common/OHIFViewer';
import WeasisViewerButton from './WeasisViewerButton';
import { useCollaboration } from '../../hooks/useCollaboration';
import ReportPreviewModal from './ReportPreviewModal';
import {
  getStudyConsultations,
  getAvailableConsultants,
  requestConsultation,
  respondToConsultation,
  resolveConsultation,
  rateConsultation,
} from '../../api/collaboration';
import type { Consultation } from '../../api/collaboration';
import Button from '../common/Button';
import ReportPrivacyNotice from '../common/ReportPrivacyNotice';
import ConsentBadge from '../common/ConsentBadge';
import { useConsentConfirmGate } from '../../hooks/useConsentConfirmGate';

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

interface BrowserSpeechRecognitionEvent {
  /** Lowest index in `results` that changed in this event. */
  resultIndex: number;
  results: {
    [key: number]: {
      [key: number]: { transcript: string };
      isFinal?: boolean;
      length: number;
    };
    length: number;
  };
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
}

/**
 * The main radiologist workspace for a single study: embedded DICOM viewer
 * ({@link OHIFViewer}), report editor (with saved templates and
 * speech-to-text dictation via the browser's `SpeechRecognition` API),
 * peer-consultation panel (live chat through `useCollaboration`), bookmark
 * toggle, and study lifecycle actions (claim/start/delete). Also handles the
 * registrar path — drafting a report for specialist approval via
 * `createRegistrarReport` — and doctor-consult URL resolution for sharing a
 * finished report.
 */
const StudyDetails: React.FC = () => {
  const { t, i18n } = useTranslation(['studies', 'common']);
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { status: verificationStatus } = useVerificationStatus();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [study, setStudy] = useState<Study | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [elapsed, setElapsed] = useState(0); // seconds since claim
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const [reportContent, setReportContent] = useState('');
  const [reportImpression, setReportImpression] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [draftSaved, setDraftSaved] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [showPreview, setShowPreview] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);
  const templateFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingTemplate, setUploadingTemplate] = useState(false);
  const [templateUploadError, setTemplateUploadError] = useState('');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);
  const [releaseStatus, setReleaseStatus] = useState<ReleaseStatusInfo | null>(null);
  const [releaseActionLoading, setReleaseActionLoading] = useState(false);
  const [showReleaseDialog, setShowReleaseDialog] = useState(false);
  const [showRevokeDialog, setShowRevokeDialog] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');
  const consentGate = useConsentConfirmGate(!!releaseStatus?.consentCaptured);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [collabTab, setCollabTab] = useState<0 | 1>(0);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);
  const [availableConsultants, setAvailableConsultants] = useState<Radiologist[]>([]);
  const [selectedConsultantId, setSelectedConsultantId] = useState('');
  const [consultationMsg, setConsultationMsg] = useState('');
  const [requestingConsultation, setRequestingConsultation] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);
  const [isRating, setIsRating] = useState(false);
  const [speechState, setSpeechState] = useState<SpeechToTextState>({
    supported: false,
    listening: false,
    transcript: '',
  });
  // Dictation language follows the UI language by default; the radiologist can
  // switch it (e.g. Arabic UI but English medical terms) with the EN/عربي toggle.
  const [dictationLang, setDictationLang] = useState<DictationLang>(() =>
    i18n.language?.startsWith('ar') ? 'ar-SA' : 'en-US',
  );
  // `speechState.transcript` is the raw engine text; voice commands ("full
  // stop", "new line") are applied here, on the way out.
  const dictationText = useMemo(
    () => formatDictation(speechState.transcript, dictationLang),
    [speechState.transcript, dictationLang],
  );

  const [bookmarkId, setBookmarkId] = useState<string | null>(null);
  const [showBookmarkModal, setShowBookmarkModal] = useState(false);
  const [bookmarkNotes, setBookmarkNotes] = useState('');
  const [bookmarking, setBookmarking] = useState(false);
  const [studyViewerUrl, setStudyViewerUrl] = useState<string | undefined>();
  const [studyConsultUrl, setStudyConsultUrl] = useState<string | undefined>();

  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  /** Language the recognition instance should use (read when it is created). */
  const dictationLangRef = useRef<DictationLang>(dictationLang);
  // Dictation bookkeeping (see the speech effect below).
  /** True from Start until the user presses Stop — engines also end on their own after silence. */
  const wantListeningRef = useRef(false);
  /** Text the engine has committed (isFinal). */
  const finalTranscriptRef = useRef('');
  /** The in-progress guess; replaced (never appended) on every update. */
  const interimTranscriptRef = useRef('');
  /** Whether the current recognition session produced any result yet. */
  const gotResultRef = useRef(false);
  /** Consecutive sessions that ended without any speech (stops the auto-restart loop). */
  const idleRestartsRef = useRef(0);
  const isRadiologist = user?.role === 'RADIOLOGIST';
  const isRegistrar = user?.role === 'REGISTRAR';
  /** Radiologists and registrars never see the study's total price — only their own share of it. */
  const seesShareOnly = isRadiologist || isRegistrar;
  const isCenterAdmin = user?.role === 'MEDICAL_CENTER_ADMIN';

  // Join the selected consultation's socket room (or nothing if none selected)
  const { connected, messages: realtimeMessages, error: chatError, sendMessage } =
    useCollaboration({ consultationId: activeConsultation?.id });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [realtimeMessages]);

  // Restore draft from localStorage when study loads
  useEffect(() => {
    if (!id) return;
    const saved = localStorage.getItem(`report_draft_${id}`);
    if (saved) {
      try {
        const { content, impression } = JSON.parse(saved);
        if (content) setReportContent(content);
        if (impression) setReportImpression(impression);
        setDraftSaved('saved');
      } catch { /* ignore corrupt draft */ }
    }
  }, [id]);

  // Debounced autosave — 1.5 s after the user stops typing
  useEffect(() => {
    if (!id || (!reportContent && !reportImpression)) return;
    setDraftSaved('saving');
    const timer = setTimeout(() => {
      localStorage.setItem(`report_draft_${id}`, JSON.stringify({ content: reportContent, impression: reportImpression }));
      setDraftSaved('saved');
    }, 1500);
    return () => clearTimeout(timer);
  }, [id, reportContent, reportImpression]);

  // Speech recognition setup
  useEffect(() => {
    const SpeechRecognitionConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionConstructor) {
      setSpeechState({
        supported: false,
        listening: false,
        transcript: '',
        error: t('studies:details.speechNotAvailable'),
      });
      return;
    }

    const recognition = new SpeechRecognitionConstructor();
    // Android Chrome's continuous mode is unreliable: every interim update shows
    // up as a separate result entry and finals can repeat. So on Android we run
    // one utterance per session (a single result entry) and restart ourselves in
    // `onend` — see the auto-restart below. Desktop keeps true continuous mode.
    const isAndroid = /android/i.test(navigator.userAgent);
    recognition.continuous = !isAndroid;
    recognition.interimResults = true;
    recognition.lang = dictationLangRef.current;

    // The transcript is final text + the current interim guess. It must NOT be
    // rebuilt by concatenating every `event.results[i]`: on Android Chrome each
    // interim update arrives as a *new* result entry (a longer version of the
    // same phrase), so concatenating them repeats the phrase over and over
    // with no spaces ("therethere isthere is only...").
    const publish = () => {
      const text = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
      setSpeechState((prev) => ({ ...prev, supported: true, transcript: text }));
    };

    // Keep any unfinished interim text if the engine stops before finalizing it.
    const commitInterim = () => {
      if (!interimTranscriptRef.current) return;
      finalTranscriptRef.current = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
      interimTranscriptRef.current = '';
      publish();
    };

    recognition.onstart = () => {
      gotResultRef.current = false;
      setSpeechState((prev) => ({ ...prev, supported: true, listening: true, error: undefined }));
    };

    recognition.onend = () => {
      commitInterim();

      // Several silent sessions in a row → the user walked away; stop instead
      // of looping (and beeping on Android) forever.
      idleRestartsRef.current = gotResultRef.current ? 0 : idleRestartsRef.current + 1;
      if (idleRestartsRef.current >= 3) wantListeningRef.current = false;

      // Browsers end a session by themselves after a pause; keep dictating
      // unless the user pressed Stop (or an error cleared the flag).
      if (wantListeningRef.current) {
        setTimeout(() => {
          if (!wantListeningRef.current) return;
          try {
            recognition.start();
          } catch {
            wantListeningRef.current = false;
            setSpeechState((prev) => ({ ...prev, supported: true, listening: false }));
          }
        }, isAndroid ? 300 : 150);
        return;
      }
      setSpeechState((prev) => ({ ...prev, supported: true, listening: false }));
    };

    recognition.onerror = (event) => {
      // Silence and restarts are routine — onend handles them.
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      wantListeningRef.current = false;
      setSpeechState((prev) => ({
        ...prev,
        supported: true,
        listening: false,
        error: event.error || t('studies:details.speechFailed'),
      }));
    };

    recognition.onresult = (event) => {
      gotResultRef.current = true;
      idleRestartsRef.current = 0;
      // Only look at what changed: finals are committed once, and the last
      // non-final entry is the current interim guess (replaced, not appended).
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        if (result.isFinal) {
          if (text) finalTranscriptRef.current = `${finalTranscriptRef.current} ${text}`.trim();
          interim = '';
        } else {
          interim = text;
        }
      }
      interimTranscriptRef.current = interim;
      publish();
    };

    speechRecognitionRef.current = recognition;
    setSpeechState((prev) => ({ ...prev, supported: true, error: undefined }));

    return () => {
      wantListeningRef.current = false;
      recognition.stop();
      speechRecognitionRef.current = null;
    };
    // Runs once on mount to set up the recognition instance — intentionally
    // not re-run on language change (see handleChangeDictationLang).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load consultations for this study whenever the study changes
  useEffect(() => {
    if (study?.id && isRadiologist) loadConsultations(study.id);
  }, [study?.id, isRadiologist]);

  // Load saved templates for radiologist
  useEffect(() => {
    if (!isRadiologist) return;
    listMyTemplates().then(setSavedTemplates).catch(() => {});
  }, [isRadiologist]);

  // Load patient-release status for the center admin's release panel.
  // Polled (not just fetched once) so the badge doesn't go stale if another
  // admin releases/revokes this study, or an auto-release fires, while this
  // page is left open — same 60s idiom used for the sidebar's pending-release
  // count and unread-message badges (see common/Layout.tsx).
  useEffect(() => {
    if (!study?.id || !isCenterAdmin || study.status !== 'COMPLETED') return;
    const studyId = study.id;
    const fetchReleaseStatus = () => {
      studiesApi.getReleaseStatus(studyId).then(setReleaseStatus).catch(() => {});
    };
    fetchReleaseStatus();
    const interval = setInterval(fetchReleaseStatus, 60_000);
    return () => clearInterval(interval);
  }, [study?.id, study?.status, isCenterAdmin]);

  // Case timer — counts up from claimedAt when study is IN_PROGRESS
  useEffect(() => {
    const claimedAt = study?.claims?.[0]?.claimedAt;
    if (!claimedAt || study?.status !== 'IN_PROGRESS') { setElapsed(0); return; }
    const start = new Date(claimedAt).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [study?.status, study?.claims]);

  // Check if this study is already bookmarked
  useEffect(() => {
    if (!study?.id || !isRadiologist) return;
    api.get('/teaching-library/favorites')
      .then(res => {
        const favs: { id: string; study?: { id: string }; studyId?: string; notes?: string }[] = res.data?.data ?? res.data ?? [];
        const match = favs.find((f) => f.study?.id === study.id || f.studyId === study.id);
        if (match) {
          setBookmarkId(match.id);
          setBookmarkNotes(match.notes ?? '');
        }
      })
      .catch(() => {});
  }, [study?.id, isRadiologist]);

  const handleBookmarkSave = async () => {
    if (!study) return;
    setBookmarking(true);
    try {
      const res = await api.post('/teaching-library/favorites', {
        studyId: study.id,
        notes: bookmarkNotes || undefined,
      });
      const created = res.data?.data ?? res.data;
      setBookmarkId(created.id);
      setShowBookmarkModal(false);
    } catch (err) {
      toast.error(getErrorMessage(err, t('studies:details.failedToSaveBookmark')), { position: 'top-center' });
    } finally {
      setBookmarking(false);
    }
  };

  const handleBookmarkRemove = async () => {
    if (!bookmarkId) return;
    setBookmarking(true);
    try {
      await api.delete(`/teaching-library/favorites/${bookmarkId}`);
      setBookmarkId(null);
      setBookmarkNotes('');
    } catch {
      // silently fail
    } finally {
      setBookmarking(false);
    }
  };

  const fetchStudyDetails = useCallback(async () => {
    setLoading(true);
    try {
      const studyData = await studiesApi.getStudyById(id!);
      setStudy(studyData);

      studiesApi.getViewerQrUrl(studyData.id)
        .then((url) => {
          if (url) setStudyViewerUrl(url);
        })
        .catch(() => {
          const ohifBase = import.meta.env.VITE_OHIF_URL ?? '';
          if (ohifBase && studyData.studyInstanceUID) {
            const fallback = `${ohifBase}/viewer?StudyInstanceUIDs=${studyData.studyInstanceUID}`;
            setStudyViewerUrl(fallback);
          }
        });

      const reportsData = await reportsApi.getStudyReports(id!);
      setReports(reportsData);

      // Fetch consultUrl from the most recent FINAL or DRAFT report
      const billableReport = reportsData.find(r => r.status === 'FINAL') ?? reportsData.find(r => r.status === 'DRAFT');
      if (billableReport) {
        getConsultUrl(billableReport.id)
          .then((url) => {
            if (url) setStudyConsultUrl(url);
          })
          .catch(() => {
            // Best-effort — no consult URL available for this report yet.
          });
      }

      const mockTemplates = getTemplatesForModality(studyData.modality);
      setSelectedTemplateId(mockTemplates[0].id);

      if (reportsData.length === 0) {
        const prefilledContent = mockTemplates[0].sections
          .map((s) => `${s.label}: ${s.placeholder || ''}`)
          .join('\n\n');
        setReportContent(prefilledContent);
      }
    } catch (fetchError) {
      console.error('Failed to load study details:', fetchError);
      setError(t('studies:details.failedToLoadDetails'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    if (id) fetchStudyDetails();
  }, [id, fetchStudyDetails]);

  const selectedTemplate = useMemo(() => {
    if (selectedTemplateId.startsWith('saved:')) return null;
    const templates = getTemplatesForModality(study?.modality || 'CT');
    return templates.find((t) => t.id === selectedTemplateId) || templates[0];
  }, [study?.modality, selectedTemplateId]);

  const handleDelete = async () => {
    try {
      await deleteStudy(id!);
      navigate('/center/studies');
    } catch (err) {
      console.error('Failed to delete study:', err);
      setError(t('studies:details.failedToDeleteStudy'));
    }
  };

  // Unlike delete, this keeps the study (and its reports/payments/claim
  // history) intact for audit — it just marks it CANCELLED and refetches
  // in place rather than navigating away.
  const handleCancelStudy = async () => {
    if (!study?.id || !cancelReason.trim()) return;
    setCancelling(true);
    try {
      await studiesApi.cancelStudy(study.id, cancelReason.trim());
      setShowCancelDialog(false);
      setCancelReason('');
      await fetchStudyDetails();
    } catch (err) {
      console.error('Failed to cancel study:', err);
      toast.error(getErrorMessage(err, t('studies:details.failedToCancelStudy')));
    } finally {
      setCancelling(false);
    }
  };

  const handleDownloadForDesktop = async () => {
    if (!study?.id || !study.studyInstanceUID) return;
    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setDownloadProgress(0);
    try {
      await studiesApi.downloadStudyForDesktopViewer(study.id, study.studyInstanceUID, setDownloadProgress, controller.signal);
    } catch (err) {
      if (!axios.isCancel(err)) {
        toast.error(getErrorMessage(err, t('studies:details.failedToDownloadForDesktop')));
      }
    } finally {
      downloadAbortRef.current = null;
      setDownloadProgress(null);
    }
  };

  const handleCancelDownload = () => {
    downloadAbortRef.current?.abort();
  };

  const handleRelease = async () => {
    if (!study?.id) return;
    setReleaseActionLoading(true);
    try {
      const updated = await studiesApi.releaseStudy(study.id, consentGate.confirmed);
      setReleaseStatus(updated);
      setShowReleaseDialog(false);
      consentGate.reset();
      toast.success(t('studies:details.releaseSuccess'), { position: 'top-center' });
    } catch (err) {
      toast.error(getErrorMessage(err, t('studies:details.releaseFailed')), { position: 'top-center' });
    } finally {
      setReleaseActionLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!study?.id || !revokeReason.trim()) return;
    setReleaseActionLoading(true);
    try {
      const updated = await studiesApi.revokeRelease(study.id, revokeReason.trim());
      setReleaseStatus(updated);
      setShowRevokeDialog(false);
      setRevokeReason('');
      toast.success(t('studies:details.revokeSuccess'), { position: 'top-center' });
    } catch (err) {
      toast.error(getErrorMessage(err, t('studies:details.revokeFailed')), { position: 'top-center' });
    } finally {
      setReleaseActionLoading(false);
    }
  };

  const handleClaim = async () => {
    try {
      await studiesApi.claimStudy(id!);
      showClaimMotivation();
      fetchStudyDetails();
    } catch (err) {
      toast.error(getErrorMessage(err, t('studies:details.failedToClaimStudy')), { position: 'top-center' });
      console.error('Failed to claim study:', err);
    }
  };

  const handleStart = async () => {
    try {
      await studiesApi.startStudy(id!);
      fetchStudyDetails();
    } catch (err) {
      console.error('Failed to start study:', err);
    }
  };

  // Upload a PDF/DOCX/TXT report template: the server extracts its text, which
  // becomes a saved template (so it shows up in "My templates") and pre-fills
  // the report body.
  const handleTemplateFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !study) return;
    setUploadingTemplate(true);
    setTemplateUploadError('');
    try {
      const { text } = await extractTemplateText(file);
      const title = file.name.replace(/\.[^.]+$/, '') || file.name;
      const created = await createMyTemplate({ title, modality: study.modality, content: text });
      setSavedTemplates((prev) => [created, ...prev]);
      setSelectedTemplateId(`saved:${created.id}`);
      setReportContent(text);
    } catch (err) {
      setTemplateUploadError(getErrorMessage(err, t('studies:details.templateUploadFailed')));
    } finally {
      setUploadingTemplate(false);
    }
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (templateId.startsWith('saved:')) {
      const saved = savedTemplates.find((t) => `saved:${t.id}` === templateId);
      if (!saved) return;
      setReportContent(saved.content || '');
      if (saved.impression) setReportImpression(saved.impression);
      return;
    }
    const templates = getTemplatesForModality(study?.modality || 'CT');
    const template = templates.find((t) => t.id === templateId);
    if (!template) return;
    const prefilledContent = template.sections
      .map((s) => `${s.label}: ${s.placeholder || ''}`)
      .join('\n\n');
    setReportContent(prefilledContent);
  };

  const handleToggleSpeech = () => {
    const recognition = speechRecognitionRef.current;
    if (!recognition || !speechState.supported) return;
    if (speechState.listening) {
      wantListeningRef.current = false;
      recognition.stop();
    } else {
      wantListeningRef.current = true;
      idleRestartsRef.current = 0;
      try {
        recognition.start();
      } catch {
        /* already running */
      }
    }
  };

  const handleChangeDictationLang = (lang: DictationLang) => {
    if (lang === dictationLang) return;
    setDictationLang(lang);
    dictationLangRef.current = lang;
    const recognition = speechRecognitionRef.current;
    if (!recognition) return;
    recognition.lang = lang;
    // A running session keeps its old language: stop it and let `onend`'s
    // auto-restart (wantListeningRef stays true) pick the new language up.
    if (speechState.listening) recognition.stop();
  };

  const appendTranscript = (target: 'content' | 'impression') => {
    const text = dictationText.trim();
    if (!text) return;
    if (target === 'content') {
      setReportContent((prev) => `${prev}${prev ? '\n\n' : ''}${text}`.trim());
    } else {
      setReportImpression((prev) => `${prev}${prev ? '\n' : ''}${text}`.trim());
    }
  };

  const handleClearTranscript = () => {
    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    setSpeechState((prev) => ({
      ...prev,
      transcript: '',
      error: prev.supported ? undefined : prev.error,
    }));
  };

  const loadConsultations = async (sid: string) => {
    try {
      const data = await getStudyConsultations(sid);
      setConsultations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load consultations:', err);
    }
  };

  const loadAvailableConsultants = async () => {
    try {
      const data = await getAvailableConsultants();
      setAvailableConsultants(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load consultants:', err);
    }
  };

  const handleRequestConsultation = async () => {
    if (!selectedConsultantId || !consultationMsg.trim() || !study) return;
    setRequestingConsultation(true);
    try {
      const newConsultation = await requestConsultation({
        studyId: study.id,
        consultingRadiologistId: selectedConsultantId,
        message: consultationMsg.trim(),
      });
      await loadConsultations(study.id);
      setActiveConsultation(newConsultation);
      setCollabTab(0);
      setSelectedConsultantId('');
      setConsultationMsg('');
    } catch (err) {
      console.error('Failed to request consultation:', err);
    } finally {
      setRequestingConsultation(false);
    }
  };

  const handleResolveConsultation = async (consultationId: string) => {
    setIsResolving(true);
    try {
      await resolveConsultation(consultationId);
      const fresh = await getStudyConsultations(study!.id);
      const list = Array.isArray(fresh) ? fresh : [];
      setConsultations(list);
      const updated = list.find((c) => c.id === consultationId);
      if (updated) setActiveConsultation(updated);
    } catch (err) {
      console.error('Failed to resolve consultation:', err);
    } finally {
      setIsResolving(false);
    }
  };

  const handleRateConsultation = async (consultationId: string, rating: number) => {
    setIsRating(true);
    try {
      await rateConsultation(consultationId, rating);
      const fresh = await getStudyConsultations(study!.id);
      const list = Array.isArray(fresh) ? fresh : [];
      setConsultations(list);
      const updated = list.find((c) => c.id === consultationId);
      if (updated) setActiveConsultation(updated);
    } catch (err) {
      console.error('Failed to rate consultation:', err);
    } finally {
      setIsRating(false);
    }
  };

  const handleAcceptConsultation = async (consultationId: string) => {
    setIsAccepting(true);
    try {
      await respondToConsultation(consultationId, { response: 'Accepted', isResolved: false });
      const fresh = await getStudyConsultations(study!.id);
      const list = Array.isArray(fresh) ? fresh : [];
      setConsultations(list);
      const updated = list.find((c) => c.id === consultationId);
      if (updated) setActiveConsultation(updated);
    } catch (err) {
      console.error('Failed to accept consultation:', err);
    } finally {
      setIsAccepting(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!reportContent) return;
    setSubmitting(true);
    try {
      // Registrar path: create a preliminary report for specialist approval
      if (isRegistrar) {
        await createRegistrarReport({
          studyId: id!,
          content: reportContent,
          impression: reportImpression,
        });
        localStorage.removeItem(`report_draft_${id}`);
        setReportContent('');
        setReportImpression('');
        setDraftSaved('idle');
        toast.info(t('studies:details.reportSubmittedForApproval'), { position: 'top-center' });
        fetchStudyDetails();
        return;
      }

      const draftReport = reports.find(r => r.status === 'DRAFT' && r.radiologist?.user?.id === user?.id);

      let reportId: string;
      if (draftReport) {
        await reportsApi.updateReport(draftReport.id, {
          content: reportContent,
          impression: reportImpression,
        });
        reportId = draftReport.id;
      } else {
        const created = await reportsApi.createReport({
          studyId: id!,
          content: reportContent,
          impression: reportImpression,
        });
        reportId = created.id;
      }

      await reportsApi.submitReport(reportId);

      localStorage.removeItem(`report_draft_${id}`);
      setReportContent('');
      setReportImpression('');
      setDraftSaved('idle');

      showReportMotivation();

      fetchStudyDetails();
    } catch (err) {
      console.error('Failed to submit report:', err);
      toast.error(getErrorMessage(err, t('studies:details.failedToSubmitReport')), { position: 'top-center' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendChat = useCallback(() => {
    const text = chatMessage.trim();
    if (!text) return;
    sendMessage(text);
    setChatMessage('');
  }, [chatMessage, sendMessage]);

  const getStatusTone = (status: string) => {
    switch (status) {
      case 'PENDING': return 'badge-warning';
      case 'CLAIMED':
      case 'IN_PROGRESS': return 'badge-info';
      case 'COMPLETED': return 'badge-success';
      case 'REBOUND': return 'badge-error';
      case 'CANCELLED': return 'badge-secondary';
      default: return 'badge-info';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !study) {
    return (
      <div className="rounded-2xl bg-red-50 border border-red-200 px-5 py-4 text-red-700">
        {error || t('studies:details.studyNotFound')}
      </div>
    );
  }

  // True only for the radiologist who actually claimed this study (not a consulting guest)
  const isClaimingRadiologist = isRadiologist && (
    study.claims?.[0]?.radiologist?.user?.email === user?.email
  );
  const showReportForm = (isClaimingRadiologist && study.status === 'IN_PROGRESS') || isRegistrar;

  const claimRadiologist = study.claims?.[0]?.radiologist;
  const reportRadiologist = {
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    licenseNumber: claimRadiologist?.licenseNumber,
    specialization: claimRadiologist?.specialization,
    title: claimRadiologist?.title,
    signatureUrl: claimRadiologist?.signatureUrl,
    email: claimRadiologist?.user?.email,
    phone: claimRadiologist?.phone,
  };


  // The backend computes the caller's share (it knows the discount and the
  // radiologist/registrar revenue-share percentage) and sends it as `myShare`.
  // Until it does, share-only roles see no amount — never fall back to `study.price`.
  const myShare = study.myShare;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Button
            type="button"
            variant="link"
            onClick={() => navigate(-1)}
            className="mb-3 gap-2 text-sm font-medium text-secondary-500 hover:text-secondary-700"
          >
            <ArrowLeft size={16} />
            {t('studies:details.back')}
          </Button>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-secondary-900">{t('studies:details.title')}</h1>
            <span className={cn(getStatusTone(study.status))}>{study.status}</span>
            {study.isUrgent && <span className="badge-error">{t('studies:details.urgent')}</span>}
            {study.status === 'IN_PROGRESS' && isClaimingRadiologist && elapsed > 0 && (
              <motion.span
                key={elapsed}
                initial={{ scale: 1.05 }}
                animate={{ scale: 1 }}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-sm font-mono font-semibold text-amber-700"
              >
                <Clock3 size={14} className="text-amber-500" />
                {String(Math.floor(elapsed / 3600)).padStart(2, '0')}:
                {String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:
                {String(elapsed % 60).padStart(2, '0')}
              </motion.span>
            )}
          </div>

          <p className="mt-2 text-secondary-500">
            {t('studies:details.subtitle')}
          </p>

          {study.status === 'CANCELLED' && study.cancelReason && (
            <p className="mt-1 text-sm text-secondary-500">
              {t('studies:details.cancelReasonLabel')}: {study.cancelReason}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {!isRadiologist && (
            <>
              <Button variant="secondary"
                onClick={() => navigate(`/center/studies/${study.id}/edit`)}
                className="inline-flex items-center gap-2"
              >
                <Edit2 size={16} />
                {t('studies:details.editStudy')}
              </Button>
              {study.status !== 'COMPLETED' && study.status !== 'CANCELLED' && (
                <Button variant="secondary"
                  onClick={() => setShowCancelDialog(true)}
                  className="inline-flex items-center gap-2"
                >
                  <XCircle size={16} />
                  {t('studies:details.cancelStudy')}
                </Button>
              )}
              <Button variant="destructive"
                onClick={() => setShowDeleteDialog(true)}
                className="inline-flex items-center gap-2"
              >
                <Trash2 size={16} />
                {t('studies:details.deleteStudy')}
              </Button>
            </>
          )}

          {isRadiologist && study.status === 'PENDING' && (
            <Button
              onClick={handleClaim}
              disabled={!verificationStatus.isVerified}
              title={!verificationStatus.isVerified ? t('studies:details.verificationRequiredToClaim') : ''}
            >
              <Stethoscope size={16} />
              {t('studies:details.claimStudy')}
            </Button>
          )}

          {isRadiologist && study.status === 'CLAIMED' && (
            <Button
              onClick={handleStart}
              disabled={!verificationStatus.isVerified}
            >
              <PlayCircle size={16} />
              {t('studies:details.startStudy')}
            </Button>
          )}

          {isRadiologist && (
            <Button
              variant="ghost"
              onClick={() => bookmarkId ? handleBookmarkRemove() : setShowBookmarkModal(true)}
              disabled={bookmarking || (!bookmarkId && study.status !== 'COMPLETED')}
              title={!bookmarkId && study.status !== 'COMPLETED' ? t('studies:details.onlyCompletedCanBookmark') : bookmarkId ? t('studies:details.removeBookmark') : t('studies:details.addToTeachingLibrary')}
              className={cn(
                'gap-2 border',
                bookmarkId
                  ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                  : 'border-secondary-200 text-secondary-600 hover:border-secondary-300 hover:bg-secondary-50',
              )}
            >
              {bookmarkId ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              {bookmarkId ? t('studies:details.bookmarked') : t('studies:details.bookmark')}
            </Button>
          )}
        </div>
      </div>

      {/* Bookmark / Teaching Library modal */}
      <AnimatePresence>
        {showBookmarkModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
              onClick={() => setShowBookmarkModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-slate-100 shadow-2xl p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100">
                    <Bookmark size={18} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-secondary-900">{t('studies:details.addToTeachingLibraryTitle')}</p>
                    <p className="text-xs text-secondary-400">{t('studies:details.patientModalitySummary', { patientName: study.patientName, modality: study.modality })}</p>
                  </div>
                </div>
                <Button variant="ghost" icon size="sm" onClick={() => setShowBookmarkModal(false)} className="rounded-lg hover:bg-secondary-100 text-secondary-400">
                  <X size={16} />
                </Button>
              </div>
              <label htmlFor="bookmark-teaching-notes" className="block text-xs font-medium text-secondary-600 mb-1.5">
                {t('studies:details.teachingNotes')} <span className="text-secondary-400">{t('studies:details.optional')}</span>
              </label>
              <textarea
                id="bookmark-teaching-notes"
                value={bookmarkNotes}
                onChange={e => setBookmarkNotes(e.target.value)}
                placeholder={t('studies:details.teachingNotesPlaceholder')}
                rows={3}
                className="w-full rounded-xl border border-secondary-200 px-3 py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
              />
              <div className="flex gap-2 mt-4 justify-end">
                <Button variant="secondary" onClick={() => setShowBookmarkModal(false)} className="text-sm px-4 py-2">
                  {t('studies:details.cancel')}
                </Button>
                <Button variant="primary"
                  onClick={handleBookmarkSave}
                  disabled={bookmarking}
                  className="text-sm px-4 py-2 inline-flex items-center gap-2"
                >
                  <BookmarkCheck size={15} />
                  {bookmarking ? t('studies:details.saving') : t('studies:details.saveBookmark')}
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Case summary */}
      <div className="bg-linear-to-r from-blue-50 to-blue-100 border-s-4 border-blue-500 rounded-2xl p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-300">{t('studies:details.caseSummary')}</p>
            <p className="mt-1 text-secondary-700">
              {t('studies:details.caseSummaryText', {
                patientName: study.patientName,
                modality: study.modality,
                deadline: format(new Date(study.deadline), 'PPpp', { locale: dateFnsLocale() }),
              })}
            </p>
          </div>
          <span className="badge-info self-start">{study.center.name}</span>
        </div>
      </div>

      {study.isTumorCase && (
        <div className="alarm-banner">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 text-red-500" />
            <div>
              <p className="font-semibold text-secondary-900">{t('studies:details.tumorCaseWorkflow')}</p>
              <p className="mt-1 text-sm text-secondary-600">
                {t('studies:details.tumorCaseText')}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 xl:col-span-2">
          {/* Study information */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-secondary-900">{t('studies:details.studyInformation')}</h2>
            <p className="mt-1 text-sm text-secondary-500">{t('studies:details.coreMetadata')}</p>

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.studyUid')}</p>
                <p className="mt-2 break-all text-sm text-secondary-900">{study.studyInstanceUID}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.modality')}</p>
                <p className="mt-2 text-sm text-secondary-900">{study.modality}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.patientName')}</p>
                <p className="mt-2 text-sm text-secondary-900">{study.patientName}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.patientId')}</p>
                <p className="mt-2 text-sm text-secondary-900">{study.patientId}</p>
              </div>
              {study.patientIdType && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.patientIdType')}</p>
                  <p className="mt-2 text-sm text-secondary-900">
                    {study.patientIdType === 'NATIONAL_ID' && t('studies:details.idTypeNationalId')}
                    {study.patientIdType === 'PASSPORT' && t('studies:details.idTypePassport')}
                    {study.patientIdType === 'GUARDIAN_ID' && t('studies:details.idTypeGuardianId')}
                  </p>
                </div>
              )}
              {study.patientIdType === 'GUARDIAN_ID' && study.guardianRelationship && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.guardianRelationship')}</p>
                  <p className="mt-2 text-sm text-secondary-900">{study.guardianRelationship}</p>
                </div>
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.ageGender')}</p>
                <p className="mt-2 text-sm text-secondary-900">
                  {study.patientAge || t('studies:details.notAvailable')} / {study.patientGender || t('studies:details.notAvailable')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.deadline')}</p>
                <p
                  className={cn(
                    'mt-2 text-sm',
                    new Date(study.deadline) < new Date()
                      ? 'text-red-600 font-medium'
                      : 'text-secondary-900'
                  )}
                >
                  {format(new Date(study.deadline), 'PPpp', { locale: dateFnsLocale() })}
                </p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">{t('studies:details.description')}</p>
                <p className="mt-2 text-sm text-secondary-900">
                  {study.description || t('studies:details.noDescription')}
                </p>
              </div>
            </div>
          </div>

          {/* Linked scans */}
          {((study.linkedTo) || (study.linkedStudies && study.linkedStudies.length > 0)) && (
            <div className="card p-6 space-y-3">
              <h2 className="text-lg font-semibold text-secondary-900">{t('studies:details.linkedScans')}</h2>
              <p className="text-sm text-secondary-500">{t('studies:details.linkedScansHint')}</p>
              {study.linkedTo && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
                  <p className="font-medium text-amber-800">{t('studies:details.mainStudy')}</p>
                  <p className="mt-0.5 text-amber-700">
                    {study.linkedTo.modality}
                    {study.linkedTo.modalitySubtype ? ` / ${study.linkedTo.modalitySubtype}` : ''}
                    {study.linkedTo.description ? ` · ${study.linkedTo.description}` : ''}
                  </p>
                </div>
              )}
              {study.linkedStudies && study.linkedStudies.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-secondary-400">{t('studies:details.followUpScans')}</p>
                  {study.linkedStudies.map((linked) => (
                    <div key={linked.id} className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-sm">
                      <span className="text-blue-800">
                        {linked.modality}
                        {linked.modalitySubtype ? ` / ${linked.modalitySubtype}` : ''}
                        {linked.description ? ` · ${linked.description}` : ''}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        linked.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                        linked.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
                        'bg-secondary-100 text-secondary-600'
                      }`}>{linked.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DICOM Viewer */}
          <div className="card p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-secondary-900">{t('studies:details.dicomViewer')}</h2>
                <p className="mt-1 text-sm text-secondary-500">
                  {t('studies:details.dicomViewerHint')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {study.studyInstanceUID && (
                  <WeasisViewerButton studyInstanceUID={study.studyInstanceUID} />
                )}
                <Button
                  variant="secondary"
                  onClick={handleDownloadForDesktop}
                  disabled={downloadProgress !== null}
                  className="relative gap-1.5 overflow-hidden text-sm"
                  title={t('studies:details.downloadForDesktopHint')}
                >
                  {downloadProgress !== null && (
                    <span
                      className="absolute inset-y-0 inset-s-0 bg-blue-500/20 transition-[width] duration-200"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  )}
                  <span className="relative flex items-center gap-1.5">
                    <Download size={15} />
                    {downloadProgress !== null
                      ? t('studies:details.downloadingPercent', { percent: downloadProgress })
                      : t('studies:details.downloadForDesktop')}
                  </span>
                </Button>
                {downloadProgress !== null && (
                  <Button
                    variant="ghost"
                    icon
                    size="sm"
                    onClick={handleCancelDownload}
                    title={t('studies:details.cancelDownload')}
                    aria-label={t('studies:details.cancelDownload')}
                    className="text-secondary-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <X size={15} />
                  </Button>
                )}
              </div>
            </div>
            <OHIFViewer studyId={study.id} />
          </div>

          {/* Inline report form for radiologists with IN_PROGRESS status */}
          {showReportForm && (
            <div className="card p-6 space-y-6">
              {isRegistrar && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
                  {t('studies:details.registrarPreliminaryNotice')}
                </div>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-secondary-900">{t('studies:details.writeReport')}</h2>
                  <p className="mt-1 text-sm text-secondary-500">
                    {isRegistrar
                      ? t('studies:details.registrarReportHint')
                      : t('studies:details.radiologistReportHint')}
                  </p>
                </div>
                {/* Template selector */}
                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor="report-template" className="text-sm font-medium text-secondary-700 whitespace-nowrap">
                    {t('studies:details.template')}
                  </label>
                  <select
                    id="report-template"
                    value={selectedTemplateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="rounded-xl border border-secondary-200 bg-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {savedTemplates.length > 0 && (
                      <optgroup label={t('studies:details.myTemplates')}>
                        {savedTemplates.map((tpl) => (
                          <option key={`saved:${tpl.id}`} value={`saved:${tpl.id}`}>
                            {tpl.title} ({tpl.modality}{tpl.modalitySubtype ? ` · ${tpl.modalitySubtype}` : ''})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label={t('studies:details.standardTemplates')}>
                      {getTemplatesForModality(study.modality).map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>{tpl.title}</option>
                      ))}
                    </optgroup>
                  </select>
                  <input
                    ref={templateFileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    className="hidden"
                    onChange={handleTemplateFileUpload}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => templateFileInputRef.current?.click()}
                    disabled={uploadingTemplate}
                    title={t('studies:details.uploadTemplateHint')}
                    className="gap-1 border border-secondary-200 whitespace-nowrap"
                  >
                    {uploadingTemplate ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
                    <span className="text-sm">{t('studies:details.uploadTemplate')}</span>
                  </Button>
                  {templateUploadError && (
                    <span role="alert" className="text-xs text-red-600">{templateUploadError}</span>
                  )}
                </div>
              </div>

              {/* Template section badges */}
              {selectedTemplate && (
                <div className="flex flex-wrap gap-2">
                  {selectedTemplate.sections.map((section) => (
                    <span key={section.key} className="badge-info">{section.label}</span>
                  ))}
                </div>
              )}

              {/* Speech-to-text */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-secondary-900">{t('studies:details.speechToText')}</p>
                    <p className="text-xs text-secondary-600">
                      {t('studies:details.speechToTextHint')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={speechState.listening ? 'primary' : 'secondary'}
                      onClick={handleToggleSpeech}
                      disabled={!speechState.supported}
                    >
                      {speechState.listening ? <MicOff size={16} /> : <Mic size={16} />}
                      {speechState.listening ? t('studies:details.stopDictation') : t('studies:details.startDictation')}
                    </Button>
                    <Button variant="secondary"
                      type="button"
                      onClick={handleClearTranscript}
                      disabled={!speechState.transcript}
                      className="inline-flex items-center gap-2 disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                      {t('studies:details.clear')}
                    </Button>
                    <div
                      role="group"
                      aria-label={t('studies:details.dictationLanguage')}
                      className="inline-flex gap-1"
                    >
                      <Button
                        type="button"
                        size="xs"
                        variant={dictationLang === 'en-US' ? 'primary' : 'secondary'}
                        aria-pressed={dictationLang === 'en-US'}
                        onClick={() => handleChangeDictationLang('en-US')}
                        disabled={!speechState.supported}
                      >
                        EN
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant={dictationLang === 'ar-SA' ? 'primary' : 'secondary'}
                        aria-pressed={dictationLang === 'ar-SA'}
                        onClick={() => handleChangeDictationLang('ar-SA')}
                        disabled={!speechState.supported}
                      >
                        عربي
                      </Button>
                    </div>
                  </div>
                </div>

                <p className="mt-2 text-xs text-secondary-500">
                  {dictationLang === 'ar-SA'
                    ? t('studies:details.dictationCommandsHintAr')
                    : t('studies:details.dictationCommandsHintEn')}
                </p>

                {speechState.error && (
                  <p className="mt-3 text-xs text-red-600">{speechState.error}</p>
                )}

                {dictationText && (
                  <div className="mt-3 space-y-3">
                    <div
                      dir="auto"
                      className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-3 text-xs text-secondary-700 whitespace-pre-wrap"
                    >
                      {dictationText}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary"
                        type="button"
                        onClick={() => appendTranscript('content')}
                        className="inline-flex items-center gap-1.5 text-xs"
                      >
                        <FileText size={13} /> {t('studies:details.insertIntoContent')}
                      </Button>
                      <Button variant="secondary"
                        type="button"
                        onClick={() => appendTranscript('impression')}
                        className="inline-flex items-center gap-1.5 text-xs"
                      >
                        <CheckCircle2 size={13} /> {t('studies:details.insertIntoImpression')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <ReportPrivacyNotice />

              {/* Report Content */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="report-content" className="block text-sm font-medium text-secondary-700">
                    {t('studies:details.reportContent')}
                  </label>
                  {draftSaved === 'saving' && (
                    <span className="text-xs text-secondary-400 animate-pulse">{t('studies:details.savingDraft')}</span>
                  )}
                  {draftSaved === 'saved' && (
                    <span className="text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle2 size={11} /> {t('studies:details.draftSaved')}
                    </span>
                  )}
                </div>
                <textarea
                  id="report-content"
                  rows={10}
                  value={reportContent}
                  onChange={(e) => setReportContent(e.target.value)}
                  placeholder={t('studies:details.reportContentPlaceholder')}
                  aria-describedby="report-content-hint"
                  className="w-full rounded-xl border border-secondary-200 bg-slate-100 px-4 py-3 text-sm text-secondary-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                />
                <p id="report-content-hint" className="text-xs text-secondary-400">
                  {t('studies:details.reportContentHint')}
                </p>
              </div>

              {/* Impression */}
              <div className="space-y-1">
                <label htmlFor="report-impression" className="block text-sm font-medium text-secondary-700">{t('studies:details.impression')}</label>
                <textarea
                  id="report-impression"
                  rows={3}
                  value={reportImpression}
                  onChange={(e) => setReportImpression(e.target.value)}
                  placeholder={t('studies:details.impressionPlaceholder')}
                  className="w-full rounded-xl border border-secondary-200 bg-slate-100 px-4 py-3 text-sm text-secondary-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                />
              </div>

              <div className="flex justify-end pt-2">
                {isRegistrar ? (
                  <Button variant="primary"
                    onClick={handleSubmitReport}
                    disabled={!reportContent || submitting}
                    className="inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Send size={16} />
                    {submitting ? t('studies:details.submitting') : t('studies:details.submitForApproval')}
                  </Button>
                ) : (
                  <Button variant="primary"
                    onClick={() => setShowPreview(true)}
                    disabled={!reportContent}
                    className="inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FileText size={16} />
                    {t('studies:details.previewAndSubmit')}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Reports + History tabs */}
          <div className="card p-6">
            <div className="flex border-b border-secondary-100 mb-5 gap-1">
              {[t('studies:details.tabReports'), t('studies:details.tabHistory')].map((label, i) => (
                <Button
                  key={label}
                  variant="ghost"
                  onClick={() => setActiveTab(i)}
                  className={cn(
                    'text-sm',
                    activeTab === i
                      ? 'border-b-2 border-blue-600 text-blue-600 hover:bg-transparent'
                      : 'text-secondary-500 hover:text-secondary-700 hover:bg-transparent'
                  )}
                >
                  {label}
                </Button>
              ))}
            </div>

            {activeTab === 0 && (
              reports.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-secondary-500">
                  {t('studies:details.noReportsYet')}
                </div>
              ) : (
                <div className="space-y-4">
                  {reports.map((report) => (
                    <div key={report.id} className="rounded-2xl border border-slate-200 bg-slate-100 p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-semibold text-secondary-900">{t('studies:details.reportVersion', { version: report.version })}</p>
                          <p className="text-sm text-secondary-500">
                            {report.createdAt
                              ? format(new Date(report.createdAt), 'PPpp', { locale: dateFnsLocale() })
                              : t('studies:details.recentlySubmitted')}
                          </p>
                        </div>
                        <span className={report.status === 'FINAL' ? 'badge-success' : 'badge-info'}>
                          {report.status}
                        </span>
                      </div>
                      <div className="mt-4 space-y-4 text-sm text-secondary-700">
                        <div>
                          <p className="font-medium text-secondary-900">{t('studies:details.content')}</p>
                          <p className="mt-1 whitespace-pre-wrap">
                            {report.content.substring(0, 200)}…
                          </p>
                        </div>
                        {report.impression && (
                          <div>
                            <p className="font-medium text-secondary-900">{t('studies:details.impression')}</p>
                            <p className="mt-1 whitespace-pre-wrap">{report.impression}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {activeTab === 1 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-secondary-500">
                {t('studies:details.historyComingSoon')}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick info */}
          <div className="card p-6 bg-linear-to-br from-[#0f172a] to-[#1e293b] text-white">
            <h2 className="text-lg font-semibold">{t('studies:details.quickInfo')}</h2>
            <div className="mt-5 space-y-4">
              <div>
                <p className="text-sm text-[#cbd5e1]">{t('studies:details.center')}</p>
                <p className="mt-1 font-medium text-white">{study.center.name}</p>
              </div>
              {seesShareOnly ? (
                myShare != null && (
                  <div>
                    <p className="text-sm text-[#cbd5e1]">{t('studies:details.yourShare', 'Your share')}</p>
                    <p className="mt-1 text-2xl font-bold text-white">SDG {myShare}</p>
                  </div>
                )
              ) : (
                <div>
                  <p className="text-sm text-[#cbd5e1]">{t('studies:details.price')}</p>
                  <p className="mt-1 text-2xl font-bold text-white">SDG {study.price}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-[#cbd5e1]">{t('studies:details.reports')}</p>
                <p className="mt-1 font-medium text-white">{reports.length}</p>
              </div>
              <div>
                <p className="text-sm text-[#cbd5e1]">{t('studies:details.assignedWorkflow')}</p>
                <p className="mt-1 font-medium text-white">
                  {isRadiologist ? t('studies:details.radiologistView') : t('studies:details.centerTracking')}
                </p>
              </div>
            </div>
          </div>

          {/* Patient release panel (center admin only, once a report is final) */}
          {isCenterAdmin && study.status === 'COMPLETED' && (
            <div className="card p-6">
              <h2 className="text-sm font-semibold text-secondary-900 flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 rounded-lg">
                  <ShieldCheck size={13} className="text-blue-600" />
                </div>
                {t('studies:details.patientRelease')}
              </h2>

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-secondary-600">{t('studies:details.releasePhone')}</span>
                  <span className="font-mono text-sm text-secondary-900">
                    {releaseStatus?.maskedPhone ?? '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-secondary-600">{t('studies:details.releaseConsent')}</span>
                  <ConsentBadge captured={!!releaseStatus?.consentCaptured} />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-secondary-600">{t('studies:details.releaseStatus')}</span>
                  <span className={cn(
                    'rounded-full px-2.5 py-0.5 text-xs font-medium',
                    releaseStatus?.status === 'RELEASED' && 'bg-green-100 text-green-700',
                    releaseStatus?.status === 'REVOKED' && 'bg-red-100 text-red-700',
                    (!releaseStatus || releaseStatus.status === 'NOT_RELEASED') && 'bg-amber-100 text-amber-700',
                  )}>
                    {t(`studies:details.releaseStatus${releaseStatus?.status ?? 'NOT_RELEASED'}`)}
                  </span>
                </div>

                {releaseStatus?.recommendClinicalDelivery && (
                  <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700">
                    {t('studies:details.recommendClinicalDeliveryNotice')}
                  </p>
                )}

                {releaseStatus?.status === 'REVOKED' && releaseStatus.revokeReason && (
                  <p className="text-xs text-secondary-500">
                    {t('studies:details.revokedReasonLabel')}: {releaseStatus.revokeReason}
                  </p>
                )}
              </div>

              <div className="mt-5 flex gap-3">
                {releaseStatus?.status === 'RELEASED' ? (
                  <Button variant="destructive" size="sm" onClick={() => setShowRevokeDialog(true)}>
                    <Ban size={14} className="me-1.5" />
                    {t('studies:details.revoke')}
                  </Button>
                ) : (
                  <Button variant="primary" size="sm" onClick={() => setShowReleaseDialog(true)}>
                    <Send size={14} className="me-1.5" />
                    {t('studies:details.release')}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Collaboration panel (radiologists only) */}
          {isRadiologist && (
            <div className="card flex flex-col overflow-hidden" style={{ height: '580px' }}>

              {/* ── Header ── */}
              <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-secondary-100 shrink-0">
                <h2 className="text-sm font-semibold text-secondary-900 flex items-center gap-2">
                  <div className="p-1.5 bg-blue-100 rounded-lg">
                    <Users size={13} className="text-blue-600" />
                  </div>
                  {t('studies:details.caseCollaboration')}
                </h2>
                {activeConsultation && (
                  <div className={cn(
                    'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border',
                    connected
                      ? 'bg-green-50 text-green-700 border-green-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  )}>
                    <span className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      connected ? 'bg-green-500 animate-pulse' : 'bg-slate-400'
                    )} />
                    {connected ? t('studies:details.live') : t('studies:details.offline')}
                  </div>
                )}
              </div>

              {/* ── Tabs ── */}
              <div className="flex border-b border-secondary-100 px-4 gap-1 shrink-0 bg-slate-100">
                {[t('studies:details.tabConsultations'), t('studies:details.tabInvite')].map((label, i) => (
                  <Button
                    key={label}
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setCollabTab(i as 0 | 1);
                      if (i === 1 && availableConsultants.length === 0) loadAvailableConsultants();
                    }}
                    className={cn(
                      'relative py-2.5 px-3',
                      collabTab === i ? 'text-blue-600 hover:bg-transparent' : 'text-secondary-500 hover:text-secondary-700 hover:bg-transparent'
                    )}
                  >
                    {label}
                    {collabTab === i && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-t-full" />
                    )}
                    {i === 0 && consultations.filter((c) => !c.response && !c.isResolved).length > 0 && (
                      <span className="ms-1.5 rounded-full bg-orange-500 text-white px-1.5 py-px text-[10px] font-bold">
                        {consultations.filter((c) => !c.response && !c.isResolved).length}
                      </span>
                    )}
                  </Button>
                ))}
              </div>

              {/* ── Consultations tab ── */}
              {collabTab === 0 && (
                <div className="flex-1 flex flex-col min-h-0">
                  {!activeConsultation ? (
                    /* Consultation list */
                    <div className="flex-1 overflow-y-auto min-h-0">
                      {consultations.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-secondary-400 py-10">
                          <div className="p-4 bg-secondary-50 rounded-2xl mb-3">
                            <MessageSquare size={28} className="opacity-30" />
                          </div>
                          <p className="text-xs font-medium text-secondary-600">{t('studies:details.noConsultationsYet')}</p>
                          <p className="text-xs text-secondary-400 mt-1">{t('studies:details.useInviteTab')}</p>
                        </div>
                      ) : (
                        <div className="px-3 py-3 space-y-2">
                          {consultations.map((c) => {
                            const isConsultantRole =
                              c.consultingRadiologist?.user?.email === user?.email ||
                              c.consultingRadiologist?.user?.id === user?.id;
                            const other = isConsultantRole ? c.requestingRadiologist : c.consultingRadiologist;
                            const pendingAcceptance = isConsultantRole && !c.response;
                            const initials = `${other?.user?.firstName?.[0] || ''}${other?.user?.lastName?.[0] || ''}`.toUpperCase();
                            const avatarPalette = ['from-blue-400 to-blue-600', 'from-violet-400 to-violet-600', 'from-emerald-400 to-emerald-600', 'from-rose-400 to-rose-600'];
                            const avatarColor = avatarPalette[(other?.user?.firstName?.charCodeAt(0) || 0) % 4];
                            return (
                              <div
                                key={c.id}
                                className={cn(
                                  'rounded-2xl border overflow-hidden transition-all',
                                  c.isResolved
                                    ? 'border-secondary-100 bg-secondary-50 opacity-60'
                                    : pendingAcceptance
                                    ? 'border-orange-200 bg-slate-100 shadow-sm'
                                    : 'border-secondary-100 bg-slate-100 shadow-sm hover:border-blue-200 hover:shadow-md'
                                )}
                              >
                                <Button
                                  variant="ghost"
                                  onClick={() => !pendingAcceptance && setActiveConsultation(c)}
                                  disabled={pendingAcceptance}
                                  className="w-full text-start p-3 justify-start items-start gap-3 disabled:cursor-default disabled:opacity-100"
                                >
                                  <div className={cn(
                                    'w-9 h-9 rounded-full bg-linear-to-br flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm',
                                    avatarColor
                                  )}>
                                    {initials}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-2">
                                      <p className="text-xs font-semibold text-secondary-900 leading-tight">
                                        {t('studies:details.drName', { firstName: other?.user?.firstName, lastName: other?.user?.lastName })}
                                      </p>
                                      <span className={cn(
                                        'shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold',
                                        c.isResolved
                                          ? 'bg-secondary-100 text-secondary-500'
                                          : pendingAcceptance
                                          ? 'bg-orange-100 text-orange-700'
                                          : 'bg-blue-100 text-blue-300'
                                      )}>
                                        {c.isResolved ? t('studies:details.resolved') : pendingAcceptance ? t('studies:details.pending') : t('studies:details.active')}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-secondary-400 mt-0.5">
                                      {other?.specialization?.join(', ') || t('studies:details.radiologistFallback')}
                                    </p>
                                    <p className="text-xs text-secondary-500 truncate mt-1 leading-relaxed">
                                      {c.message}
                                    </p>
                                  </div>
                                </Button>
                                {pendingAcceptance && (
                                  <div className="px-3 pb-3 border-t border-orange-100 bg-orange-50/60">
                                    <p className="text-xs text-orange-700 mt-2 mb-2.5 leading-relaxed line-clamp-2">{c.message}</p>
                                    <Button
                                      variant="primary"
                                      onClick={() => handleAcceptConsultation(c.id)}
                                      disabled={isAccepting}
                                      className="w-full py-2 text-xs gap-1.5"
                                    >
                                      <CheckCircle2 size={13} />
                                      {isAccepting ? t('studies:details.accepting') : t('studies:details.acceptAndStartChat')}
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* ── Full chat view ── */
                    <div className="flex-1 flex flex-col min-h-0">
                      {/* Chat mini-header */}
                      {(() => {
                        const isConsultantRole =
                          activeConsultation.consultingRadiologist?.user?.email === user?.email ||
                          activeConsultation.consultingRadiologist?.user?.id === user?.id;
                        const other = isConsultantRole
                          ? activeConsultation.requestingRadiologist
                          : activeConsultation.consultingRadiologist;
                        const initials = `${other?.user?.firstName?.[0] || ''}${other?.user?.lastName?.[0] || ''}`.toUpperCase();
                        return (
                          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-secondary-100 shrink-0 bg-slate-100">
                            <Button
                              variant="ghost"
                              icon
                              size="sm"
                              onClick={() => setActiveConsultation(null)}
                              className="rounded-lg hover:bg-secondary-100 text-secondary-500 shrink-0"
                              aria-label={t('studies:details.backToConsultations')}
                            >
                              <ArrowLeft size={14} />
                            </Button>
                            <div className="w-8 h-8 rounded-full bg-linear-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
                              {initials}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-secondary-900 leading-tight">
                                {t('studies:details.drName', { firstName: other?.user?.firstName, lastName: other?.user?.lastName })}
                              </p>
                              <p className="text-[10px] text-secondary-400">
                                {other?.specialization?.join(', ') || t('studies:details.radiologistFallback')}
                              </p>
                            </div>
                            <span className={cn(
                              'shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold',
                              activeConsultation.isResolved
                                ? 'bg-secondary-100 text-secondary-500'
                                : 'bg-blue-100 text-blue-300'
                            )}>
                              {activeConsultation.isResolved ? t('studies:details.resolved') : t('studies:details.active')}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Chat body */}
                      {(() => {
                        const isConsultantRole =
                          activeConsultation.consultingRadiologist?.user?.email === user?.email ||
                          activeConsultation.consultingRadiologist?.user?.id === user?.id;
                        const accepted = !!activeConsultation.response;

                        const fmt = (dateStr: string) => {
                          const d = new Date(dateStr);
                          if (isToday(d)) return format(d, 'HH:mm', { locale: dateFnsLocale() });
                          if (isYesterday(d)) return `${t('studies:details.yesterday')} · ${format(d, 'HH:mm', { locale: dateFnsLocale() })}`;
                          return format(d, 'MMM d · HH:mm', { locale: dateFnsLocale() });
                        };

                        const otherRad = isConsultantRole
                          ? activeConsultation.requestingRadiologist
                          : activeConsultation.consultingRadiologist;
                        const otherInitials = `${otherRad?.user?.firstName?.[0] || ''}${otherRad?.user?.lastName?.[0] || ''}`.toUpperCase();

                        // Inline helper — avoids defining a component inside render
                        const bubble = (text: string, sentAt: string, isSelf: boolean, key?: number) => (
                          <div
                            key={key}
                            className={cn('flex items-end gap-2 w-full', isSelf ? 'justify-end' : 'justify-start')}
                          >
                            {!isSelf && (
                              <div className="w-7 h-7 rounded-full bg-linear-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0 shadow-sm">
                                {otherInitials}
                              </div>
                            )}
                            <div className={cn(
                              'max-w-[72%] rounded-2xl px-3 py-2.5 shadow-sm flex flex-col',
                              isSelf
                                ? 'bg-blue-600 text-white rounded-br-sm'
                                : 'bg-slate-100 border border-secondary-100 text-secondary-900 rounded-bl-sm'
                            )}>
                              <p className="text-xs leading-relaxed wrap-break-word">{text}</p>
                              <p className={cn(
                                'text-[10px] mt-1.5 self-end whitespace-nowrap',
                                isSelf ? 'text-blue-300' : 'text-secondary-400'
                              )}>
                                {fmt(sentAt)}
                              </p>
                            </div>
                          </div>
                        );

                        /* Consultant must accept first */
                        if (!accepted && isConsultantRole) {
                          const req = activeConsultation.requestingRadiologist;
                          const reqInit = `${req?.user?.firstName?.[0] || ''}${req?.user?.lastName?.[0] || ''}`.toUpperCase();
                          return (
                            <div className="flex-1 flex flex-col items-center justify-center p-5 gap-4 bg-slate-50">
                              <div className="w-full rounded-2xl border border-orange-200 bg-slate-100 shadow-sm p-4">
                                <div className="flex items-center gap-2.5 mb-3">
                                  <div className="w-8 h-8 rounded-full bg-linear-to-br from-orange-400 to-orange-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                    {reqInit}
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold text-secondary-900">
                                      {t('studies:details.drName', { firstName: req?.user?.firstName, lastName: req?.user?.lastName })}
                                    </p>
                                    <p className="text-[10px] text-orange-600 font-medium">{t('studies:details.consultationRequest')}</p>
                                  </div>
                                </div>
                                <p className="text-xs text-secondary-700 leading-relaxed bg-orange-50 rounded-xl p-3 border border-orange-100">
                                  {activeConsultation.message}
                                </p>
                              </div>
                              <Button
                                variant="primary"
                                onClick={() => handleAcceptConsultation(activeConsultation.id)}
                                disabled={isAccepting}
                                className="w-full py-2.5 rounded-2xl gap-2 shadow-sm"
                              >
                                <CheckCircle2 size={14} />
                                {isAccepting ? t('studies:details.accepting') : t('studies:details.acceptAndStartChat')}
                              </Button>
                            </div>
                          );
                        }

                        /* Requester waits for consultant */
                        if (!accepted && !isConsultantRole) {
                          const con = activeConsultation.consultingRadiologist;
                          return (
                            <div className="flex-1 flex flex-col items-center justify-center p-5 gap-4 bg-slate-50">
                              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                                <Clock3 size={28} className="text-amber-500" />
                              </div>
                              <div className="text-center">
                                <p className="text-sm font-semibold text-secondary-800">{t('studies:details.awaitingResponse')}</p>
                                <p className="text-xs text-secondary-500 mt-1">
                                  {t('studies:details.hasBeenNotified', { firstName: con?.user?.firstName, lastName: con?.user?.lastName })}
                                </p>
                              </div>
                              <div className="w-full rounded-2xl bg-slate-100 border border-secondary-100 shadow-sm p-4">
                                <p className="text-[10px] font-semibold text-secondary-400 uppercase tracking-wide mb-2">{t('studies:details.yourRequest')}</p>
                                <p className="text-xs text-secondary-700 leading-relaxed">{activeConsultation.message}</p>
                              </div>
                            </div>
                          );
                        }

                        /* Accepted — full chat */
                        const isRequesterRole = !isConsultantRole;
                        const alreadyRated = activeConsultation.consultationRating != null;
                        const consultingRad = activeConsultation.consultingRadiologist;

                        return (
                          <div className="flex-1 flex flex-col min-h-0">
                            {/* Messages area */}
                            <div className="flex-1 overflow-y-auto bg-slate-50 px-4 py-4 space-y-3 min-h-0">
                              {/* Initial request bubble — strip any old appended text */}
                              {activeConsultation.message && bubble(
                                activeConsultation.message.split('\n\n[')[0].trim(),
                                activeConsultation.createdAt,
                                !isConsultantRole,
                              )}
                              {/* Persisted chat history from DB */}
                              {(activeConsultation.chatMessages ?? []).map(
                                (m, idx) =>
                                  bubble(m.text, m.sentAt, m.userId === user?.id, 1000 + idx)
                              )}
                              {/* Live socket messages (new since page load) */}
                              {realtimeMessages.map((msg, idx) =>
                                bubble(msg.message.text, msg.message.sentAt, msg.senderUserId === user?.id, 2000 + idx)
                              )}
                              <div ref={messagesEndRef} />
                            </div>

                            {/* Footer */}
                            {activeConsultation.isResolved ? (
                              /* Resolved: show rating prompt */
                              <div className="border-t border-secondary-100 px-4 py-4 shrink-0 bg-slate-100">
                                <div className="flex items-center gap-2 mb-3">
                                  <div className="p-1 bg-green-100 rounded-full">
                                    <CheckCircle2 size={12} className="text-green-600" />
                                  </div>
                                  <p className="text-xs font-semibold text-secondary-700">{t('studies:details.consultationResolved')}</p>
                                  {activeConsultation.resolvedAt && (
                                    <p className="text-[10px] text-secondary-400 ms-auto">
                                      {fmt(activeConsultation.resolvedAt)}
                                    </p>
                                  )}
                                </div>
                                {isRequesterRole && (
                                  alreadyRated ? (
                                    <div className="flex items-center gap-3 px-3 py-2.5 bg-amber-50 rounded-2xl border border-amber-100">
                                      <div className="flex gap-0.5">
                                        {[1,2,3,4,5].map((s) => (
                                          <Star key={s} size={16} className={
                                            s <= (activeConsultation.consultationRating ?? 0)
                                              ? 'fill-amber-400 stroke-amber-400'
                                              : 'stroke-secondary-200'
                                          } />
                                        ))}
                                      </div>
                                      <p className="text-xs text-secondary-600">{t('studies:details.yourRating')}</p>
                                    </div>
                                  ) : (
                                    <div className="px-3 py-3 bg-amber-50 rounded-2xl border border-amber-100">
                                      <p className="text-xs font-medium text-secondary-700 mb-3">
                                        {t('studies:details.howWasConsultation', { firstName: consultingRad?.user?.firstName })}
                                      </p>
                                      <div className="flex gap-2 items-center">
                                        {[1,2,3,4,5].map((s) => (
                                          <Button
                                            key={s}
                                            variant="ghost"
                                            disabled={isRating}
                                            onClick={() => handleRateConsultation(activeConsultation.id, s)}
                                            onMouseEnter={() => setHoverRating(s)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            className="p-0 hover:bg-transparent transition-transform hover:scale-110 active:scale-95"
                                            aria-label={t('studies:details.starRating', { count: s })}
                                          >
                                            <Star size={26} className={cn(
                                              'transition-colors',
                                              s <= (hoverRating || 0)
                                                ? 'fill-amber-400 stroke-amber-400'
                                                : 'stroke-secondary-300'
                                            )} />
                                          </Button>
                                        ))}
                                        {isRating && <p className="text-[10px] text-secondary-400 ms-1">{t('studies:details.saving')}</p>}
                                      </div>
                                    </div>
                                  )
                                )}
                              </div>
                            ) : (
                              /* Active chat input */
                              <div className="border-t border-secondary-100 px-4 py-3 shrink-0 bg-slate-100">
                                {chatError && <p className="text-xs text-red-500 mb-2">{chatError}</p>}
                                <div className="flex items-end gap-2">
                                  <textarea
                                    rows={1}
                                    placeholder={connected ? t('studies:details.typeMessage') : t('studies:details.connecting')}
                                    value={chatMessage}
                                    onChange={(e) => setChatMessage(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSendChat();
                                      }
                                    }}
                                    disabled={!connected}
                                    className="flex-1 resize-none px-3 py-2.5 text-xs border border-secondary-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-40 disabled:cursor-not-allowed bg-slate-50"
                                  />
                                  <Button
                                    variant="primary"
                                    icon
                                    size="lg"
                                    onClick={handleSendChat}
                                    disabled={!chatMessage.trim() || !connected}
                                    className="rounded-2xl disabled:opacity-40 shrink-0"
                                    aria-label={t('studies:details.send')}
                                  >
                                    <Send size={14} />
                                  </Button>
                                </div>
                                {isRequesterRole && (
                                  <Button
                                    variant="link"
                                    onClick={() => handleResolveConsultation(activeConsultation.id)}
                                    disabled={isResolving}
                                    className="mt-2 w-full py-1.5 text-[10px] font-medium text-secondary-400 hover:text-secondary-600"
                                  >
                                    {isResolving ? t('studies:details.resolving') : t('studies:details.markAsResolved')}
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* ── Invite Radiologist tab ── */}
              {collabTab === 1 && (
                <div className="flex-1 flex flex-col overflow-hidden min-h-0">
                  <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 min-h-0">
                    {availableConsultants.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-secondary-400 py-10">
                        <div className="p-4 bg-secondary-50 rounded-2xl mb-3">
                          <Search size={28} className="opacity-30" />
                        </div>
                        <p className="text-xs font-medium text-secondary-600">{t('studies:details.loadingConsultants')}</p>
                      </div>
                    ) : (
                      availableConsultants.map((rad) => {
                        const radInit = `${rad.user?.firstName?.[0] || ''}${rad.user?.lastName?.[0] || ''}`.toUpperCase();
                        const isSelected = selectedConsultantId === rad.id;
                        return (
                          <div
                            key={rad.id}
                            onClick={() => setSelectedConsultantId(isSelected ? '' : rad.id)}
                            className={cn(
                              'rounded-2xl border p-3 cursor-pointer transition-all flex items-start gap-3',
                              isSelected
                                ? 'border-blue-300 bg-blue-50 shadow-sm'
                                : 'border-secondary-100 bg-slate-100 hover:border-blue-200 hover:shadow-sm'
                            )}
                          >
                            <div className="w-9 h-9 rounded-full bg-linear-to-br from-violet-400 to-violet-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
                              {radInit}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-secondary-900">
                                  {t('studies:details.drName', { firstName: rad.user?.firstName, lastName: rad.user?.lastName })}
                                </p>
                                <div className="flex items-center gap-1 shrink-0">
                                  {rad.isVerified && <BadgeCheck size={13} className="text-green-500" />}
                                  {rad.rating > 0 && (
                                    <span className="flex items-center gap-0.5 text-[10px] text-amber-600 font-semibold">
                                      <Star size={10} className="fill-amber-400 stroke-amber-400" />
                                      {rad.rating.toFixed(1)}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <p className="text-[10px] text-secondary-400 mt-0.5">
                                {rad.specialization?.join(', ') || t('studies:details.generalFallback')}
                              </p>
                            </div>
                            {isSelected && (
                              <CheckCircle2 size={16} className="text-blue-600 shrink-0 mt-0.5" />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {selectedConsultantId && (
                    <div className="border-t border-secondary-100 px-4 py-3 shrink-0 bg-slate-100 space-y-2.5">
                      <p className="text-xs font-semibold text-secondary-700">{t('studies:details.writeConsultationRequest')}</p>
                      <textarea
                        rows={2}
                        placeholder={t('studies:details.consultationRequestPlaceholder')}
                        value={consultationMsg}
                        onChange={(e) => setConsultationMsg(e.target.value)}
                        className="w-full resize-none px-3 py-2.5 text-xs border border-secondary-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-slate-50"
                      />
                      <Button
                        variant="primary"
                        onClick={handleRequestConsultation}
                        disabled={!consultationMsg.trim() || requestingConsultation}
                        className="w-full py-2 rounded-2xl text-xs font-semibold gap-2"
                      >
                        <Send size={13} />
                        {requestingConsultation ? t('studies:details.sending') : t('studies:details.sendConsultationRequest')}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Report tools (shown to radiologists when the inline form is not visible) */}
          {isClaimingRadiologist && !showReportForm && (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-secondary-900">{t('studies:details.reportTools')}</h2>
              <div className="mt-4 space-y-4">
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full rounded-xl border border-secondary-200 bg-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {savedTemplates.length > 0 && (
                    <optgroup label={t('studies:details.myTemplates')}>
                      {savedTemplates.map((tpl) => (
                        <option key={`saved:${tpl.id}`} value={`saved:${tpl.id}`}>
                          {tpl.title} ({tpl.modality}{tpl.modalitySubtype ? ` · ${tpl.modalitySubtype}` : ''})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label={t('studies:details.standardTemplates')}>
                    {getTemplatesForModality(study.modality).map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>{tpl.title}</option>
                    ))}
                  </optgroup>
                </select>
                  <input
                    ref={templateFileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    className="hidden"
                    onChange={handleTemplateFileUpload}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => templateFileInputRef.current?.click()}
                    disabled={uploadingTemplate}
                    title={t('studies:details.uploadTemplateHint')}
                    className="gap-1 border border-secondary-200 whitespace-nowrap"
                  >
                    {uploadingTemplate ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
                    <span className="text-sm">{t('studies:details.uploadTemplate')}</span>
                  </Button>
                  {templateUploadError && (
                    <span role="alert" className="text-xs text-red-600">{templateUploadError}</span>
                  )}

                {selectedTemplate && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="font-medium text-secondary-900">{selectedTemplate.title}</p>
                    {selectedTemplate.description && (
                      <p className="mt-1 text-xs text-secondary-600">{selectedTemplate.description}</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedTemplate.sections.map((section) => (
                        <span key={section.key} className="badge-info">{section.label}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Case indicators */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-secondary-900">{t('studies:details.caseIndicators')}</h2>
            <div className="mt-4 space-y-3 text-sm text-secondary-600">
              <div className="flex items-start gap-3">
                <Clock3 size={16} className="mt-0.5 text-amber-500" />
                <span>{t('studies:details.deadlineMonitoring')}</span>
              </div>
              <div className="flex items-start gap-3">
                <FileText size={16} className="mt-0.5 text-blue-500" />
                <span>{t('studies:details.reportsAvailable')}</span>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 size={16} className="mt-0.5 text-green-500" />
                <span>{t('studies:details.statusBadgesInfo')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
            onClick={() => setShowDeleteDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-slate-100 p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-secondary-900">{t('studies:details.deleteStudyTitle')}</h3>
              <p className="mt-3 text-secondary-600">
                {t('studies:details.deleteConfirmText')}
              </p>
              <p className="mt-2 text-sm text-red-600">
                {t('studies:details.deletePermanentWarning')}
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setShowDeleteDialog(false)} >
                  {t('studies:details.cancel')}
                </Button>
                <Button variant="destructive" onClick={handleDelete} >
                  {t('studies:details.delete')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Release Confirmation Modal */}
      <AnimatePresence>
        {showReleaseDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
            onClick={() => setShowReleaseDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-slate-100 p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-secondary-900">{t('studies:details.releaseStudyTitle')}</h3>
              <p className="mt-3 text-secondary-600">{t('studies:details.releaseConfirmText')}</p>

              <div className="mt-3 flex items-center justify-between rounded-xl bg-white border border-secondary-200 px-3 py-2">
                <span className="text-sm text-secondary-500">{t('studies:details.releaseDestinationNumber')}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm text-secondary-900">
                    {phoneRevealed ? (study.patientPhone ?? '—') : releaseStatus?.maskedPhone ?? '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhoneRevealed((v) => !v)}
                    className="text-secondary-400 hover:text-secondary-600"
                  >
                    {phoneRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {!releaseStatus?.consentCaptured && (
                <label className="mt-4 flex items-start gap-2 text-sm text-secondary-700">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={consentGate.confirmed}
                    onChange={(e) => consentGate.setConfirmed(e.target.checked)}
                  />
                  {t('studies:details.consentCheckboxLabel')}
                </label>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setShowReleaseDialog(false)}>
                  {t('studies:details.cancel')}
                </Button>
                <Button
                  variant="primary"
                  onClick={handleRelease}
                  loading={releaseActionLoading}
                  disabled={!consentGate.canProceed}
                >
                  {t('studies:details.release')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Revoke Confirmation Modal */}
      <AnimatePresence>
        {showRevokeDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
            onClick={() => setShowRevokeDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-slate-100 p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-secondary-900">{t('studies:details.revokeStudyTitle')}</h3>
              <p className="mt-3 text-secondary-600">{t('studies:details.revokeConfirmText')}</p>
              <p className="mt-2 text-sm text-red-600">{t('studies:details.revokeDestinationNumber')}: {study.patientPhone ?? '—'}</p>

              <textarea
                className="mt-4 w-full rounded-xl border border-secondary-200 p-3 text-sm"
                rows={3}
                placeholder={t('studies:details.revokeReasonPlaceholder') ?? ''}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
              />

              <div className="mt-6 flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setShowRevokeDialog(false)}>
                  {t('studies:details.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleRevoke}
                  loading={releaseActionLoading}
                  disabled={!revokeReason.trim()}
                >
                  {t('studies:details.revoke')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cancel Study Confirmation Modal */}
      <AnimatePresence>
        {showCancelDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
            onClick={() => setShowCancelDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-slate-100 p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-secondary-900">{t('studies:details.cancelStudyTitle')}</h3>
              <p className="mt-3 text-secondary-600">{t('studies:details.cancelConfirmText')}</p>

              <textarea
                className="mt-4 w-full rounded-xl border border-secondary-200 p-3 text-sm"
                rows={3}
                placeholder={t('studies:details.cancelReasonPlaceholder') ?? ''}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />

              <div className="mt-6 flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setShowCancelDialog(false)}>
                  {t('studies:details.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleCancelStudy}
                  loading={cancelling}
                  disabled={!cancelReason.trim()}
                >
                  {t('studies:details.cancelStudy')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Report preview modal */}
      {study && (
        <ReportPreviewModal
          open={showPreview}
          study={study}
          draft={{ content: reportContent, impression: reportImpression }}
          radiologist={reportRadiologist}
          viewerUrl={studyViewerUrl}
          consultUrl={studyConsultUrl}
          submitting={submitting}
          onClose={() => setShowPreview(false)}
          onSubmit={async () => {
            await handleSubmitReport();
            setShowPreview(false);
          }}
        />
      )}
    </motion.div>
  );
};

export default StudyDetails;
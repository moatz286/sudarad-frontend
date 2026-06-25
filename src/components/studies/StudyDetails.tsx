import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { showReportMotivation, showClaimMotivation } from '../common/MotivationalToast';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock3,
  Edit2,
  FileText,
  MessageSquare,
  Mic,
  XCircle,
  MicOff,
  PlayCircle,
  Search,
  Send,
  Star,
  Stethoscope,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { format, isToday, isYesterday } from 'date-fns';
import type { Radiologist, Report, SpeechToTextState, Study } from '../../types';
import api from '../../api/axios';
import * as studiesApi from '../../api/studies';
import * as reportsApi from '../../api/reports';
import { getConsultUrl, listMyTemplates, createRegistrarReport, type SavedTemplate } from '../../api/reports';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { getTemplatesForModality } from '../../lib/reportTemplates';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import { deleteStudy } from '../../api/studies';
import { OHIFViewer } from '../common/OHIFViewer';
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

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

interface BrowserSpeechRecognitionEvent {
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

const StudyDetails: React.FC = () => {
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
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showCancelClaimDialog, setShowCancelClaimDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingClaim, setCancellingClaim] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [collabTab, setCollabTab] = useState<0 | 1>(0);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [activeConsultation, setActiveConsultation] = useState<any | null>(null);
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

  const [bookmarkId, setBookmarkId] = useState<string | null>(null);
  const [showBookmarkModal, setShowBookmarkModal] = useState(false);
  const [bookmarkNotes, setBookmarkNotes] = useState('');
  const [bookmarking, setBookmarking] = useState(false);
  const [studyViewerUrl, setStudyViewerUrl] = useState<string | undefined>();
  const [studyConsultUrl, setStudyConsultUrl] = useState<string | undefined>();

  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isRadiologist = user?.role === 'RADIOLOGIST';
  const isRegistrar = user?.role === 'REGISTRAR';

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
        error: 'Speech recognition is not available. Use Chrome or Edge for best support.',
      });
      return;
    }

    const recognition = new SpeechRecognitionConstructor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () =>
      setSpeechState((prev) => ({ ...prev, supported: true, listening: true, error: undefined }));
    recognition.onend = () =>
      setSpeechState((prev) => ({ ...prev, supported: true, listening: false }));
    recognition.onerror = (event) =>
      setSpeechState((prev) => ({
        ...prev,
        supported: true,
        listening: false,
        error: event.error || 'Speech recognition failed.',
      }));
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setSpeechState((prev) => ({ ...prev, supported: true, transcript: transcript.trim() }));
    };

    speechRecognitionRef.current = recognition;
    setSpeechState((prev) => ({ ...prev, supported: true, error: undefined }));

    return () => {
      recognition.stop();
      speechRecognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (id) fetchStudyDetails();
  }, [id]);

  // Load consultations for this study whenever the study changes
  useEffect(() => {
    if (study?.id && isRadiologist) loadConsultations(study.id);
  }, [study?.id, isRadiologist]);

  // Load saved templates for radiologist
  useEffect(() => {
    if (!isRadiologist) return;
    listMyTemplates().then(setSavedTemplates).catch(() => {});
  }, [isRadiologist]);

  // Case timer — counts up from claimedAt when study is IN_PROGRESS
  useEffect(() => {
    const claimedAt = (study?.claims as any)?.[0]?.claimedAt;
    if (!claimedAt || study?.status !== 'IN_PROGRESS') { setElapsed(0); return; }
    const start = new Date(claimedAt).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [study?.status, (study?.claims as any)?.[0]?.claimedAt]);

  // Check if this study is already bookmarked
  useEffect(() => {
    if (!study?.id || !isRadiologist) return;
    api.get('/teaching-library/favorites')
      .then(res => {
        const favs: any[] = res.data?.data ?? res.data ?? [];
        const match = favs.find((f: any) => f.study?.id === study.id || f.studyId === study.id);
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
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to save bookmark. Please try again.';
      toast.error(msg, { position: 'top-center' });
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

  const fetchStudyDetails = async () => {
    setLoading(true);
    try {
      const studyData = await studiesApi.getStudyById(id!);
      setStudy(studyData);

      studiesApi.getViewerQrUrl(studyData.id)
        .then((url) => {
          console.debug('[StudyDetails] getViewerQrUrl resolved:', url);
          if (url) setStudyViewerUrl(url);
        })
        .catch((err) => {
          console.warn('[StudyDetails] getViewerQrUrl failed:', err?.response?.status, err?.message);
          const ohifBase = import.meta.env.VITE_OHIF_URL ?? '';
          if (ohifBase && studyData.studyInstanceUID) {
            const fallback = `${ohifBase}/viewer?StudyInstanceUIDs=${studyData.studyInstanceUID}`;
            console.debug('[StudyDetails] using fallback viewerUrl:', fallback);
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
            console.debug('[StudyDetails] consultUrl resolved:', url);
            if (url) setStudyConsultUrl(url);
          })
          .catch((err) => {
            console.warn('[StudyDetails] consultUrl failed:', err?.response?.status, err?.message);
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
      setError('Failed to load study details');
    } finally {
      setLoading(false);
    }
  };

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
      setError('Failed to delete study');
    }
  };

  const handleClaim = async () => {
    try {
      await studiesApi.claimStudy(id!);
      showClaimMotivation();
      fetchStudyDetails();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? 'Failed to claim study';
      toast.error(msg, { position: 'top-center' });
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

  const handleCancelClaim = async () => {
    if (cancellingClaim) return;
    setCancellingClaim(true);
    try {
      await studiesApi.cancelClaim(id!, cancelReason || undefined);
      toast.success('Claim cancelled. Study returned to the marketplace.', { position: 'top-center' });
      setShowCancelClaimDialog(false);
      setCancelReason('');
      navigate(-1);
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? 'Failed to cancel claim';
      toast.error(msg, { position: 'top-center' });
    } finally {
      setCancellingClaim(false);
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
    if (!speechRecognitionRef.current || !speechState.supported) return;
    if (speechState.listening) {
      speechRecognitionRef.current.stop();
    } else {
      speechRecognitionRef.current.start();
    }
  };

  const appendTranscript = (target: 'content' | 'impression') => {
    const text = speechState.transcript.trim();
    if (!text) return;
    if (target === 'content') {
      setReportContent((prev) => `${prev}${prev ? '\n\n' : ''}${text}`.trim());
    } else {
      setReportImpression((prev) => `${prev}${prev ? '\n' : ''}${text}`.trim());
    }
  };

  const handleClearTranscript = () => {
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
        toast.info('Report submitted for specialist approval.', { position: 'top-center' });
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
    } catch (err: any) {
      console.error('Failed to submit report:', err);
      toast.error(err?.response?.data?.message || 'Failed to submit report. Please try again.', { position: 'top-center' });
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
        {error || 'Study not found'}
      </div>
    );
  }

  // True only for the radiologist who actually claimed this study (not a consulting guest)
  const isClaimingRadiologist = isRadiologist && (
    (study.claims as any)?.[0]?.radiologist?.user?.email === user?.email
  );
  const showReportForm = (isClaimingRadiologist && study.status === 'IN_PROGRESS') || isRegistrar;

  const claimRadiologist = (study.claims as any)?.[0]?.radiologist;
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


  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-secondary-500 hover:text-secondary-700"
          >
            <ArrowLeft size={16} />
            Back
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-secondary-900">Study Details</h1>
            <span className={cn(getStatusTone(study.status))}>{study.status}</span>
            {study.isUrgent && <span className="badge-error">URGENT</span>}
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
            Review metadata, reporting progress, and case activity for this study.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {!isRadiologist && (
            <>
              <button
                onClick={() => navigate(`/center/studies/${study.id}/edit`)}
                className="btn-secondary inline-flex items-center gap-2"
              >
                <Edit2 size={16} />
                Edit Study
              </button>
              <button
                onClick={() => setShowDeleteDialog(true)}
                className="btn-error inline-flex items-center gap-2"
              >
                <Trash2 size={16} />
                Delete Study
              </button>
            </>
          )}

          {isRadiologist && study.status === 'PENDING' && (
            <button
              onClick={handleClaim}
              disabled={!verificationStatus.isVerified}
              className={cn(
                'btn-primary inline-flex items-center gap-2',
                !verificationStatus.isVerified && 'opacity-50 cursor-not-allowed'
              )}
              title={!verificationStatus.isVerified ? 'Verification required to claim studies' : ''}
            >
              <Stethoscope size={16} />
              Claim Study
            </button>
          )}

          {isRadiologist && study.status === 'CLAIMED' && (
            <button
              onClick={handleStart}
              disabled={!verificationStatus.isVerified}
              className={cn(
                'btn-primary inline-flex items-center gap-2',
                !verificationStatus.isVerified && 'opacity-50 cursor-not-allowed'
              )}
            >
              <PlayCircle size={16} />
              Start Study
            </button>
          )}

          {isClaimingRadiologist && (study.status === 'CLAIMED' || study.status === 'IN_PROGRESS') && (
            <button
              onClick={() => setShowCancelClaimDialog(true)}
              className="btn-error inline-flex items-center gap-2"
              title="Cancel your claim on this study. A 2.5% price discount will be applied for the next radiologist."
            >
              <XCircle size={16} />
              Cancel Claim
            </button>
          )}

          {isRadiologist && (
            <button
              onClick={() => bookmarkId ? handleBookmarkRemove() : setShowBookmarkModal(true)}
              disabled={bookmarking || (!bookmarkId && study.status !== 'COMPLETED')}
              title={!bookmarkId && study.status !== 'COMPLETED' ? 'Only completed studies can be bookmarked' : bookmarkId ? 'Remove bookmark' : 'Add to teaching library'}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-colors',
                bookmarkId
                  ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                  : 'border-secondary-200 text-secondary-600 hover:border-secondary-300 hover:bg-secondary-50',
                (bookmarking || (!bookmarkId && study.status !== 'COMPLETED')) && 'opacity-50 cursor-not-allowed',
              )}
            >
              {bookmarkId ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              {bookmarkId ? 'Bookmarked' : 'Bookmark'}
            </button>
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
              className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white shadow-2xl p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100">
                    <Bookmark size={18} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-secondary-900">Add to Teaching Library</p>
                    <p className="text-xs text-secondary-400">{study.patientName} · {study.modality}</p>
                  </div>
                </div>
                <button onClick={() => setShowBookmarkModal(false)} className="p-1.5 rounded-lg hover:bg-secondary-100 text-secondary-400">
                  <X size={16} />
                </button>
              </div>
              <label className="block text-xs font-medium text-secondary-600 mb-1.5">
                Teaching notes <span className="text-secondary-400">(optional)</span>
              </label>
              <textarea
                value={bookmarkNotes}
                onChange={e => setBookmarkNotes(e.target.value)}
                placeholder="Key findings, learning points, rare diagnosis…"
                rows={3}
                className="w-full rounded-xl border border-secondary-200 px-3 py-2.5 text-sm text-secondary-900 placeholder:text-secondary-400 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none"
              />
              <div className="flex gap-2 mt-4 justify-end">
                <button onClick={() => setShowBookmarkModal(false)} className="btn-secondary text-sm px-4 py-2">
                  Cancel
                </button>
                <button
                  onClick={handleBookmarkSave}
                  disabled={bookmarking}
                  className="btn-primary text-sm px-4 py-2 inline-flex items-center gap-2"
                >
                  <BookmarkCheck size={15} />
                  {bookmarking ? 'Saving…' : 'Save Bookmark'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Case summary */}
      <div className="bg-linear-to-r from-blue-50 to-indigo-50 border-l-4 border-blue-500 rounded-2xl p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-700">Case summary</p>
            <p className="mt-1 text-secondary-700">
              Study for {study.patientName} ({study.modality}) with deadline{' '}
              {format(new Date(study.deadline), 'PPpp')}.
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
              <p className="font-semibold text-secondary-900">Tumor case workflow enabled</p>
              <p className="mt-1 text-sm text-secondary-600">
                This case follows the tumor-specific turnaround target of 36 hours.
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
            <h2 className="text-lg font-semibold text-secondary-900">Study information</h2>
            <p className="mt-1 text-sm text-secondary-500">Core patient and study metadata.</p>

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Study UID</p>
                <p className="mt-2 break-all text-sm text-secondary-900">{study.studyInstanceUID}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Modality</p>
                <p className="mt-2 text-sm text-secondary-900">{study.modality}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Patient Name</p>
                <p className="mt-2 text-sm text-secondary-900">{study.patientName}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Patient ID</p>
                <p className="mt-2 text-sm text-secondary-900">{study.patientId}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Age / Gender</p>
                <p className="mt-2 text-sm text-secondary-900">
                  {study.patientAge || 'N/A'} / {study.patientGender || 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Deadline</p>
                <p
                  className={cn(
                    'mt-2 text-sm',
                    new Date(study.deadline) < new Date()
                      ? 'text-red-600 font-medium'
                      : 'text-secondary-900'
                  )}
                >
                  {format(new Date(study.deadline), 'PPpp')}
                </p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Description</p>
                <p className="mt-2 text-sm text-secondary-900">
                  {study.description || 'No description provided.'}
                </p>
              </div>
            </div>
          </div>

          {/* DICOM Viewer */}
          <div className="card p-6">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-secondary-900">DICOM Viewer</h2>
              <p className="mt-1 text-sm text-secondary-500">
                View DICOM images directly in your browser. Use the fullscreen button to expand.
              </p>
            </div>
            <OHIFViewer studyId={study.id} />
          </div>

          {/* Inline report form for radiologists with IN_PROGRESS status */}
          {showReportForm && (
            <div className="card p-6 space-y-6">
              {isRegistrar && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
                  Your report will be submitted as a preliminary report pending specialist approval. It will not be visible to the center until the specialist approves it.
                </div>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-secondary-900">Write Report</h2>
                  <p className="mt-1 text-sm text-secondary-500">
                    {isRegistrar
                      ? 'Write your preliminary report. Your supervising specialist will review and approve it.'
                      : 'Fill in your findings and impression for this study.'}
                  </p>
                </div>
                {/* Template selector */}
                <div className="flex items-center gap-2 shrink-0">
                  <label className="text-sm font-medium text-secondary-700 whitespace-nowrap">
                    Template
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="rounded-xl border border-secondary-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {savedTemplates.length > 0 && (
                      <optgroup label="My Templates">
                        {savedTemplates.map((t) => (
                          <option key={`saved:${t.id}`} value={`saved:${t.id}`}>
                            {t.title} ({t.modality}{t.modalitySubtype ? ` · ${t.modalitySubtype}` : ''})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Standard Templates">
                      {getTemplatesForModality(study.modality).map((t) => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </optgroup>
                  </select>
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
                    <p className="font-medium text-secondary-900">Speech-to-text</p>
                    <p className="text-xs text-secondary-600">
                      Dictate findings using your microphone; then insert into a field.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleToggleSpeech}
                      disabled={!speechState.supported}
                      className={cn(
                        'inline-flex items-center gap-2',
                        speechState.listening ? 'btn-primary' : 'btn-secondary',
                        !speechState.supported && 'opacity-40 cursor-not-allowed'
                      )}
                    >
                      {speechState.listening ? <MicOff size={16} /> : <Mic size={16} />}
                      {speechState.listening ? 'Stop Dictation' : 'Start Dictation'}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearTranscript}
                      disabled={!speechState.transcript}
                      className="btn-secondary inline-flex items-center gap-2 disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                      Clear
                    </button>
                  </div>
                </div>

                {speechState.error && (
                  <p className="mt-3 text-xs text-red-600">{speechState.error}</p>
                )}

                {speechState.transcript && (
                  <div className="mt-3 space-y-3">
                    <div className="rounded-xl bg-white border border-slate-200 px-3 py-3 text-xs text-secondary-700 whitespace-pre-wrap">
                      {speechState.transcript}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => appendTranscript('content')}
                        className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                      >
                        <FileText size={13} /> Insert into Content
                      </button>
                      <button
                        type="button"
                        onClick={() => appendTranscript('impression')}
                        className="btn-secondary inline-flex items-center gap-1.5 text-xs"
                      >
                        <CheckCircle2 size={13} /> Insert into Impression
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Report Content */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-secondary-700">
                    Report Content
                  </label>
                  {draftSaved === 'saving' && (
                    <span className="text-xs text-secondary-400 animate-pulse">Saving draft…</span>
                  )}
                  {draftSaved === 'saved' && (
                    <span className="text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle2 size={11} /> Draft saved
                    </span>
                  )}
                </div>
                <textarea
                  rows={10}
                  value={reportContent}
                  onChange={(e) => setReportContent(e.target.value)}
                  placeholder="Enter report content…"
                  className="w-full rounded-xl border border-secondary-200 bg-white px-4 py-3 text-sm text-secondary-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                />
                <p className="text-xs text-secondary-400">
                  The selected template pre-fills a structured report that you can edit before submission.
                </p>
              </div>

              {/* Impression */}
              <div className="space-y-1">
                <label className="block text-sm font-medium text-secondary-700">Impression</label>
                <textarea
                  rows={3}
                  value={reportImpression}
                  onChange={(e) => setReportImpression(e.target.value)}
                  placeholder="Clinical impression…"
                  className="w-full rounded-xl border border-secondary-200 bg-white px-4 py-3 text-sm text-secondary-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                />
              </div>

              <div className="flex justify-end pt-2">
                {isRegistrar ? (
                  <button
                    onClick={handleSubmitReport}
                    disabled={!reportContent || submitting}
                    className="btn-primary inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Send size={16} />
                    {submitting ? 'Submitting...' : 'Submit for Approval'}
                  </button>
                ) : (
                  <button
                    onClick={() => setShowPreview(true)}
                    disabled={!reportContent}
                    className="btn-primary inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FileText size={16} />
                    Preview &amp; Submit
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Reports + History tabs */}
          <div className="card p-6">
            <div className="flex border-b border-secondary-100 mb-5 gap-1">
              {['Reports', 'History'].map((label, i) => (
                <button
                  key={label}
                  onClick={() => setActiveTab(i)}
                  className={cn(
                    'px-4 py-2 text-sm font-medium transition-colors',
                    activeTab === i
                      ? 'border-b-2 border-blue-600 text-blue-600'
                      : 'text-secondary-500 hover:text-secondary-700'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 0 && (
              reports.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-secondary-500">
                  No reports have been submitted yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {reports.map((report) => (
                    <div key={report.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-semibold text-secondary-900">Report v{report.version}</p>
                          <p className="text-sm text-secondary-500">
                            {report.createdAt
                              ? format(new Date(report.createdAt), 'PPpp')
                              : 'Recently submitted'}
                          </p>
                        </div>
                        <span className={report.status === 'FINAL' ? 'badge-success' : 'badge-info'}>
                          {report.status}
                        </span>
                      </div>
                      <div className="mt-4 space-y-4 text-sm text-secondary-700">
                        <div>
                          <p className="font-medium text-secondary-900">Content</p>
                          <p className="mt-1 whitespace-pre-wrap">
                            {report.content.substring(0, 200)}…
                          </p>
                        </div>
                        {report.impression && (
                          <div>
                            <p className="font-medium text-secondary-900">Impression</p>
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
                Timeline and detailed study activity will appear here soon.
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick info */}
          <div className="card p-6 bg-linear-to-br from-slate-900 to-slate-800 text-white">
            <h2 className="text-lg font-semibold">Quick info</h2>
            <div className="mt-5 space-y-4">
              <div>
                <p className="text-sm text-slate-300">Center</p>
                <p className="mt-1 font-medium text-white">{study.center.name}</p>
              </div>
              <div>
                <p className="text-sm text-slate-300">Price</p>
                <p className="mt-1 text-2xl font-bold text-white">SDG {study.price}</p>
              </div>
              <div>
                <p className="text-sm text-slate-300">Reports</p>
                <p className="mt-1 font-medium text-white">{reports.length}</p>
              </div>
              <div>
                <p className="text-sm text-slate-300">Assigned workflow</p>
                <p className="mt-1 font-medium text-white">
                  {isRadiologist ? 'Radiologist view' : 'Center tracking'}
                </p>
              </div>
            </div>
          </div>

          {/* Collaboration panel (radiologists only) */}
          {isRadiologist && (
            <div className="card flex flex-col overflow-hidden" style={{ height: '580px' }}>

              {/* ── Header ── */}
              <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-secondary-100 shrink-0">
                <h2 className="text-sm font-semibold text-secondary-900 flex items-center gap-2">
                  <div className="p-1.5 bg-blue-100 rounded-lg">
                    <Users size={13} className="text-blue-600" />
                  </div>
                  Case Collaboration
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
                    {connected ? 'Live' : 'Offline'}
                  </div>
                )}
              </div>

              {/* ── Tabs ── */}
              <div className="flex border-b border-secondary-100 px-4 gap-1 shrink-0 bg-white">
                {(['Consultations', 'Invite'] as const).map((label, i) => (
                  <button
                    key={label}
                    onClick={() => {
                      setCollabTab(i as 0 | 1);
                      if (i === 1 && availableConsultants.length === 0) loadAvailableConsultants();
                    }}
                    className={cn(
                      'relative py-2.5 px-3 text-xs font-medium transition-colors',
                      collabTab === i ? 'text-blue-600' : 'text-secondary-500 hover:text-secondary-700'
                    )}
                  >
                    {label}
                    {collabTab === i && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-t-full" />
                    )}
                    {i === 0 && consultations.filter((c) => !c.response && !c.isResolved).length > 0 && (
                      <span className="ml-1.5 rounded-full bg-orange-500 text-white px-1.5 py-px text-[10px] font-bold">
                        {consultations.filter((c) => !c.response && !c.isResolved).length}
                      </span>
                    )}
                  </button>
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
                          <p className="text-xs font-medium text-secondary-600">No consultations yet</p>
                          <p className="text-xs text-secondary-400 mt-1">Use the Invite tab to request one</p>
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
                                    ? 'border-orange-200 bg-white shadow-sm'
                                    : 'border-secondary-100 bg-white shadow-sm hover:border-blue-200 hover:shadow-md'
                                )}
                              >
                                <button
                                  onClick={() => !pendingAcceptance && setActiveConsultation(c)}
                                  disabled={pendingAcceptance}
                                  className="w-full text-left p-3 flex items-start gap-3 disabled:cursor-default"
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
                                        Dr. {other?.user?.firstName} {other?.user?.lastName}
                                      </p>
                                      <span className={cn(
                                        'shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold',
                                        c.isResolved
                                          ? 'bg-secondary-100 text-secondary-500'
                                          : pendingAcceptance
                                          ? 'bg-orange-100 text-orange-700'
                                          : 'bg-blue-100 text-blue-700'
                                      )}>
                                        {c.isResolved ? 'Resolved' : pendingAcceptance ? 'Pending' : 'Active'}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-secondary-400 mt-0.5">
                                      {other?.specialization?.join(', ') || 'Radiologist'}
                                    </p>
                                    <p className="text-xs text-secondary-500 truncate mt-1 leading-relaxed">
                                      {c.message}
                                    </p>
                                  </div>
                                </button>
                                {pendingAcceptance && (
                                  <div className="px-3 pb-3 border-t border-orange-100 bg-orange-50/60">
                                    <p className="text-xs text-orange-700 mt-2 mb-2.5 leading-relaxed line-clamp-2">{c.message}</p>
                                    <button
                                      onClick={() => handleAcceptConsultation(c.id)}
                                      disabled={isAccepting}
                                      className="w-full py-2 text-xs bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-1.5"
                                    >
                                      <CheckCircle2 size={13} />
                                      {isAccepting ? 'Accepting…' : 'Accept & Start Chat'}
                                    </button>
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
                          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-secondary-100 shrink-0 bg-white">
                            <button
                              onClick={() => setActiveConsultation(null)}
                              className="p-1.5 rounded-lg hover:bg-secondary-100 text-secondary-500 transition-colors shrink-0"
                              aria-label="Back to consultations"
                            >
                              <ArrowLeft size={14} />
                            </button>
                            <div className="w-8 h-8 rounded-full bg-linear-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
                              {initials}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-secondary-900 leading-tight">
                                Dr. {other?.user?.firstName} {other?.user?.lastName}
                              </p>
                              <p className="text-[10px] text-secondary-400">
                                {other?.specialization?.join(', ') || 'Radiologist'}
                              </p>
                            </div>
                            <span className={cn(
                              'shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold',
                              activeConsultation.isResolved
                                ? 'bg-secondary-100 text-secondary-500'
                                : 'bg-blue-100 text-blue-700'
                            )}>
                              {activeConsultation.isResolved ? 'Resolved' : 'Active'}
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
                          if (isToday(d)) return format(d, 'HH:mm');
                          if (isYesterday(d)) return `Yesterday · ${format(d, 'HH:mm')}`;
                          return format(d, 'MMM d · HH:mm');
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
                                : 'bg-white border border-secondary-100 text-secondary-900 rounded-bl-sm'
                            )}>
                              <p className="text-xs leading-relaxed wrap-break-word">{text}</p>
                              <p className={cn(
                                'text-[10px] mt-1.5 self-end whitespace-nowrap',
                                isSelf ? 'text-blue-200' : 'text-secondary-400'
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
                              <div className="w-full rounded-2xl border border-orange-200 bg-white shadow-sm p-4">
                                <div className="flex items-center gap-2.5 mb-3">
                                  <div className="w-8 h-8 rounded-full bg-linear-to-br from-orange-400 to-orange-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                    {reqInit}
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold text-secondary-900">
                                      Dr. {req?.user?.firstName} {req?.user?.lastName}
                                    </p>
                                    <p className="text-[10px] text-orange-600 font-medium">Consultation request</p>
                                  </div>
                                </div>
                                <p className="text-xs text-secondary-700 leading-relaxed bg-orange-50 rounded-xl p-3 border border-orange-100">
                                  {activeConsultation.message}
                                </p>
                              </div>
                              <button
                                onClick={() => handleAcceptConsultation(activeConsultation.id)}
                                disabled={isAccepting}
                                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-2xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm"
                              >
                                <CheckCircle2 size={14} />
                                {isAccepting ? 'Accepting…' : 'Accept & Start Chat'}
                              </button>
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
                                <p className="text-sm font-semibold text-secondary-800">Awaiting response</p>
                                <p className="text-xs text-secondary-500 mt-1">
                                  Dr. {con?.user?.firstName} {con?.user?.lastName} has been notified
                                </p>
                              </div>
                              <div className="w-full rounded-2xl bg-white border border-secondary-100 shadow-sm p-4">
                                <p className="text-[10px] font-semibold text-secondary-400 uppercase tracking-wide mb-2">Your request</p>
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
                              {((activeConsultation as any).chatMessages as any[] ?? []).map(
                                (m: any, idx: number) =>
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
                              <div className="border-t border-secondary-100 px-4 py-4 shrink-0 bg-white">
                                <div className="flex items-center gap-2 mb-3">
                                  <div className="p-1 bg-green-100 rounded-full">
                                    <CheckCircle2 size={12} className="text-green-600" />
                                  </div>
                                  <p className="text-xs font-semibold text-secondary-700">Consultation resolved</p>
                                  {activeConsultation.resolvedAt && (
                                    <p className="text-[10px] text-secondary-400 ml-auto">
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
                                            s <= activeConsultation.consultationRating
                                              ? 'fill-amber-400 stroke-amber-400'
                                              : 'stroke-secondary-200'
                                          } />
                                        ))}
                                      </div>
                                      <p className="text-xs text-secondary-600">Your rating</p>
                                    </div>
                                  ) : (
                                    <div className="px-3 py-3 bg-amber-50 rounded-2xl border border-amber-100">
                                      <p className="text-xs font-medium text-secondary-700 mb-3">
                                        How was Dr. {consultingRad?.user?.firstName}'s consultation?
                                      </p>
                                      <div className="flex gap-2 items-center">
                                        {[1,2,3,4,5].map((s) => (
                                          <button
                                            key={s}
                                            disabled={isRating}
                                            onClick={() => handleRateConsultation(activeConsultation.id, s)}
                                            onMouseEnter={() => setHoverRating(s)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            className="disabled:opacity-50 transition-transform hover:scale-110 active:scale-95"
                                            aria-label={`${s} star${s > 1 ? 's' : ''}`}
                                          >
                                            <Star size={26} className={cn(
                                              'transition-colors',
                                              s <= (hoverRating || 0)
                                                ? 'fill-amber-400 stroke-amber-400'
                                                : 'stroke-secondary-300'
                                            )} />
                                          </button>
                                        ))}
                                        {isRating && <p className="text-[10px] text-secondary-400 ml-1">Saving…</p>}
                                      </div>
                                    </div>
                                  )
                                )}
                              </div>
                            ) : (
                              /* Active chat input */
                              <div className="border-t border-secondary-100 px-4 py-3 shrink-0 bg-white">
                                {chatError && <p className="text-xs text-red-500 mb-2">{chatError}</p>}
                                <div className="flex items-end gap-2">
                                  <textarea
                                    rows={1}
                                    placeholder={connected ? 'Type a message…' : 'Connecting…'}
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
                                  <button
                                    onClick={handleSendChat}
                                    disabled={!chatMessage.trim() || !connected}
                                    className="p-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-2xl transition-colors shrink-0"
                                    aria-label="Send"
                                  >
                                    <Send size={14} />
                                  </button>
                                </div>
                                {isRequesterRole && (
                                  <button
                                    onClick={() => handleResolveConsultation(activeConsultation.id)}
                                    disabled={isResolving}
                                    className="mt-2 w-full py-1.5 text-[10px] font-medium text-secondary-400 hover:text-secondary-600 disabled:opacity-50 transition-colors"
                                  >
                                    {isResolving ? 'Resolving…' : 'Mark as resolved'}
                                  </button>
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
                        <p className="text-xs font-medium text-secondary-600">Loading consultants…</p>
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
                                : 'border-secondary-100 bg-white hover:border-blue-200 hover:shadow-sm'
                            )}
                          >
                            <div className="w-9 h-9 rounded-full bg-linear-to-br from-violet-400 to-violet-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
                              {radInit}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-secondary-900">
                                  Dr. {rad.user?.firstName} {rad.user?.lastName}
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
                                {rad.specialization?.join(', ') || 'General'}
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
                    <div className="border-t border-secondary-100 px-4 py-3 shrink-0 bg-white space-y-2.5">
                      <p className="text-xs font-semibold text-secondary-700">Write your consultation request</p>
                      <textarea
                        rows={2}
                        placeholder="Describe the clinical question or what you need a second opinion on…"
                        value={consultationMsg}
                        onChange={(e) => setConsultationMsg(e.target.value)}
                        className="w-full resize-none px-3 py-2.5 text-xs border border-secondary-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-slate-50"
                      />
                      <button
                        onClick={handleRequestConsultation}
                        disabled={!consultationMsg.trim() || requestingConsultation}
                        className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl text-xs font-semibold transition-colors flex items-center justify-center gap-2"
                      >
                        <Send size={13} />
                        {requestingConsultation ? 'Sending…' : 'Send Consultation Request'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Report tools (shown to radiologists when the inline form is not visible) */}
          {isClaimingRadiologist && !showReportForm && (
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-secondary-900">Report tools</h2>
              <div className="mt-4 space-y-4">
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full rounded-xl border border-secondary-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {savedTemplates.length > 0 && (
                    <optgroup label="My Templates">
                      {savedTemplates.map((t) => (
                        <option key={`saved:${t.id}`} value={`saved:${t.id}`}>
                          {t.title} ({t.modality}{t.modalitySubtype ? ` · ${t.modalitySubtype}` : ''})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Standard Templates">
                    {getTemplatesForModality(study.modality).map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </optgroup>
                </select>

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
            <h2 className="text-lg font-semibold text-secondary-900">Case indicators</h2>
            <div className="mt-4 space-y-3 text-sm text-secondary-600">
              <div className="flex items-start gap-3">
                <Clock3 size={16} className="mt-0.5 text-amber-500" />
                <span>Deadline-sensitive case monitoring is enabled for this study.</span>
              </div>
              <div className="flex items-start gap-3">
                <FileText size={16} className="mt-0.5 text-blue-500" />
                <span>All submitted reports remain available in the reports tab for review.</span>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 size={16} className="mt-0.5 text-green-500" />
                <span>Status badges reflect the latest workflow state from the backend.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showCancelClaimDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
            onClick={() => setShowCancelClaimDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-secondary-900">Cancel Study Claim</h3>
              <p className="mt-3 text-secondary-600">
                Are you sure you want to cancel your claim on this study? The study will be returned to the marketplace.
              </p>
              <p className="mt-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                A <strong>2.5% price discount</strong> will be applied to the study for the next radiologist who claims it.
              </p>
              <div className="mt-4">
                <label className="block text-sm font-medium text-secondary-700 mb-1">Reason (optional)</label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={3}
                  placeholder="e.g. Unable to complete due to image quality issues..."
                  className="w-full px-3 py-2 border border-secondary-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-400"
                />
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button onClick={() => setShowCancelClaimDialog(false)} className="btn-secondary">
                  Keep Claim
                </button>
                <button onClick={handleCancelClaim} disabled={cancellingClaim} className="btn-error inline-flex items-center gap-2 disabled:opacity-50">
                  {cancellingClaim && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                  Cancel Claim
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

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
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-secondary-900">Delete Study</h3>
              <p className="mt-3 text-secondary-600">
                Are you sure you want to delete this study? This action cannot be undone.
              </p>
              <p className="mt-2 text-sm text-red-600">
                This will permanently delete all DICOM files and reports.
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button onClick={() => setShowDeleteDialog(false)} className="btn-secondary">
                  Cancel
                </button>
                <button onClick={handleDelete} className="btn-error">
                  Delete
                </button>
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

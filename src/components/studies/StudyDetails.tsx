import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Tab,
  Tabs,
  TextField,
} from '@mui/material';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  Mic,
  MicOff,
  PlayCircle,
  Send,
  Stethoscope,
  Save,
  Trash2,
  WandSparkles,
  Edit2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import type { Report, SpeechToTextState, Study } from '../../types';
import * as studiesApi from '../../api/studies';
import * as reportsApi from '../../api/reports';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { useVerificationStatus } from '../../hooks/useVerificationStatus';
import { deleteStudy, getDicomUrls } from '../../api/studies';
import { OHIFViewer } from '../common/OHIFViewer';

// Mock report templates since the endpoint doesn't exist
const getMockTemplates = (modality: string) => {
  return [
    {
      id: 'default',
      modality: modality,
      title: `${modality} Report Template`,
      description: 'Standard report template for this modality',
      sections: [
        { key: 'clinical', label: 'Clinical History', type: 'clinical', placeholder: 'Enter clinical history...' },
        { key: 'findings', label: 'Findings', type: 'findings', placeholder: 'Describe the findings...' },
        { key: 'impression', label: 'Impression', type: 'impression', placeholder: 'Enter impression...' },
      ],
      isDefault: true,
    },
  ];
};

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

interface BrowserSpeechRecognitionEvent {
  results: {
    [key: number]: {
      [key: number]: {
        transcript: string;
      };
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

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div role="tabpanel" hidden={value !== index} {...other}>
      {value === index && <div className="pt-5">{children}</div>}
    </div>
  );
}

const fieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '0.9rem',
    backgroundColor: '#fff',
  },
  '& .MuiFormHelperText-root': {
    marginLeft: 0,
  },
};



const StudyDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { status: verificationStatus } = useVerificationStatus();
  const [study, setStudy] = useState<Study | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [reportDialog, setReportDialog] = useState(false);
  const [reportContent, setReportContent] = useState('');
  const [reportFindings, setReportFindings] = useState('');
  const [reportImpression, setReportImpression] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [viewerUrlInput, setViewerUrlInput] = useState('');
  const [speechState, setSpeechState] = useState<SpeechToTextState>({
    supported: false,
    listening: false,
    transcript: '',
  });

  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isRadiologist = user?.role === 'RADIOLOGIST';

  useEffect(() => {
    const SpeechRecognitionConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionConstructor) {
      setSpeechState({
        supported: false,
        listening: false,
        transcript: '',
        error: 'Speech-to-text is not supported in this browser.',
      });
      return;
    }

    const recognition = new SpeechRecognitionConstructor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setSpeechState((previous) => ({
        ...previous,
        supported: true,
        listening: true,
        error: undefined,
      }));
    };

    recognition.onend = () => {
      setSpeechState((previous) => ({
        ...previous,
        supported: true,
        listening: false,
      }));
    };

    recognition.onerror = (event) => {
      setSpeechState((previous) => ({
        ...previous,
        supported: true,
        listening: false,
        error: event.error || 'Speech recognition failed.',
      }));
    };

    recognition.onresult = (event) => {
      const transcript = Array.from({ length: event.results.length })
        .map((_, index) => event.results[index]?.[0]?.transcript || '')
        .join(' ')
        .trim();

      setSpeechState((previous) => ({
        ...previous,
        supported: true,
        transcript,
      }));
    };

    speechRecognitionRef.current = recognition;
    setSpeechState((previous) => ({
      ...previous,
      supported: true,
      error: undefined,
    }));

    return () => {
      recognition.stop();
      speechRecognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (id) {
      fetchStudyDetails();
    }
  }, [id]);

  const [dicomUrls, setDicomUrls] = useState<string[]>([]);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  useEffect(() => {
    if (id && study) {
      fetchDicomUrls();
    }
  }, [id, study]);

  const fetchDicomUrls = async () => {
    try {
      const urls = await getDicomUrls(id!);
      setDicomUrls(urls);
    } catch (error) {
      console.error('Failed to fetch DICOM URLs:', error);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteStudy(id!);
      navigate('/center/studies');
    } catch (error) {
      console.error('Failed to delete study:', error);
      setError('Failed to delete study');
    }
  };

  const fetchStudyDetails = async () => {
    setLoading(true);
    try {
      const studyData = await studiesApi.getStudyById(id!);
      setStudy(studyData);

      const reportsData = await reportsApi.getStudyReports(id!);
      setReports(reportsData);

      // Use mock templates since the endpoint doesn't exist
      const mockTemplates = getMockTemplates(studyData.modality);
      setSelectedTemplateId(mockTemplates[0].id);

      // Set viewer URL from study DICOM path
      setViewerUrlInput(studyData.dicomPath || '');

      // Pre-fill report content if no reports exist
      if (reportsData.length === 0) {
        const prefilledContent = mockTemplates[0].sections
          .map(section => `${section.label}: ${section.placeholder || ''}`)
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
    const templates = getMockTemplates(study?.modality || 'CT');
    return templates.find((template) => template.id === selectedTemplateId) || templates[0];
  }, [study?.modality, selectedTemplateId]);

  const viewerDisplayUrl = viewerUrlInput || study?.dicomPath || '';
  const hasEmbeddableViewer = viewerDisplayUrl.startsWith('http://') || viewerDisplayUrl.startsWith('https://');

  const handleClaim = async () => {
    try {
      await studiesApi.claimStudy(id!);
      fetchStudyDetails();
    } catch (claimError) {
      console.error('Failed to claim study:', claimError);
    }
  };

  const handleStart = async () => {
    try {
      await studiesApi.startStudy(id!);
      fetchStudyDetails();
    } catch (startError) {
      console.error('Failed to start study:', startError);
    }
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const templates = getMockTemplates(study?.modality || 'CT');
    const template = templates.find((item) => item.id === templateId);

    if (!template) return;

    const prefilledContent = template.sections
      .map(section => `${section.label}: ${section.placeholder || ''}`)
      .join('\n\n');
    setReportContent(prefilledContent);
  };

  const handleToggleSpeech = () => {
    if (!speechRecognitionRef.current || !speechState.supported) {
      return;
    }

    if (speechState.listening) {
      speechRecognitionRef.current.stop();
      return;
    }

    speechRecognitionRef.current.start();
  };

  const appendTranscript = (target: 'content' | 'findings' | 'impression') => {
    if (!speechState.transcript) {
      return;
    }

    const transcriptToInsert = speechState.transcript.trim();

    if (!transcriptToInsert) {
      return;
    }

    if (target === 'content') {
      setReportContent((previous) => `${previous}${previous ? '\n\n' : ''}${transcriptToInsert}`.trim());
      return;
    }

    if (target === 'findings') {
      setReportFindings((previous) => `${previous}${previous ? '\n' : ''}${transcriptToInsert}`.trim());
      return;
    }

    setReportImpression((previous) => `${previous}${previous ? '\n' : ''}${transcriptToInsert}`.trim());
  };

  const handleClearTranscript = () => {
    setSpeechState((previous) => ({
      ...previous,
      transcript: '',
      error: previous.supported ? undefined : previous.error,
    }));
  };

  const handleSubmitReport = async () => {
    if (!reportContent) return;

    setSubmitting(true);
    try {
      const findings = reportFindings ? JSON.parse(reportFindings) : {};

      await reportsApi.createReport({
        studyId: id!,
        content: reportContent,
        findings,
        impression: reportImpression,
        speechToTextTranscript: speechState.transcript || undefined,
      });

      setReportDialog(false);
      fetchStudyDetails();
    } catch (submitError) {
      console.error('Failed to submit report:', submitError);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusTone = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'badge-warning';
      case 'CLAIMED':
      case 'IN_PROGRESS':
        return 'badge-info';
      case 'COMPLETED':
        return 'badge-success';
      case 'REBOUND':
        return 'badge-error';
      default:
        return 'badge-info';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !study) {
    return (
      <Alert severity="error" sx={{ borderRadius: '1rem' }}>
        {error || 'Study not found'}
      </Alert>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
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
    </div>

        <div className="flex flex-wrap gap-3">
          {isRadiologist && study.status === 'PENDING' && (
            <button
              onClick={handleClaim}
              className={`btn-primary inline-flex items-center gap-2 ${!verificationStatus.isVerified ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={!verificationStatus.isVerified}
              title={!verificationStatus.isVerified ? 'Verification required to claim studies' : ''}
            >
              <Stethoscope size={16} />
              Claim Study
            </button>
          )}

          {isRadiologist && study.status === 'CLAIMED' && (
            <button
              onClick={handleStart}
              className={`btn-primary inline-flex items-center gap-2 ${!verificationStatus.isVerified ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={!verificationStatus.isVerified}
              title={!verificationStatus.isVerified ? 'Verification required to start studies' : ''}
            >
              <PlayCircle size={16} />
              Start Study
            </button>
          )}

          {isRadiologist && study.status === 'IN_PROGRESS' && (
            <button
              onClick={() => setReportDialog(true)}
              className={`btn-primary inline-flex items-center gap-2 ${!verificationStatus.isVerified ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={!verificationStatus.isVerified}
              title={!verificationStatus.isVerified ? 'Verification required to submit reports' : ''}
            >
              <Send size={16} />
              Submit Report
            </button>
          )}
        </div>
      </div>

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
        <div className="space-y-6 xl:col-span-2">
          {/* Study Information */}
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
                    new Date(study.deadline) < new Date() ? 'text-red-600 font-medium' : 'text-secondary-900'
                  )}
                >
                  {format(new Date(study.deadline), 'PPpp')}
                </p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary-500">Description</p>
                <p className="mt-2 text-sm text-secondary-900">{study.description || 'No description provided.'}</p>
              </div>
            </div>
          </div>

          {/* DICOM Viewer Section */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-secondary-900">DICOM Viewer</h2>
                <p className="mt-1 text-sm text-secondary-500">View DICOM images directly in your browser</p>
              </div>
              {dicomUrls.length > 0 && (
                <span className="badge-info">{dicomUrls.length} images</span>
              )}
            </div>
            <OHIFViewer dicomUrls={dicomUrls} studyInstanceUID={study.studyInstanceUID} />
          </div>

          {/* Reports Tab */}
          <div className="card p-6">
            <Tabs value={tabValue} onChange={(_event, value) => setTabValue(value)}>
              <Tab label="Reports" />
              <Tab label="History" />
            </Tabs>

            <TabPanel value={tabValue} index={0}>
              {reports.length === 0 ? (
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
                            {report.createdAt ? format(new Date(report.createdAt), 'PPpp') : 'Recently submitted'}
                          </p>
                        </div>
                        <Chip
                          label={report.status}
                          size="small"
                          color={report.status === 'FINAL' ? 'success' : 'default'}
                        />
                      </div>
                      <div className="mt-4 space-y-4 text-sm text-secondary-700">
                        <div>
                          <p className="font-medium text-secondary-900">Content</p>
                          <p className="mt-1 whitespace-pre-wrap">{report.content.substring(0, 200)}...</p>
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
              )}
            </TabPanel>

            <TabPanel value={tabValue} index={1}>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-secondary-500">
                Timeline and detailed study activity will appear here soon.
              </div>
            </TabPanel>
          </div>
        </div>

        <div className="space-y-6">
          {/* Quick Info */}
          <div className="card p-6 bg-linear-to-br from-slate-900 to-slate-800 text-white">
            <h2 className="text-lg font-semibold">Quick info</h2>
            <div className="mt-5 space-y-4">
              <div>
                <p className="text-sm text-slate-300">Center</p>
                <p className="mt-1 font-medium text-white">{study.center.name}</p>
              </div>
              <div>
                <p className="text-sm text-slate-300">Price</p>
                <p className="mt-1 text-2xl font-bold text-white">${study.price}</p>
              </div>
              <div>
                <p className="text-sm text-slate-300">Reports</p>
                <p className="mt-1 font-medium text-white">{reports.length}</p>
              </div>
              <div>
                <p className="text-sm text-slate-300">Assigned workflow</p>
                <p className="mt-1 font-medium text-white">{isRadiologist ? 'Radiologist view' : 'Center tracking'}</p>
              </div>
            </div>
          </div>

          {/* Report Tools */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-secondary-900">Report tools</h2>
            <div className="mt-4 space-y-4">
              <TextField
                select
                label="Report Template"
                fullWidth
                value={selectedTemplateId}
                onChange={(event) => handleTemplateChange(event.target.value)}
                sx={fieldSx}
              >
                {getMockTemplates(study.modality).map((template) => (
                  <MenuItem key={template.id} value={template.id}>
                    {template.title}
                  </MenuItem>
                ))}
              </TextField>

              {selectedTemplate && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="font-medium text-secondary-900">{selectedTemplate.title}</p>
                  {selectedTemplate.description && (
                    <p className="mt-1 text-xs text-secondary-600">{selectedTemplate.description}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedTemplate.sections.map((section) => (
                      <span key={section.key} className="badge-info">
                        {section.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Case Indicators */}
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

      <Dialog open={showDeleteDialog} onClose={() => setShowDeleteDialog(false)}>
        <DialogTitle>Delete Study</DialogTitle>
        <DialogContent>
          <p>Are you sure you want to delete this study? This action cannot be undone.</p>
          <p className="mt-2 text-sm text-red-600">This will permanently delete all DICOM files and reports.</p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowDeleteDialog(false)}>Cancel</Button>
          <Button onClick={handleDelete} variant="contained" color="error">
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Report Submission Dialog */}
      <Dialog open={reportDialog} onClose={() => setReportDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Submit Report</DialogTitle>
        <DialogContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
            <TextField
              select
              label="Report Template"
              fullWidth
              value={selectedTemplateId}
              onChange={(event) => handleTemplateChange(event.target.value)}
              sx={fieldSx}
            >
              {getMockTemplates(study.modality).map((template) => (
                <MenuItem key={template.id} value={template.id}>
                  {template.title}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Template Modality"
              fullWidth
              value={selectedTemplate?.modality || study.modality}
              InputProps={{ readOnly: true }}
              sx={fieldSx}
            />
          </div>

          {/* Speech-to-text section */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-secondary-900">Speech-to-text</p>
                <p className="text-xs text-secondary-600">
                  Dictate findings using your browser if speech recognition is available.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  disabled={!speechState.supported}
                  className={cn(
                    speechState.listening ? 'btn-primary' : 'btn-secondary',
                    'inline-flex items-center gap-2'
                  )}
                >
                  {speechState.listening ? <MicOff size={16} /> : <Mic size={16} />}
                  {speechState.listening ? 'Stop Dictation' : 'Start Dictation'}
                </button>
                <button
                  type="button"
                  onClick={handleClearTranscript}
                  disabled={!speechState.transcript}
                  className="btn-secondary inline-flex items-center gap-2"
                >
                  <Trash2 size={16} />
                  Clear Transcript
                </button>
              </div>
            </div>
            {speechState.error && <p className="mt-3 text-xs text-red-600">{speechState.error}</p>}
            {speechState.transcript && (
              <div className="mt-3 space-y-3">
                <div className="rounded-xl bg-white px-3 py-3 text-xs text-secondary-700">
                  {speechState.transcript}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => appendTranscript('content')}
                    className="btn-secondary inline-flex items-center gap-2"
                  >
                    <FileText size={16} />
                    Insert into Content
                  </button>
                  <button
                    type="button"
                    onClick={() => appendTranscript('findings')}
                    className="btn-secondary inline-flex items-center gap-2"
                  >
                    <WandSparkles size={16} />
                    Insert into Findings JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => appendTranscript('impression')}
                    className="btn-secondary inline-flex items-center gap-2"
                  >
                    <CheckCircle2 size={16} />
                    Insert into Impression
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <TextField
              autoFocus
              margin="dense"
              label="Report Content"
              fullWidth
              multiline
              rows={8}
              value={reportContent}
              onChange={(e) => setReportContent(e.target.value)}
              helperText="The selected template pre-fills a structured report that you can edit before submission."
              sx={fieldSx}
            />
          </div>
          <TextField
            margin="dense"
            label="Findings (JSON)"
            fullWidth
            multiline
            rows={5}
            value={reportFindings}
            onChange={(e) => setReportFindings(e.target.value)}
            helperText="Optional structured findings payload"
            sx={fieldSx}
          />
          <TextField
            margin="dense"
            label="Impression"
            fullWidth
            multiline
            rows={3}
            value={reportImpression}
            onChange={(e) => setReportImpression(e.target.value)}
            sx={fieldSx}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReportDialog(false)}>Cancel</Button>
          <Button onClick={handleSubmitReport} variant="contained" disabled={!reportContent || submitting}>
            {submitting ? 'Submitting...' : 'Submit Report'}
          </Button>
        </DialogActions>
      </Dialog>
    </motion.div>
  );


};

export default StudyDetails;
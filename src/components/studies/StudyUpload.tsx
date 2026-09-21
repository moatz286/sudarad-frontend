import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Alert,
  Checkbox,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from '@mui/material';
import { ArrowLeft, Banknote, FolderOpen, UploadCloud, CheckCircle, AlertCircle, ClipboardList, Plus, RefreshCw } from 'lucide-react';
import JSZip from 'jszip';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import api from '../../api/axios';
import { useAuth } from '../../hooks/useAuth';
import { useUpload } from '../../hooks/useUpload';
import { useNavigate, useSearchParams } from 'react-router-dom';
import dicomParser from 'dicom-parser';
import { cn } from '../../lib/utils';
import { formatDate } from '../../lib/formatters';
import VerificationGuard from '../common/VerificationGuard';
import { getCenterPricing } from '../../api/centers';
import { getStudyRequestById, getStudyRequests } from '../../api/study-requests';
import type { StudyRequest } from '../../types';
import { MODALITY_SUBTYPES } from '../../lib/modalitySubtypes';
import Button from '../common/Button';
import type { PatientIdType } from '../../types';

interface StudyFormData {
  studyInstanceUID: string;
  patientId: string;
  patientName: string;
  patientAge?: number;
  patientGender?: string;
  patientDob?: string;
  patientIdType: PatientIdType;
  guardianRelationship?: string;
  modality: string;
  modalitySubtype?: string;
  description?: string;
  isTumorCase: boolean;
  centerId: string;
}

interface UploadFile {
  file: File;
  name: string;
  size: number;
  status: 'pending' | 'uploading' | 'success' | 'error';
  progress: number;
  error?: string;
  metadata?: DicomMetadata;
}

interface DicomMetadata {
  patientName?: string;
  patientId?: string;
  patientAge?: string;
  patientSex?: string;
  patientDob?: string;
  studyInstanceUID?: string;
  seriesInstanceUID?: string;
  modality?: string;
  studyDescription?: string;
  seriesDescription?: string;
  studyDate?: string;
  studyTime?: string;
}

interface PricingInfo {
  id: string;
  modality: string;
  modalitySubtype: string;
  price: number;
  isApproved: boolean;
}

const fieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '0.9rem',
    backgroundColor: 'var(--color-slate-100, #111827)',
    color: 'var(--color-slate-700, #e2e8f0)',
    '& fieldset': { borderColor: 'var(--color-slate-200, #1e2d45)' },
    '&:hover fieldset': { borderColor: 'var(--color-slate-300, #243247)' },
  },
  '& .MuiInputLabel-root': { color: 'var(--color-slate-400, #94a3b8)' },
  '& .MuiFormHelperText-root': { marginLeft: 0 },
};

// DICOM tag constants
const DICOM_TAGS = {
  PatientName: 'x00100010',
  PatientID: 'x00100020',
  PatientBirthDate: 'x00100030',
  PatientSex: 'x00100040',
  PatientAge: 'x00101010',
  StudyInstanceUID: 'x0020000d',
  SeriesInstanceUID: 'x0020000e',
  Modality: 'x00080060',
  StudyDescription: 'x00081030',
  SeriesDescription: 'x0008103e',
  StudyDate: 'x00080020',
  StudyTime: 'x00080030',
};

/**
 * Study upload flow for a medical center: DICOM file/ZIP selection (parsed
 * client-side with `dicom-parser`/`jszip` to pre-fill patient metadata and
 * validate before upload), pricing lookup for the chosen modality, and
 * handing the raw files off to the background {@link useUpload} tray, which
 * owns the actual chunked upload (`initChunkedUpload` → `uploadChunk` per
 * chunk → `completeChunkedUpload`) and persists its progress so navigating
 * away — or reloading mid-upload — doesn't lose it. Can also fulfill an
 * existing study request (`getStudyRequestById`) rather than starting a
 * request-free upload.
 */
const StudyUpload: React.FC = () => {
  const { t } = useTranslation(['studies', 'common']);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestId = searchParams.get('requestId');
  const { enqueueStudyUpload } = useUpload();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [error, setError] = useState<string>('');
  const [showFileList, setShowFileList] = useState(false);
  const [extractingMetadata, setExtractingMetadata] = useState(false);
  const pendingSubtypeRef = useRef<string | null>(null);
  const [pricingInfo, setPricingInfo] = useState<PricingInfo[]>([]);
  const [loadingPricing, setLoadingPricing] = useState(false);
  const [selectedModalityPrice, setSelectedModalityPrice] = useState<number | null>(null);
  const [isModalityApproved, setIsModalityApproved] = useState(false);
  const [centerId, setCenterId] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[] | null>(null);
  const [linkedRequest, setLinkedRequest] = useState<StudyRequest | null>(null);
  const [pendingRequests, setPendingRequests] = useState<StudyRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  // Mirrors the backend's @ValidateIf on guardianRelationship exactly: it's
  // only required when patientIdType is GUARDIAN_ID.
  const schema = useMemo(() => yup.object({
    studyInstanceUID: yup.string().required('Study Instance UID is required'),
    patientId: yup.string().required('Patient ID is required'),
    patientName: yup.string().required('Patient Name is required'),
    patientAge: yup.number().optional().nullable().transform((v) => (isNaN(v) ? null : v)),
    patientDob: yup
      .string()
      .optional()
      .test('not-future', 'Date of birth cannot be in the future', (value) => {
        if (!value) return true;
        return new Date(value) <= new Date();
      }),
    patientGender: yup.string().optional(),
    patientIdType: yup.string().oneOf(['NATIONAL_ID', 'PASSPORT', 'GUARDIAN_ID']).default('NATIONAL_ID'),
    guardianRelationship: yup.string().when('patientIdType', {
      is: 'GUARDIAN_ID',
      then: (s) => s.required(t('studies:upload.guardianRelationshipRequired')),
      otherwise: (s) => s.optional(),
    }),
    modality: yup.string().required('Modality is required'),
    modalitySubtype: yup.string().optional(),
    isTumorCase: yup.boolean().default(false),
  }), [t]);

  const { control, handleSubmit, register, setValue, watch, formState: { errors } } = useForm<StudyFormData>({
    resolver: yupResolver(schema) as unknown as Resolver<StudyFormData>,
    defaultValues: {
      centerId: user?.medicalCenter?.id,
      isTumorCase: false,
      modality: '',
      modalitySubtype: '',
      studyInstanceUID: '',
      patientId: '',
      patientName: '',
      patientAge: undefined,
      patientDob: '',
      patientGender: '',
      patientIdType: 'NATIONAL_ID',
      guardianRelationship: '',
      description: '',
    },
  });

  const watchedModality = watch('modality');
  const watchedSubtype = watch('modalitySubtype');
  const watchedPatientIdType = watch('patientIdType');

  // First, get the center ID
  useEffect(() => {
    const getCenterId = async () => {
      try {
        const response = await api.get('/centers/my-center');
        const center = response.data?.data || response.data;
        if (center?.id) {
          setCenterId(center.id);
        }
      } catch (err) {
        console.error('Failed to fetch center ID:', err);
      }
    };

    getCenterId();
  }, []);

  const fetchPricingInfo = useCallback(async () => {
    if (!centerId) {
      return;
    }

    setLoadingPricing(true);
    try {
      const data = await getCenterPricing(centerId);
      const mappedPricing = (data || []).map((item) => ({
        id: item.id,
        modality: item.modality,
        modalitySubtype: item.modalitySubtype ?? '',
        price: item.price,
        isApproved: item.isApproved === true,
      }));

      setPricingInfo(mappedPricing);
    } catch (err) {
      console.error('Failed to fetch pricing info:', err);
      setError(t('studies:upload.errorLoadPricing'));
    } finally {
      setLoadingPricing(false);
    }
  }, [centerId, t]);

  const selectRequest = useCallback((req: StudyRequest) => {
    setLinkedRequest(req);
    setValue('patientName', req.patientName);
    if (req.patientId) setValue('patientId', req.patientId);
    if (req.patientAge) setValue('patientAge', req.patientAge);
    if (req.patientGender) setValue('patientGender', req.patientGender);
    if (req.patientIdType) setValue('patientIdType', req.patientIdType);
    if (req.guardianRelationship) setValue('guardianRelationship', req.guardianRelationship);
    setValue('modality', req.modality);
  }, [setValue]);

  const fetchPendingRequests = () => {
    setLoadingRequests(true);
    // Generous limit — this feeds a "link an upload to a pending request"
    // picker, not a browsable list, so it should realistically show all of
    // a center's currently-pending requests rather than just the first page.
    getStudyRequests('PENDING', 1, 200)
      .then(({ data }) => setPendingRequests(data))
      .catch(() => {})
      .finally(() => setLoadingRequests(false));
  };

  // Fetch pricing info when centerId is available
  useEffect(() => {
    if (centerId) {
      fetchPricingInfo();
    }
  }, [centerId, fetchPricingInfo]);

  // Pre-fill from linked study request (URL param) OR fetch pending requests to pick from
  useEffect(() => {
    if (requestId) {
      getStudyRequestById(requestId).then(req => {
        selectRequest(req);
      }).catch(() => {});
    } else {
      fetchPendingRequests();
    }
  }, [requestId, selectRequest]);

  // Reset subtype when modality changes; apply auto-detected subtype if one is pending
  useEffect(() => {
    const pending = pendingSubtypeRef.current;
    pendingSubtypeRef.current = null;
    setValue('modalitySubtype', pending ?? '');
    setSelectedModalityPrice(null);
    setIsModalityApproved(false);
  }, [watchedModality, setValue]);

  // Check price when modality + subtype change
  useEffect(() => {
    if (!watchedModality || !watchedSubtype || pricingInfo.length === 0) {
      if (!watchedSubtype) { setSelectedModalityPrice(null); setIsModalityApproved(false); }
      return;
    }
    const pricing = pricingInfo.find(
      p => p.modality === watchedModality && p.modalitySubtype === watchedSubtype
    );
    if (pricing) {
      setSelectedModalityPrice(pricing.price);
      const approved = pricing.isApproved === true;
      setIsModalityApproved(approved);
      if (!approved) {
        setError(t('studies:upload.pricingPendingApproval', { subtype: watchedSubtype }));
      } else {
        setError('');
      }
    } else {
      setSelectedModalityPrice(null);
      setIsModalityApproved(false);
      setError(t('studies:upload.pricingNotConfigured', { subtype: watchedSubtype }));
    }
  }, [watchedModality, watchedSubtype, pricingInfo, t]);

  // Watch form values to detect if fields have content
  const watchedValues = watch();

  // Helper to check if field has value
  const hasValue = (fieldName: keyof StudyFormData) => {
    const value = watchedValues[fieldName];
    return value !== undefined && value !== null && value !== '';
  };

  // Parse DICOM file and extract metadata
  const extractDicomMetadata = async (file: File): Promise<DicomMetadata | null> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const arrayBuffer = e.target?.result as ArrayBuffer;
          const byteArray = new Uint8Array(arrayBuffer);
          const dataSet = dicomParser.parseDicom(byteArray);

          const metadata: DicomMetadata = {};

          // Extract patient information
          const patientName = dataSet.string(DICOM_TAGS.PatientName);
          if (patientName) {
            metadata.patientName = patientName.replace(/\^/g, ' ').trim();
          }

          const patientId = dataSet.string(DICOM_TAGS.PatientID);
          if (patientId) {
            metadata.patientId = patientId.trim();
          }

          const patientSex = dataSet.string(DICOM_TAGS.PatientSex);
          if (patientSex) {
            metadata.patientSex = patientSex;
          }

          // Calculate age from birth date if available, and keep the birth
          // date itself (DICOM DA format YYYYMMDD → ISO YYYY-MM-DD) — this
          // is what lets the study be registered with the national patient
          // registry, which keys duplicate-detection off an exact DOB and
          // so never accepts a derived/approximate one.
          const birthDate = dataSet.string(DICOM_TAGS.PatientBirthDate);
          const studyDate = dataSet.string(DICOM_TAGS.StudyDate);
          if (birthDate && birthDate.length === 8) {
            const year = birthDate.substring(0, 4);
            const month = birthDate.substring(4, 6);
            const day = birthDate.substring(6, 8);
            metadata.patientDob = `${year}-${month}-${day}`;
          }
          if (birthDate && studyDate && birthDate.length >= 4 && studyDate.length >= 4) {
            const birthYear = parseInt(birthDate.substring(0, 4));
            const studyYear = parseInt(studyDate.substring(0, 4));
            const age = studyYear - birthYear;
            if (age > 0 && age < 120) {
              metadata.patientAge = age.toString();
            }
          }

          // Try to get patient age directly if available
          const patientAge = dataSet.string(DICOM_TAGS.PatientAge);
          if (patientAge) {
            const ageMatch = patientAge.match(/\d+/);
            if (ageMatch) {
              metadata.patientAge = ageMatch[0];
            }
          }

          // Extract study information
          const studyUID = dataSet.string(DICOM_TAGS.StudyInstanceUID);
          if (studyUID) {
            metadata.studyInstanceUID = studyUID;
          }

          const seriesUID = dataSet.string(DICOM_TAGS.SeriesInstanceUID);
          if (seriesUID) {
            metadata.seriesInstanceUID = seriesUID;
          }

          const modality = dataSet.string(DICOM_TAGS.Modality);
          if (modality) {
            metadata.modality = modality;
          }

          const studyDesc = dataSet.string(DICOM_TAGS.StudyDescription);
          if (studyDesc) {
            metadata.studyDescription = studyDesc;
          }

          const seriesDesc = dataSet.string(DICOM_TAGS.SeriesDescription);
          if (seriesDesc) {
            metadata.seriesDescription = seriesDesc;
          }

          resolve(metadata);
        } catch (err) {
          console.error('Failed to parse DICOM file:', err);
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsArrayBuffer(file);
    });
  };

  // Extract metadata by reading files one at a time until all form fields are found.
  // All DICOM files in the same study share the same patient/study headers, so
  // typically the first file fills everything. We stop as soon as all fields are
  // populated rather than reading every file in the folder.
  const REQUIRED_FIELDS: (keyof DicomMetadata)[] = [
    'patientName', 'patientId', 'patientAge', 'modality', 'studyInstanceUID', 'studyDescription',
  ];

  const extractAllMetadata = async (selectedFiles: UploadFile[]) => {
    setExtractingMetadata(true);
    const mergedMetadata: DicomMetadata = {};

    for (const uploadFile of selectedFiles) {
      // Stop once every required field has been found
      const allFound = REQUIRED_FIELDS.every(k => !!mergedMetadata[k]);
      if (allFound) break;

      const metadata = await extractDicomMetadata(uploadFile.file);
      if (metadata) {
        (Object.keys(metadata) as (keyof DicomMetadata)[]).forEach((key) => {
          const value: string | undefined = metadata[key];
          if (value && !mergedMetadata[key]) {
            mergedMetadata[key] = value;
          }
        });
      }
    }

    // Normalize DICOM modality codes → form dropdown values
    const normalizeDicomModality = (raw: string): string => {
      const m = raw.toUpperCase().trim();
      if (m === 'MR' || m === 'MRI') return 'MRI';
      if (m === 'CT') return 'CT';
      if (['CR', 'DX', 'RG', 'PX', 'IO', 'OP'].includes(m)) return 'XRAY';
      if (['RF', 'XA', 'FLUORO', 'FLUOROSCOPY'].includes(m)) return 'FLUOROSCOPY';
      if (['US', 'ULTRASOUND'].includes(m)) return 'US';
      if (['PT', 'NM'].includes(m)) return 'PET';
      return m;
    };

    // Try to match study description against known subtypes
    const guessSubtype = (modality: string, desc: string): string | null => {
      const subtypes = MODALITY_SUBTYPES[modality] ?? [];
      if (!subtypes.length || !desc) return null;
      // Normalize: replace hyphens/underscores with spaces, collapse whitespace
      const normalized = desc.replace(/[-_]/g, ' ').replace(/\s+/g, ' ').toLowerCase();
      return subtypes.find(s => {
        // Check if every word in the subtype name appears in the description
        const words = s.toLowerCase().split(' ').filter(w => w.length > 1);
        return words.every(w => normalized.includes(w));
      }) ?? null;
    };

    // Auto-fill form fields
    if (mergedMetadata.patientName) setValue('patientName', mergedMetadata.patientName);
    if (mergedMetadata.patientId)   setValue('patientId',   mergedMetadata.patientId);
    if (mergedMetadata.patientAge)  setValue('patientAge',  parseInt(mergedMetadata.patientAge));
    if (mergedMetadata.patientDob)  setValue('patientDob',  mergedMetadata.patientDob);
    if (mergedMetadata.patientSex) {
      const sex = mergedMetadata.patientSex.trim().toUpperCase();
      if (sex === 'M' || sex === 'F' || sex === 'O') {
        setValue('patientGender', sex.toLowerCase());
      }
    }
    if (mergedMetadata.studyInstanceUID) setValue('studyInstanceUID', mergedMetadata.studyInstanceUID);
    if (mergedMetadata.studyDescription) setValue('description', mergedMetadata.studyDescription);

    if (mergedMetadata.modality) {
      const normalizedModality = normalizeDicomModality(mergedMetadata.modality);

      // Try to auto-select subtype from study/series description.
      // Store it in the ref BEFORE setting modality so the modality-reset effect picks it up.
      const descHint = mergedMetadata.studyDescription || mergedMetadata.seriesDescription || '';
      const guessed = guessSubtype(normalizedModality, descHint);
      if (guessed) pendingSubtypeRef.current = guessed;

      setValue('modality', normalizedModality);
    }

    setExtractingMetadata(false);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) return;
    const selected = Array.from(event.target.files);
    event.target.value = '';

    const zipFiles = selected.filter(f => f.name.toLowerCase().endsWith('.zip'));

    if (zipFiles.length > 1) {
      setError(t('studies:upload.errorOneZipOnly'));
      return;
    }

    if (zipFiles.length === 1) {
      if (selected.length > 1) {
        setError(t('studies:upload.errorZipAlone'));
        return;
      }

      setError('');
      try {
        const zip = await JSZip.loadAsync(zipFiles[0]);
        const extracted: File[] = [];
        const promises: Promise<void>[] = [];
        let hasNestedZip = false;

        // Non-DICOM extensions to skip when scanning a ZIP archive
        const SKIP_EXTS = new Set([
          '.txt', '.pdf', '.xml', '.html', '.json', '.csv',
          '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg',
          '.zip', '.tar', '.gz', '.rar', '.7z', '.md', '.ds_store',
        ]);

        zip.forEach((relativePath, entry) => {
          if (entry.dir) return;
          const name = relativePath.split('/').pop() || relativePath;
          const lower = name.toLowerCase();

          // Reject nested zip files
          if (lower.endsWith('.zip')) {
            hasNestedZip = true;
            return;
          }

          // Skip macOS metadata folders and hidden/dot files
          if (relativePath.startsWith('__MACOSX') || name.startsWith('.') || name.startsWith('__MACOSX')) return;

          // Accept files with known DICOM extensions, or with no extension at all,
          // or where the extension is not a known non-DICOM format.
          // This handles UID-style filenames like "1.2.840.10008.5.1.4.1.1.2"
          // which contain dots but have no real file extension.
          const lastDot = lower.lastIndexOf('.');
          const ext = lastDot === -1 ? '' : lower.slice(lastDot);
          const isDicom =
            ext === '.dcm' || ext === '.dic' || ext === '.dicom' || ext === '.ima' ||
            ext === '' ||
            !SKIP_EXTS.has(ext);

          if (isDicom) {
            promises.push(
              entry.async('arraybuffer').then(buf => {
                extracted.push(new File([buf], name, { type: 'application/dicom' }));
              }),
            );
          }
        });

        if (hasNestedZip) {
          setError(t('studies:upload.errorNestedZip'));
          return;
        }

        await Promise.all(promises);

        if (extracted.length === 0) {
          setError(t('studies:upload.errorNoDicomInZip'));
          return;
        }

        setPendingFiles(extracted);
      } catch {
        setError(t('studies:upload.errorReadZip'));
      }
    } else {
      setPendingFiles(selected);
    }
  };

  const handleConfirmFolder = async () => {
    if (!pendingFiles) return;
    const selectedFiles = pendingFiles;

    // Close modal and show file list immediately — don't block on metadata
    setPendingFiles(null);

    const uploadFiles: UploadFile[] = selectedFiles.map((file) => ({
      file,
      name: file.name,
      size: file.size,
      status: 'pending' as const,
      progress: 0,
    }));

    setFiles(uploadFiles);
    setShowFileList(true);

    // Extract metadata in the background after UI has updated
    await extractAllMetadata(uploadFiles);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const onSubmit = async (data: StudyFormData) => {
    setError('');

    if (!linkedRequest) {
      setError(t('studies:upload.errorSelectRequest'));
      return;
    }
    const finalCenterId = centerId || data.centerId || user?.medicalCenter?.id;
    if (!finalCenterId) {
      setError(t('studies:upload.errorMissingCenter'));
      return;
    }
    if (files.length === 0) {
      setError(t('studies:upload.errorSelectFiles'));
      return;
    }

    const metadata = {
      studyInstanceUID: data.studyInstanceUID,
      patientId: data.patientId,
      patientName: data.patientName,
      patientAge: data.patientAge != null ? Number(data.patientAge) : undefined,
      patientGender: data.patientGender || undefined,
      patientDob: data.patientDob || undefined,
      patientIdType: data.patientIdType,
      guardianRelationship: data.patientIdType === 'GUARDIAN_ID' ? data.guardianRelationship : undefined,
      modality: data.modality,
      modalitySubtype: data.modalitySubtype || undefined,
      description: data.description || '',
      isTumorCase: !!data.isTumorCase,
      centerId: finalCenterId,
      studyRequestId: linkedRequest.id,
    };

    // Snapshot the file list so it stays valid after navigation
    const capturedFiles = [...files];
    const displayName = `${data.patientName} — ${data.modality} (${capturedFiles.length} files)`;

    // Hand off to the global UploadContext — it owns the chunked upload and
    // persists its progress (IndexedDB) so the tray in the Layout keeps
    // showing/resuming it from any page, or after a reload. The component
    // can navigate away immediately.
    enqueueStudyUpload(displayName, {
      files: capturedFiles.map((f) => f.file),
      fileNames: capturedFiles.map((f) => f.file.name),
      studyInstanceUID: metadata.studyInstanceUID,
      metadata,
    });

    // Navigate immediately — upload continues in the background tray
    navigate('/center/studies', { state: { refresh: true } });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="text-green-500" size={16} />;
      case 'error':
        return <AlertCircle className="text-red-500" size={16} />;
      case 'uploading':
        return <UploadCloud className="text-blue-500 animate-pulse" size={16} />;
      default:
        return null;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return t('studies:upload.statusPending');
      case 'uploading': return t('studies:upload.statusUploading');
      case 'success': return t('studies:upload.statusComplete');
      case 'error': return t('studies:upload.statusFailed');
      default: return status;
    }
  };

  return (
    <VerificationGuard action="upload">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Button
              type="button"
              variant="link"
              onClick={() => navigate('/center/studies', { state: { refresh: true } })}
              className="mb-3 gap-2 text-sm font-medium text-secondary-500 hover:text-secondary-700"
            >
              <ArrowLeft size={16} />
              {t('studies:upload.backToStudies')}
            </Button>
            <h1 className="text-3xl font-bold text-secondary-900">{t('studies:upload.title')}</h1>
            <p className="mt-1 text-secondary-500">
              {t('studies:upload.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-blue-700">
            <UploadCloud size={18} />
            <span className="text-sm font-medium">{t('studies:upload.batchUpload')}</span>
          </div>
        </div>

        {error && (
          <Alert severity="error" sx={{ borderRadius: '1rem' }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {extractingMetadata && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              <p className="text-blue-700">{t('studies:upload.extractingMetadata')}</p>
            </div>
          </div>
        )}

        {loadingPricing && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-amber-600"></div>
              <p className="text-amber-700">{t('studies:upload.loadingPricing')}</p>
            </div>
          </div>
        )}

        {/* Request picker — shown when no request is selected yet */}
        {!linkedRequest && (
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ClipboardList size={20} className="text-blue-600" />
                <h2 className="text-lg font-semibold text-secondary-900">{t('studies:upload.selectStudyRequest')}</h2>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="link"
                  onClick={fetchPendingRequests}
                  disabled={loadingRequests}
                  className="gap-1.5 text-sm text-secondary-500 hover:text-secondary-700"
                >
                  <RefreshCw size={14} className={loadingRequests ? 'animate-spin' : ''} />
                  {t('studies:upload.refresh')}
                </Button>
                <Button
                  type="button"
                  variant="link"
                  onClick={() => navigate('/center/study-requests/new')}
                  className="gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700"
                >
                  <Plus size={14} />
                  {t('studies:upload.newRequest')}
                </Button>
              </div>
            </div>

            {loadingRequests ? (
              <div className="flex items-center justify-center py-12 gap-3 text-secondary-500">
                <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                {t('studies:upload.loadingPendingRequests')}
              </div>
            ) : pendingRequests.length === 0 ? (
              <div className="text-center py-12">
                <ClipboardList size={40} className="mx-auto mb-3 text-secondary-300" />
                <p className="font-medium text-secondary-700">{t('studies:upload.noPendingRequests')}</p>
                <p className="text-sm text-secondary-500 mt-1 mb-4">{t('studies:upload.createRequestFirst')}</p>
                <Button variant="primary"
                  type="button"
                  onClick={() => navigate('/center/study-requests/new')}
                  className="inline-flex items-center gap-2"
                >
                  <Plus size={16} />
                  {t('studies:upload.createStudyRequest')}
                </Button>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pe-1">
                {pendingRequests.map(req => (
                  <Button
                    key={req.id}
                    type="button"
                    variant="ghost"
                    onClick={() => selectRequest(req)}
                    className="w-full justify-start text-start p-4 border border-secondary-200 hover:border-blue-400 hover:bg-blue-50/50 group"
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-secondary-900 group-hover:text-blue-700">{req.patientName}</p>
                        <p className="text-sm text-secondary-500 mt-0.5">
                          {req.modality}{req.modalitySubtype ? ` · ${req.modalitySubtype}` : ''}
                          {req.patientAge ? ` · ${req.patientAge}y` : ''}
                          {req.patientGender ? ` · ${req.patientGender}` : ''}
                        </p>
                        {req.clinicalQuestion && (
                          <p className="text-xs text-secondary-400 mt-1 line-clamp-1">{req.clinicalQuestion}</p>
                        )}
                      </div>
                      <span className="text-xs text-secondary-400 shrink-0">
                        {formatDate(req.createdAt)}
                      </span>
                    </div>
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Selected request banner — shown after selection */}
        {linkedRequest && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-blue-700 font-semibold text-sm">
                <span className="inline-block w-2 h-2 rounded-full bg-blue-500" />
                {t('studies:upload.studyRequestFor', { patientName: linkedRequest.patientName })}
              </p>
              {!requestId && (
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setLinkedRequest(null)}
                  className="text-xs text-blue-600 hover:text-blue-800 underline underline-offset-2"
                >
                  {t('studies:upload.change')}
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-secondary-700">
              <div>
                <p className="text-xs text-secondary-400 mb-0.5">{t('studies:upload.clinicalData')}</p>
                <p className="whitespace-pre-line">{linkedRequest.clinicalData}</p>
              </div>
              <div>
                <p className="text-xs text-secondary-400 mb-0.5">{t('studies:upload.clinicalQuestion')}</p>
                <p className="whitespace-pre-line">{linkedRequest.clinicalQuestion}</p>
              </div>
            </div>
            {linkedRequest.notes && (
              <p className="text-xs text-secondary-500 italic">{t('studies:upload.notesPrefix', { notes: linkedRequest.notes })}</p>
            )}
            {linkedRequest.requestImageUrl && (
              <a href={linkedRequest.requestImageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 underline underline-offset-2">
                {t('studies:upload.viewAttachedDocument')}
              </a>
            )}
          </div>
        )}

        {linkedRequest && <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="space-y-6 xl:col-span-2">
              {/* File Selection Area */}
              <div className="card p-6">
                <label className="block cursor-pointer">
                  <div className="rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 p-8 text-center transition-all hover:border-blue-300 hover:bg-blue-50">
                    <UploadCloud size={48} className="mx-auto mb-4 text-blue-600" />
                    <p className="text-lg font-semibold text-secondary-900">
                      {files.length > 0 ? t('studies:upload.filesSelected', { count: files.length }) : t('studies:upload.selectFilesOrZip')}
                    </p>
                    <p className="mt-2 text-sm text-secondary-500">
                      {t('studies:upload.chooseFilesHint')}
                    </p>
                    <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-blue-700 shadow-sm">
                      <FolderOpen size={16} />
                      {t('studies:upload.browseFiles')}
                    </div>
                  </div>
                  <input
                    type="file"
                    hidden
                    multiple
                    accept=".dcm,.dic,.dicom,.zip,application/dicom,application/zip"
                    onChange={handleFileChange}
                  />
                </label>

                {/* File List */}
                {showFileList && files.length > 0 && (
                  <div className="mt-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-secondary-900">{t('studies:upload.filesToUpload', { count: files.length })}</h3>
                      <Button
                        type="button"
                        variant="link"
                        onClick={() => setShowFileList(false)}
                        className="text-sm text-secondary-500 hover:text-secondary-700"
                      >
                        {t('studies:upload.hide')}
                      </Button>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {files.map((file, index) => (
                        <div key={index} className="p-3 bg-secondary-50 rounded-xl">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              {getStatusIcon(file.status)}
                              <span className="text-sm font-medium text-secondary-900 truncate">
                                {file.name}
                              </span>
                            </div>
                            <span className="text-xs text-secondary-500 ms-2">
                              {formatFileSize(file.size)}
                            </span>
                          </div>
                          {file.metadata && (
                            <div className="mt-1 text-xs text-secondary-500">
                              {file.metadata.modality && <span>{t('studies:upload.metadataModality', { modality: file.metadata.modality })}  </span>}
                              {file.metadata.patientName && <span>{t('studies:upload.metadataPatient', { name: file.metadata.patientName })}</span>}
                            </div>
                          )}
                          {file.status === 'uploading' && (
                            <div className="mt-2">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-secondary-500">{getStatusText(file.status)}</span>
                                <span className="text-secondary-500">{t('studies:upload.progressPercent', { progress: file.progress })}</span>
                              </div>
                              <div className="h-1.5 bg-secondary-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-500 rounded-full transition-all duration-300"
                                  style={{ width: `${file.progress}%` }}
                                />
                              </div>
                            </div>
                          )}
                          {file.status === 'error' && file.error && (
                            <p className="text-xs text-red-600 mt-1">{file.error}</p>
                          )}
                          {file.status === 'success' && (
                            <div className="mt-1">
                              <p className="text-xs text-green-600">{t('studies:upload.uploadComplete')}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Study Information Form */}
              <div className="card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-secondary-900">{t('studies:upload.studyInformation')}</h2>
                  {files.length > 0 && !extractingMetadata && (
                    <Button
                      type="button"
                      variant="link"
                      onClick={() => extractAllMetadata(files)}
                      className="text-sm text-blue-600 hover:text-blue-700"
                    >
                      {t('studies:upload.reExtractMetadata')}
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Study Instance UID - with shrink prop */}
                  <TextField
                    fullWidth
                    label={t('studies:upload.studyInstanceUid')}
                    {...register('studyInstanceUID')}
                    error={!!errors.studyInstanceUID}
                    helperText={errors.studyInstanceUID?.message || t('studies:upload.autoFilledFromDicom')}
                    slotProps={{ inputLabel: { shrink: hasValue('studyInstanceUID') } }}
                    sx={fieldSx}
                  />

                  {/* Patient ID - with shrink prop */}
                  <TextField
                    fullWidth
                    label={t('studies:upload.patientId')}
                    {...register('patientId')}
                    error={!!errors.patientId}
                    helperText={errors.patientId?.message || t('studies:upload.autoFilledFromDicom')}
                    slotProps={{ inputLabel: { shrink: hasValue('patientId') } }}
                    sx={fieldSx}
                  />

                  {/* Patient Name - with shrink prop */}
                  <TextField
                    fullWidth
                    label={t('studies:upload.patientName')}
                    {...register('patientName')}
                    error={!!errors.patientName}
                    helperText={errors.patientName?.message || t('studies:upload.autoFilledFromDicom')}
                    slotProps={{ inputLabel: { shrink: hasValue('patientName') } }}
                    sx={fieldSx}
                  />

                  {/* Patient Age - with shrink prop */}
                  <TextField
                    fullWidth
                    label={t('studies:upload.patientAge')}
                    type="number"
                    {...register('patientAge')}
                    error={!!errors.patientAge}
                    helperText={errors.patientAge?.message}
                    slotProps={{ inputLabel: { shrink: hasValue('patientAge') } }}
                    sx={fieldSx}
                  />

                  {/* Patient Date of Birth — optional, auto-filled from DICOM
                      when present. Only a real DOB (never derived from age)
                      lets this study be registered with the national
                      patient registry. */}
                  <TextField
                    fullWidth
                    label={t('studies:upload.patientDob')}
                    type="date"
                    {...register('patientDob')}
                    error={!!errors.patientDob}
                    helperText={errors.patientDob?.message || t('studies:upload.patientDobHelper')}
                    slotProps={{
                      inputLabel: { shrink: true },
                      htmlInput: { max: new Date().toISOString().slice(0, 10) },
                    }}
                    sx={fieldSx}
                  />

                  {/* Patient Gender - optional, auto-filled from DICOM when present */}
                  <FormControl fullWidth sx={fieldSx}>
                    <InputLabel id="patient-gender-label" shrink={hasValue('patientGender')}>
                      {t('studies:upload.patientGender')}
                    </InputLabel>
                    <Controller
                      name="patientGender"
                      control={control}
                      render={({ field }) => (
                        <Select {...field} value={field.value ?? ''} label={t('studies:upload.patientGender')} labelId="patient-gender-label">
                          <MenuItem value=""><em>{t('studies:upload.selectGender')}</em></MenuItem>
                          <MenuItem value="male">{t('studies:upload.genderMale')}</MenuItem>
                          <MenuItem value="female">{t('studies:upload.genderFemale')}</MenuItem>
                          <MenuItem value="other">{t('studies:upload.genderOther')}</MenuItem>
                        </Select>
                      )}
                    />
                  </FormControl>

                  {/* Patient ID type */}
                  <FormControl fullWidth sx={fieldSx}>
                    <InputLabel id="patient-id-type-label" shrink={hasValue('patientIdType')}>
                      {t('studies:upload.patientIdType')}
                    </InputLabel>
                    <Controller
                      name="patientIdType"
                      control={control}
                      render={({ field }) => (
                        <Select {...field} label={t('studies:upload.patientIdType')} labelId="patient-id-type-label">
                          <MenuItem value="NATIONAL_ID">{t('studies:upload.idTypeNationalId')}</MenuItem>
                          <MenuItem value="PASSPORT">{t('studies:upload.idTypePassport')}</MenuItem>
                          <MenuItem value="GUARDIAN_ID">{t('studies:upload.idTypeGuardianId')}</MenuItem>
                        </Select>
                      )}
                    />
                  </FormControl>

                  {/* Guardian relationship — only required when ID type is Guardian ID */}
                  {watchedPatientIdType === 'GUARDIAN_ID' && (
                    <TextField
                      fullWidth
                      label={t('studies:upload.guardianRelationship')}
                      placeholder={t('studies:upload.guardianRelationshipPlaceholder')}
                      {...register('guardianRelationship')}
                      error={!!errors.guardianRelationship}
                      helperText={errors.guardianRelationship?.message}
                      slotProps={{ inputLabel: { shrink: hasValue('guardianRelationship') } }}
                      sx={fieldSx}
                    />
                  )}

                  {/* Modality category */}
                  <FormControl fullWidth sx={fieldSx}>
                    <InputLabel id="modality-label" shrink={hasValue('modality')}>{t('studies:upload.modality')}</InputLabel>
                    <Controller
                      name="modality"
                      control={control}
                      render={({ field }) => (
                        <Select {...field} label={t('studies:upload.modality')} labelId="modality-label">
                          <MenuItem value="CT">CT</MenuItem>
                          <MenuItem value="MRI">MRI</MenuItem>
                          <MenuItem value="XRAY">{t('studies:list.modalityXray')}</MenuItem>
                          <MenuItem value="FLUOROSCOPY">{t('studies:list.modalityFluoroscopy')}</MenuItem>
                        </Select>
                      )}
                    />
                  </FormControl>

                  {/* Modality subtype — shown once modality is selected */}
                  {watchedModality && (
                    <FormControl fullWidth sx={fieldSx}>
                      <InputLabel id="subtype-label" shrink={hasValue('modalitySubtype')}>{t('studies:upload.studyType')}</InputLabel>
                      <Controller
                        name="modalitySubtype"
                        control={control}
                        render={({ field }) => (
                          <Select {...field} label={t('studies:upload.studyType')} labelId="subtype-label">
                            <MenuItem value=""><em>{t('studies:upload.selectStudyType')}</em></MenuItem>
                            {(MODALITY_SUBTYPES[watchedModality] ?? []).map(s => (
                              <MenuItem key={s} value={s}>{s}</MenuItem>
                            ))}
                          </Select>
                        )}
                      />
                    </FormControl>
                  )}

                  {/* Price Display — shown once subtype is picked */}
                  {watchedModality && watchedSubtype && (
                    <div className="p-3 bg-secondary-50 rounded-xl">
                      <div className="flex items-center gap-2">
                        <Banknote size={16} className="text-green-600" />
                        <span className="text-sm text-secondary-600">{t('studies:upload.priceFor', { subtype: watchedSubtype })}</span>
                        {selectedModalityPrice !== null ? (
                          <span className="font-semibold text-secondary-900">SDG {selectedModalityPrice}</span>
                        ) : (
                          <span className="text-amber-600">{t('studies:upload.notConfigured')}</span>
                        )}
                        {isModalityApproved ? (
                          <span className="ms-2 text-xs text-green-600">✓ {t('studies:upload.approved')}</span>
                        ) : selectedModalityPrice !== null ? (
                          <span className="ms-2 text-xs text-amber-600">⚠ {t('studies:upload.pendingApproval')}</span>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {/* Description - with shrink prop */}
                  <TextField
                    fullWidth
                    label={t('studies:upload.description')}
                    {...register('description')}
                    helperText={t('studies:upload.autoFilledFromDescription')}
                    slotProps={{ inputLabel: { shrink: hasValue('description') } }}
                    sx={fieldSx}
                  />

                  <div className="md:col-span-2">
                    <FormControlLabel
                      control={<Checkbox {...register('isTumorCase')} />}
                      label={t('studies:upload.tumorCaseCheckbox')}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <div className="card p-6">
                <h2 className="text-lg font-semibold text-secondary-900 mb-4">{t('studies:upload.uploadSummary')}</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">{t('studies:upload.totalFiles')}</span>
                    <span className="font-semibold text-secondary-900">{files.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">{t('studies:upload.totalSize')}</span>
                    <span className="font-semibold text-secondary-900">
                      {formatFileSize(files.reduce((sum, f) => sum + f.size, 0))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">{t('studies:upload.modalityPrice')}</span>
                    <span className="font-semibold text-secondary-900">
                      {selectedModalityPrice ? `SDG ${selectedModalityPrice}` : t('studies:upload.notAvailable')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">{t('studies:upload.autoFilledFields')}</span>
                    <span className="text-green-600 text-sm"> {t('studies:upload.patientInfo')}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-500">{t('studies:upload.status')}</span>
                    <span className={cn(
                      "badge",
                      files.length > 0 ? "badge-warning" : "badge-secondary"
                    )}>
                      {files.length > 0 ? t('studies:upload.ready') : t('studies:upload.noFiles')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="card p-6">
                <h2 className="text-lg font-semibold text-secondary-900 mb-4">{t('studies:upload.priceValidation')}</h2>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-600">{t('studies:upload.selectedModality')}</span>
                    <span className="font-medium text-secondary-900">{watchedModality || t('studies:upload.notSelected')}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-600">{t('studies:upload.price')}</span>
                    <span className="font-medium text-secondary-900">
                      {selectedModalityPrice ? `SDG ${selectedModalityPrice}` : t('studies:upload.notConfigured')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary-600">{t('studies:upload.approvalStatus')}</span>
                    <span className={cn(
                      "font-medium",
                      isModalityApproved ? "text-green-600" : "text-amber-600"
                    )}>
                      {isModalityApproved ? t('studies:upload.approved') : t('studies:upload.pendingApproval')}
                    </span>
                  </div>
                  {!isModalityApproved && selectedModalityPrice && (
                    <div className="mt-2 p-2 bg-amber-50 rounded-lg text-xs text-amber-600">
                      ⚠️ {t('studies:upload.pendingApprovalWarning')}
                    </div>
                  )}
                </div>
              </div>

              <div className="card p-6">
                <h2 className="text-lg font-semibold text-secondary-900 mb-4">{t('studies:upload.autoFillInformation')}</h2>
                <div className="space-y-2 text-sm text-secondary-600">
                  <p>✓ {t('studies:upload.autoFillPatientName')}</p>
                  <p>✓ {t('studies:upload.autoFillPatientId')}</p>
                  <p>✓ {t('studies:upload.autoFillPatientAge')}</p>
                  <p>✓ {t('studies:upload.autoFillModality')}</p>
                  <p>✓ {t('studies:upload.autoFillStudyUid')}</p>
                  <p>✓ {t('studies:upload.autoFillStudyDescription')}</p>
                </div>
                <div className="mt-4 p-3 bg-blue-50 rounded-xl">
                  <p className="text-xs text-blue-700">
                    {t('studies:upload.autoFillHint')}
                  </p>
                </div>
              </div>

              <div className="card p-6">
                <h2 className="text-lg font-semibold text-secondary-900 mb-4">{t('studies:upload.uploadTips')}</h2>
                <ul className="space-y-2 text-sm text-secondary-600">
                  <li>• {t('studies:upload.tipSelectFolder')}</li>
                  <li>• {t('studies:upload.tipAutoFilled')}</li>
                  <li>• {t('studies:upload.tipTumorPriority')}</li>
                  <li>• {t('studies:upload.tipVerify')}</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="secondary"
              type="button"
              onClick={() => navigate('/center/studies', { state: { refresh: true } })}
            >
              {t('studies:upload.cancel')}
            </Button>
            <Button variant="primary"
              type="submit"
              disabled={!linkedRequest || files.length === 0 || extractingMetadata || !isModalityApproved || !selectedModalityPrice || loadingPricing}
              className="inline-flex items-center gap-2 disabled:opacity-50"
              title={!isModalityApproved && watchedModality ? t('studies:upload.pricingNotApprovedTitle') : ""}
            >
              <UploadCloud size={18} />
              {t('studies:upload.startUpload')}
            </Button>
          </div>
        </form>}
      </motion.div>

      {/* Folder confirmation modal */}
      {pendingFiles && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-slate-100 rounded-2xl shadow-xl p-6 w-full max-w-md mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                <FolderOpen size={20} className="text-blue-600" />
              </div>
              <h2 className="text-lg font-semibold text-secondary-900">{t('studies:upload.confirmFolderUpload')}</h2>
            </div>

            <div className="space-y-3 mb-6">
              <div className="flex items-center justify-between rounded-xl bg-secondary-50 px-4 py-3">
                <span className="text-sm text-secondary-600">{t('studies:upload.filesFound')}</span>
                <span className="font-semibold text-secondary-900">{pendingFiles.length}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-secondary-50 px-4 py-3">
                <span className="text-sm text-secondary-600">{t('studies:upload.totalSizeLabel')}</span>
                <span className="font-semibold text-secondary-900">
                  {formatFileSize(pendingFiles.reduce((sum, f) => sum + f.size, 0))}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-secondary-50 px-4 py-3">
                <span className="text-sm text-secondary-600">{t('studies:upload.folder')}</span>
                <span className="font-semibold text-secondary-900 truncate max-w-45 text-end">
                  {pendingFiles[0]?.webkitRelativePath?.split('/')[0] || t('studies:upload.selectedFolder')}
                </span>
              </div>
            </div>

            <p className="text-sm text-secondary-500 mb-6">
              {t('studies:upload.confirmFolderHint')}
            </p>

            <div className="flex gap-3">
              <Button variant="secondary"
                type="button"
                onClick={() => setPendingFiles(null)}
                className="flex-1"
              >
                {t('studies:upload.cancel')}
              </Button>
              <Button variant="primary"
                type="button"
                onClick={handleConfirmFolder}
                className="flex-1 inline-flex items-center justify-center gap-2"
              >
                <FolderOpen size={16} />
                {t('studies:upload.confirm')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </VerificationGuard>
  );
};

export default StudyUpload;
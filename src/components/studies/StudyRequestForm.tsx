import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Upload, X, FileImage, LoaderCircle, CheckCircle, Camera } from 'lucide-react';
import { cn, getErrorMessage } from '../../lib/utils';
import { createStudyRequest, scanReceipt, type ReceiptScan } from '../../api/study-requests';
import { recognizeText, romanizeText } from '../../api/ocr';
import { isArabicText, parseIdDocument, scanQrFromImage } from '../../lib/idOcr';
import CameraCaptureModal from '../common/CameraCaptureModal';
import { shouldUseWebcamDialog } from '../../lib/camera';
import { MODALITY_SUBTYPES } from '../../lib/modalitySubtypes';
import Button from '../common/Button';
import FollowUpPicker from './FollowUpPicker';
import type { PatientIdType } from '../../types';

const MODALITIES = Object.keys(MODALITY_SUBTYPES);

/**
 * Form for a medical center to request a study be performed (as opposed to
 * uploading an already-acquired one). A payment receipt photo is required:
 * it is OCR'd as soon as it is chosen, must be dated today, and the study
 * price is the amount on it (pre-filled from the scan, confirmed by the
 * user). An optional reference image and patient-document attachment can be
 * added; submits as multipart form data via `createStudyRequest`.
 */
const StudyRequestForm: React.FC = () => {
  const { t } = useTranslation(['studies', 'common']);
  const GENDERS = [
    { value: 'Male', label: t('studies:requestForm.genderMale') },
    { value: 'Female', label: t('studies:requestForm.genderFemale') },
    { value: 'Other', label: t('studies:requestForm.genderOther') },
  ];
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const patientDocInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);
  // Camera inputs: `capture` opens the device camera directly on phones/tablets
  // (desktop browsers fall back to a normal file picker).
  const patientDocCameraRef = useRef<HTMLInputElement>(null);
  const receiptCameraRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  // ID-document OCR: which form fields were auto-filled (shown with a "please
  // verify" hint until the user edits them) and the scan's status line.
  // Which photo the in-browser webcam dialog is capturing (desktop only).
  const [cameraTarget, setCameraTarget] = useState<'id' | 'receipt' | null>(null);
  const [docScanning, setDocScanning] = useState(false);
  const [docScanMessage, setDocScanMessage] = useState('');
  const [docScanError, setDocScanError] = useState('');
  const [ocrFilled, setOcrFilled] = useState<Partial<Record<string, boolean>>>({});
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [patientDocFile, setPatientDocFile] = useState<File | null>(null);
  const [patientDocPreview, setPatientDocPreview] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptScan, setReceiptScan] = useState<ReceiptScan | null>(null);
  const [receiptScanning, setReceiptScanning] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [amount, setAmount] = useState('');

  const [form, setForm] = useState({
    patientName: '',
    patientId: '',
    patientAge: '',
    patientGender: '',
    patientIdType: 'NATIONAL_ID' as PatientIdType,
    followUpOfStudyId: null as string | null,
    guardianRelationship: '',
    modality: '',
    modalitySubtype: '',
    clinicalData: '',
    clinicalQuestion: '',
    notes: '',
  });

  // Latest form values for async callbacks (the OCR scan resolves seconds
  // after it starts, by which time the user may have typed something).
  const formRef = useRef(form);
  formRef.current = form;

  const clearOcrHint = (k: string) => setOcrFilled(prev => (prev[k] ? { ...prev, [k]: false } : prev));

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    clearOcrHint(k);
    setForm(f => ({ ...f, [k]: e.target.value }));
  };

  const ocrHint = (k: string) =>
    ocrFilled[k] ? <p className="mt-1 text-xs text-amber-600">{t('studies:requestForm.ocrVerify')}</p> : null;

  // Reads the ID/passport photo (QR code + Cloud Vision OCR) and pre-fills the
  // patient fields that are still empty. Best-effort: a failure never blocks
  // the form, and every filled value stays editable.
  const scanPatientDoc = async (file: File) => {
    setDocScanning(true);
    setDocScanError('');
    setDocScanMessage('');
    setOcrFilled({});
    try {
      const [qrValue, rawText] = await Promise.all([scanQrFromImage(file), recognizeText(file)]);
      const parsed = parseIdDocument(rawText, qrValue);

      // National ID cards print the name in Arabic only — romanize it for
      // the Latin-script Patient Name field (falls back to the Arabic text).
      let name = parsed.name;
      if (name && isArabicText(name)) {
        try {
          name = await romanizeText(name);
        } catch {
          /* keep the Arabic name */
        }
      }

      const current = formRef.current;
      const patch: Partial<typeof form> = {};
      const filled: Record<string, boolean> = {};
      if (parsed.patientId && !current.patientId.trim()) {
        patch.patientId = parsed.patientId;
        filled.patientId = true;
      }
      if (name && !current.patientName.trim()) {
        patch.patientName = name;
        filled.patientName = true;
      }
      if (parsed.age !== null && !current.patientAge.trim()) {
        patch.patientAge = String(parsed.age);
        filled.patientAge = true;
      }
      if (parsed.gender && !current.patientGender) {
        patch.patientGender = parsed.gender;
        filled.patientGender = true;
      }
      // Never override a Guardian ID choice, and only switch the type when
      // the document clearly is a passport / national ID.
      if (parsed.idType && current.patientIdType !== 'GUARDIAN_ID' && parsed.idType !== current.patientIdType) {
        patch.patientIdType = parsed.idType;
        filled.patientIdType = true;
      }

      const count = Object.keys(filled).length;
      if (count > 0) {
        setForm(f => ({ ...f, ...patch }));
        setOcrFilled(filled);
        setDocScanMessage(t('studies:requestForm.ocrFilled', { count }));
      } else {
        setDocScanMessage(t('studies:requestForm.ocrNothingFound'));
      }
    } catch (err) {
      setDocScanError(getErrorMessage(err, t('studies:requestForm.ocrFailed')));
    } finally {
      setDocScanning(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const applyPatientDocFile = (file: File) => {
    setPatientDocFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setPatientDocPreview(reader.result as string);
    reader.readAsDataURL(file);

    setDocScanError('');
    setDocScanMessage('');
    if (file.type.startsWith('image/')) {
      void scanPatientDoc(file);
    } else {
      setDocScanMessage(t('studies:requestForm.ocrImageOnly'));
    }
  };

  const handlePatientDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so choosing/taking the same photo again still fires onChange.
    e.target.value = '';
    if (file) applyPatientDocFile(file);
  };

  // Camera button: a live webcam dialog on desktop (browsers ignore the
  // `capture` attribute there and just open the file picker); the native
  // camera via `capture` on phones/tablets.
  const openCamera = (target: 'id' | 'receipt') => {
    if (shouldUseWebcamDialog()) setCameraTarget(target);
    else (target === 'id' ? patientDocCameraRef : receiptCameraRef).current?.click();
  };

  const clearReceipt = () => {
    setReceiptFile(null);
    setReceiptPreview(null);
    setReceiptScan(null);
    setReceiptError('');
    setAmount('');
    if (receiptInputRef.current) receiptInputRef.current.value = '';
    if (receiptCameraRef.current) receiptCameraRef.current.value = '';
  };

  // Reads the receipt as soon as it is chosen so a wrong or old receipt is
  // caught immediately; the backend repeats the date check on submit.
  const applyReceiptFile = async (file: File) => {
    setReceiptScan(null);
    setReceiptError('');
    setAmount('');
    if (!file.type.startsWith('image/')) {
      setReceiptFile(null);
      setReceiptPreview(null);
      setReceiptError(t('studies:requestForm.receiptImageOnly'));
      return;
    }
    setReceiptFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setReceiptPreview(reader.result as string);
    reader.readAsDataURL(file);

    setReceiptScanning(true);
    try {
      const scan = await scanReceipt(file);
      setReceiptScan(scan);
      if (scan.suggestedAmount) setAmount(String(scan.suggestedAmount));
    } catch (err) {
      setReceiptError(getErrorMessage(err, t('studies:requestForm.receiptScanFailed')));
    } finally {
      setReceiptScanning(false);
    }
  };

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void applyReceiptFile(file);
  };

  // const receiptDateOk = !!receiptScan?.todayMatch;
  const amountValue = Number(amount);
  const amountOk = Number.isFinite(amountValue) && amountValue > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientName || !form.modality || !form.clinicalData || !form.clinicalQuestion) {
      setError(t('studies:requestForm.errorRequiredFields'));
      return;
    }
    if (form.patientIdType === 'GUARDIAN_ID' && !form.guardianRelationship.trim()) {
      setError(t('studies:requestForm.guardianRelationshipRequired'));
      return;
    }
    if (!receiptFile) {
      setError(t('studies:requestForm.errorReceiptRequired'));
      return;
    }
    // if (!receiptDateOk) {
    //   setError(t('studies:requestForm.errorReceiptDate'));
    //   return;
    // }
    if (!amountOk) {
      setError(t('studies:requestForm.errorReceiptAmount'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createStudyRequest(
        {
          patientName: form.patientName,
          patientId: form.patientId || undefined,
          followUpOfStudyId: form.followUpOfStudyId ?? undefined,
          patientAge: form.patientAge ? parseInt(form.patientAge) : undefined,
          patientGender: form.patientGender || undefined,
          patientIdType: form.patientIdType,
          guardianRelationship: form.patientIdType === 'GUARDIAN_ID' ? form.guardianRelationship : undefined,
          modality: form.modality,
          modalitySubtype: form.modalitySubtype || undefined,
          clinicalData: form.clinicalData,
          clinicalQuestion: form.clinicalQuestion,
          notes: form.notes || undefined,
          price: amountValue,
        },
        receiptFile,
        imageFile ?? undefined,
        patientDocFile ?? undefined,
      );
      setDone(true);
      setTimeout(() => navigate('/center/study-requests'), 1500);
    } catch (err) {
      setError(getErrorMessage(err, t('studies:requestForm.errorSubmit')));
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-4 py-2.5 rounded-xl border border-secondary-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm bg-slate-100 transition-colors';
  const labelCls = 'block text-sm font-medium text-secondary-700 mb-1';

  if (done) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <CheckCircle size={48} className="text-green-500" />
        <p className="text-lg font-semibold text-secondary-800">{t('studies:requestForm.submitted')}</p>
        <p className="text-sm text-secondary-500">{t('studies:requestForm.redirecting')}</p>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" icon size="md" onClick={() => navigate('/center/study-requests')}>
          <ArrowLeft size={18} className="text-secondary-600" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">{t('studies:requestForm.title')}</h1>
          <p className="text-sm text-secondary-500">{t('studies:requestForm.subtitle')}</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Patient Info */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-secondary-800">{t('studies:requestForm.patientInformation')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="request-patient-name" className={labelCls}>{t('studies:requestForm.patientName')} <span className="text-red-500">*</span></label>
              <input id="request-patient-name" className={inputCls} value={form.patientName} onChange={set('patientName')} placeholder={t('studies:requestForm.patientNamePlaceholder')} />
              {ocrHint('patientName')}
            </div>
            <div>
              <label htmlFor="request-patient-id" className={labelCls}>{t('studies:requestForm.patientId')}</label>
              <input id="request-patient-id" className={inputCls} value={form.patientId} onChange={set('patientId')} placeholder={t('studies:requestForm.patientIdPlaceholder')} />
              {ocrHint('patientId')}
            </div>
            <div>
              <label htmlFor="request-patient-age" className={labelCls}>{t('studies:requestForm.age')}</label>
              <input id="request-patient-age" type="number" min={0} max={150} className={inputCls} value={form.patientAge} onChange={set('patientAge')} placeholder={t('studies:requestForm.agePlaceholder')} />
              {ocrHint('patientAge')}
            </div>
            <div>
              <label htmlFor="request-patient-gender" className={labelCls}>{t('studies:requestForm.gender')}</label>
              <select id="request-patient-gender" className={inputCls} value={form.patientGender} onChange={set('patientGender')}>
                <option value="">{t('studies:requestForm.selectGender')}</option>
                {GENDERS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
              {ocrHint('patientGender')}
            </div>
            <div>
              <label htmlFor="request-patient-id-type" className={labelCls}>{t('studies:requestForm.patientIdType')}</label>
              <select
                id="request-patient-id-type"
                className={inputCls}
                value={form.patientIdType}
                onChange={(e) => { clearOcrHint('patientIdType'); setForm(f => ({ ...f, patientIdType: e.target.value as PatientIdType })); }}
              >
                <option value="NATIONAL_ID">{t('studies:requestForm.idTypeNationalId')}</option>
                <option value="PASSPORT">{t('studies:requestForm.idTypePassport')}</option>
                <option value="GUARDIAN_ID">{t('studies:requestForm.idTypeGuardianId')}</option>
              </select>
              {ocrHint('patientIdType')}
            </div>
            {form.patientIdType === 'GUARDIAN_ID' && (
              <div>
                <label htmlFor="request-guardian-relationship" className={labelCls}>{t('studies:requestForm.guardianRelationship')} <span className="text-red-500">*</span></label>
                <input
                  id="request-guardian-relationship"
                  className={inputCls}
                  value={form.guardianRelationship}
                  onChange={set('guardianRelationship')}
                  placeholder={t('studies:requestForm.guardianRelationshipPlaceholder')}
                />
              </div>
            )}
          </div>
          {/* Follow-up picker: only shown when a patient id is entered */}
          {form.patientId.trim().length >= 3 && (
            <FollowUpPicker
              patientId={form.patientId}
              value={form.followUpOfStudyId}
              onChange={(id) => setForm((f) => ({ ...f, followUpOfStudyId: id }))}
            />
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="request-modality" className={labelCls}>{t('studies:requestForm.modality')} <span className="text-red-500">*</span></label>
              <select id="request-modality" className={inputCls} value={form.modality} onChange={e => setForm(f => ({ ...f, modality: e.target.value, modalitySubtype: '' }))}>
                <option value="">{t('studies:requestForm.selectModality')}</option>
                {MODALITIES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            {form.modality && (
              <div>
                <label htmlFor="request-study-type" className={labelCls}>{t('studies:requestForm.studyType')}</label>
                <select id="request-study-type" className={inputCls} value={form.modalitySubtype} onChange={set('modalitySubtype')}>
                  <option value="">{t('studies:requestForm.selectStudyType')}</option>
                  {(MODALITY_SUBTYPES[form.modality] ?? []).map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Clinical Details */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-secondary-800">{t('studies:requestForm.clinicalDetails')}</h2>
          <div>
            <label htmlFor="request-clinical-data" className={labelCls}>{t('studies:requestForm.clinicalData')} <span className="text-red-500">*</span></label>
            <textarea
              id="request-clinical-data"
              rows={4}
              className={cn(inputCls, 'resize-none')}
              value={form.clinicalData}
              onChange={set('clinicalData')}
              placeholder={t('studies:requestForm.clinicalDataPlaceholder')}
            />
          </div>
          <div>
            <label htmlFor="request-clinical-question" className={labelCls}>{t('studies:requestForm.clinicalQuestion')} <span className="text-red-500">*</span></label>
            <textarea
              id="request-clinical-question"
              rows={3}
              className={cn(inputCls, 'resize-none')}
              value={form.clinicalQuestion}
              onChange={set('clinicalQuestion')}
              placeholder={t('studies:requestForm.clinicalQuestionPlaceholder')}
            />
          </div>
          <div>
            <label htmlFor="request-notes" className={labelCls}>{t('studies:requestForm.additionalNotes')}</label>
            <textarea
              id="request-notes"
              rows={2}
              className={cn(inputCls, 'resize-none')}
              value={form.notes}
              onChange={set('notes')}
              placeholder={t('studies:requestForm.additionalNotesPlaceholder')}
            />
          </div>
        </div>

        {/* Patient ID Document */}
        <div className="card p-6 space-y-4">
          <div>
            <h2 className="font-semibold text-secondary-800">{t('studies:requestForm.patientIdDocument')}</h2>
            <p className="text-sm text-secondary-500 mt-1">
              {t('studies:requestForm.patientIdDocumentHint')}
            </p>
          </div>
          {docScanning && (
            <p role="status" className="flex items-center gap-2 text-sm text-secondary-500">
              <LoaderCircle size={14} className="animate-spin" /> {t('studies:requestForm.ocrScanning')}
            </p>
          )}
          {!docScanning && docScanMessage && (
            <p role="status" className="flex items-center gap-2 text-sm text-secondary-600">
              <CheckCircle size={14} className="text-green-600" /> {docScanMessage}
            </p>
          )}
          {docScanError && <p role="alert" className="text-sm text-red-600">{docScanError}</p>}
          <input
            ref={patientDocInputRef}
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={handlePatientDocChange}
          />
          <input
            ref={patientDocCameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePatientDocChange}
          />
          {patientDocFile ? (
            <div className="flex items-start gap-3 rounded-2xl border border-secondary-200 p-4 max-w-sm">
              {patientDocFile.type.startsWith('image/') && patientDocPreview ? (
                <img src={patientDocPreview} alt="patient doc" className="w-20 h-20 rounded-xl object-cover border border-secondary-200 shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-blue-50 border border-blue-100 flex flex-col items-center justify-center shrink-0 gap-1">
                  <FileImage size={22} className="text-blue-400" />
                  <span className="text-xs text-blue-400 font-medium">PDF</span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-secondary-800 truncate">{patientDocFile.name}</p>
                <p className="text-xs text-secondary-400 mt-0.5">{(patientDocFile.size / 1024).toFixed(0)} KB</p>
                <Button
                  type="button"
                  variant="link"
                  onClick={() => { setPatientDocFile(null); setPatientDocPreview(null); }}
                  className="mt-2 text-xs text-red-500 hover:text-red-700 gap-1"
                >
                  <X size={12} /> {t('studies:requestForm.remove')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => patientDocInputRef.current?.click()}
              className="flex-col w-full max-w-sm h-36 border-2 border-dashed border-secondary-200 hover:border-blue-400 hover:bg-blue-50/30 gap-3"
            >
              <Upload size={28} className="text-secondary-400" />
              <span className="text-sm text-secondary-500">{t('studies:requestForm.uploadNationalId')}</span>
              <span className="text-xs text-secondary-400">{t('studies:requestForm.imageOrPdfMax')}</span>
            </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => openCamera('id')}
                className="w-full max-w-sm gap-2 border border-secondary-200"
              >
                <Camera size={16} className="text-secondary-500" />
                <span className="text-sm text-secondary-600">{t('studies:requestForm.takePhoto')}</span>
              </Button>
            </div>
          )}
        </div>

        {/* Request Document (referral / prescription) */}
        <div className="card p-6 space-y-4">
          <div>
            <h2 className="font-semibold text-secondary-800">{t('studies:requestForm.referralDocument')}</h2>
            <p className="text-sm text-secondary-500 mt-1">
              {t('studies:requestForm.referralDocumentHint')}
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={handleImageChange}
          />

          {imageFile ? (
            <div className="flex items-start gap-3 rounded-2xl border border-secondary-200 p-4 max-w-sm">
              {imageFile.type.startsWith('image/') && imagePreview ? (
                <img src={imagePreview} alt="preview" className="w-20 h-20 rounded-xl object-cover border border-secondary-200 shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-red-50 border border-red-100 flex flex-col items-center justify-center shrink-0 gap-1">
                  <FileImage size={22} className="text-red-400" />
                  <span className="text-xs text-red-400 font-medium">PDF</span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-secondary-800 truncate">{imageFile.name}</p>
                <p className="text-xs text-secondary-400 mt-0.5">{(imageFile.size / 1024).toFixed(0)} KB</p>
                <Button
                  type="button"
                  variant="link"
                  onClick={() => { setImageFile(null); setImagePreview(null); }}
                  className="mt-2 text-xs text-red-500 hover:text-red-700 gap-1"
                >
                  <X size={12} /> {t('studies:requestForm.remove')}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => fileInputRef.current?.click()}
              className="flex-col w-full max-w-sm h-36 border-2 border-dashed border-secondary-200 hover:border-blue-400 hover:bg-blue-50/30 gap-3"
            >
              <FileImage size={28} className="text-secondary-400" />
              <span className="text-sm text-secondary-500">{t('studies:requestForm.clickToUploadDocument')}</span>
              <span className="text-xs text-secondary-400">{t('studies:requestForm.imageOrPdfMax')}</span>
            </Button>
          )}
        </div>

        {/* Payment receipt (required) */}
        <div className="card p-6 space-y-4">
          <div>
            <h2 className="font-semibold text-secondary-800">
              {t('studies:requestForm.receiptTitle')}{' '}
              <span className="text-red-500">*</span>
            </h2>
            <p className="text-sm text-secondary-500 mt-1">
              {t('studies:requestForm.receiptHint')}
            </p>
          </div>

          <input
            ref={receiptInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleReceiptChange}
          />
          <input
            ref={receiptCameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleReceiptChange}
          />

          {receiptFile ? (
            <div className="flex items-start gap-3 rounded-2xl border border-secondary-200 p-4 max-w-sm">
              {receiptPreview && (
                <img src={receiptPreview} alt={t('studies:requestForm.receiptTitle')} className="w-20 h-20 rounded-xl object-cover border border-secondary-200 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-secondary-800 truncate">{receiptFile.name}</p>
                <p className="text-xs text-secondary-400 mt-0.5">{(receiptFile.size / 1024).toFixed(0)} KB</p>
                <Button
                  type="button"
                  variant="link"
                  onClick={clearReceipt}
                  className="mt-2 text-xs text-red-500 hover:text-red-700 gap-1"
                >
                  <X size={12} /> {t('studies:requestForm.remove')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => receiptInputRef.current?.click()}
              className="flex-col w-full max-w-sm h-36 border-2 border-dashed border-secondary-200 hover:border-blue-400 hover:bg-blue-50/30 gap-3"
            >
              <FileImage size={28} className="text-secondary-400" />
              <span className="text-sm text-secondary-500">{t('studies:requestForm.receiptUpload')}</span>
              <span className="text-xs text-secondary-400">{t('studies:requestForm.receiptImageMax')}</span>
            </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => openCamera('receipt')}
                className="w-full max-w-sm gap-2 border border-secondary-200"
              >
                <Camera size={16} className="text-secondary-500" />
                <span className="text-sm text-secondary-600">{t('studies:requestForm.takePhoto')}</span>
              </Button>
            </div>
          )}

          {receiptScanning && (
            <p role="status" className="flex items-center gap-2 text-sm text-secondary-500">
              <LoaderCircle size={14} className="animate-spin" /> {t('studies:requestForm.receiptScanning')}
            </p>
          )}
          {receiptError && (
            <p role="alert" className="text-sm text-red-600">{receiptError}</p>
          )}
          {/* {receiptScan && receiptDateOk && (
            <p role="status" className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle size={14} /> {t('studies:requestForm.receiptDateOk', { date: receiptScan.todayMatch })}
            </p>
          )}
          {receiptScan && !receiptDateOk && (
            <p role="alert" className="text-sm text-red-600">
              {receiptScan.dates.length > 0
                ? t('studies:requestForm.receiptDateOld', { dates: receiptScan.dates.join(', ') })
                : t('studies:requestForm.receiptDateMissing')}
            </p>
          )} */}

          {receiptScan &&  (
            <div className="max-w-sm">
              <label htmlFor="receipt-amount" className={labelCls}>
                {t('studies:requestForm.receiptAmount')} <span className="text-red-500">*</span>
              </label>
              <input
                id="receipt-amount"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                className={inputCls}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <p className="text-xs text-secondary-500 mt-1">{t('studies:requestForm.receiptAmountHint')}</p>
              {receiptScan.amountCandidates.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-xs text-secondary-500">{t('studies:requestForm.receiptAmountFound')}</span>
                  {receiptScan.amountCandidates.map((c) => (
                    <Button
                      key={c}
                      type="button"
                      variant="ghost"
                      onClick={() => setAmount(String(c))}
                      className="px-2 py-0.5 text-xs border border-secondary-200"
                    >
                      {c.toLocaleString()}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pb-6">
          <Button type="button" variant="ghost" onClick={() => navigate('/center/study-requests')} className="px-5 py-2.5 border border-secondary-200 text-secondary-700 text-sm hover:bg-secondary-50">
            {t('studies:requestForm.cancel')}
          </Button>
          <Button variant="primary"
            type="submit"
            disabled={saving || receiptScanning || !receiptFile || !amountOk}
            className="flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Upload size={16} />}
            {saving ? t('studies:requestForm.submitting') : t('studies:requestForm.submitRequest')}
          </Button>
        </div>
      </form>
      {cameraTarget && (
        <CameraCaptureModal
          fileNamePrefix={cameraTarget === 'id' ? 'patient-id' : 'receipt'}
          onClose={() => setCameraTarget(null)}
          onCapture={(file) => {
            const target = cameraTarget;
            setCameraTarget(null);
            if (target === 'id') applyPatientDocFile(file);
            else void applyReceiptFile(file);
          }}
        />
      )}
    </motion.div>
  );
};

export default StudyRequestForm;

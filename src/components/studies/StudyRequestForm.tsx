import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Upload, X, FileImage, LoaderCircle, CheckCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { createStudyRequest } from '../../api/study-requests';
import { MODALITY_SUBTYPES } from '../../lib/modalitySubtypes';

const MODALITIES = Object.keys(MODALITY_SUBTYPES);
const GENDERS = ['Male', 'Female', 'Other'];

const StudyRequestForm: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [form, setForm] = useState({
    patientName: '',
    patientId: '',
    patientAge: '',
    patientGender: '',
    modality: '',
    modalitySubtype: '',
    clinicalData: '',
    clinicalQuestion: '',
    notes: '',
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientName || !form.modality || !form.clinicalData || !form.clinicalQuestion) {
      setError('Patient name, modality, clinical data, and clinical question are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createStudyRequest(
        {
          patientName: form.patientName,
          patientId: form.patientId || undefined,
          patientAge: form.patientAge ? parseInt(form.patientAge) : undefined,
          patientGender: form.patientGender || undefined,
          modality: form.modality,
          modalitySubtype: form.modalitySubtype || undefined,
          clinicalData: form.clinicalData,
          clinicalQuestion: form.clinicalQuestion,
          notes: form.notes || undefined,
        },
        imageFile ?? undefined,
      );
      setDone(true);
      setTimeout(() => navigate('/center/study-requests'), 1500);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to submit study request.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-4 py-2.5 rounded-xl border border-secondary-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm bg-white transition-colors';
  const labelCls = 'block text-sm font-medium text-secondary-700 mb-1';

  if (done) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <CheckCircle size={48} className="text-green-500" />
        <p className="text-lg font-semibold text-secondary-800">Study request submitted!</p>
        <p className="text-sm text-secondary-500">Redirecting to requests list…</p>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/center/study-requests')} className="p-2 hover:bg-secondary-100 rounded-xl transition-colors">
          <ArrowLeft size={18} className="text-secondary-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">New Study Request</h1>
          <p className="text-sm text-secondary-500">Submit clinical details before uploading DICOM files</p>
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
          <h2 className="font-semibold text-secondary-800">Patient Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Patient Name <span className="text-red-500">*</span></label>
              <input className={inputCls} value={form.patientName} onChange={set('patientName')} placeholder="Full name" />
            </div>
            <div>
              <label className={labelCls}>Patient ID</label>
              <input className={inputCls} value={form.patientId} onChange={set('patientId')} placeholder="MRN / National ID" />
            </div>
            <div>
              <label className={labelCls}>Age</label>
              <input type="number" min={0} max={150} className={inputCls} value={form.patientAge} onChange={set('patientAge')} placeholder="Years" />
            </div>
            <div>
              <label className={labelCls}>Gender</label>
              <select className={inputCls} value={form.patientGender} onChange={set('patientGender')}>
                <option value="">Select gender</option>
                {GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Modality <span className="text-red-500">*</span></label>
              <select className={inputCls} value={form.modality} onChange={e => setForm(f => ({ ...f, modality: e.target.value, modalitySubtype: '' }))}>
                <option value="">Select modality</option>
                {MODALITIES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            {form.modality && (
              <div>
                <label className={labelCls}>Study Type</label>
                <select className={inputCls} value={form.modalitySubtype} onChange={set('modalitySubtype')}>
                  <option value="">Select study type</option>
                  {(MODALITY_SUBTYPES[form.modality] ?? []).map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Clinical Details */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-secondary-800">Clinical Details</h2>
          <div>
            <label className={labelCls}>Clinical Data <span className="text-red-500">*</span></label>
            <textarea
              rows={4}
              className={cn(inputCls, 'resize-none')}
              value={form.clinicalData}
              onChange={set('clinicalData')}
              placeholder="Patient history, symptoms, relevant findings, medications, allergies…"
            />
          </div>
          <div>
            <label className={labelCls}>Clinical Question <span className="text-red-500">*</span></label>
            <textarea
              rows={3}
              className={cn(inputCls, 'resize-none')}
              value={form.clinicalQuestion}
              onChange={set('clinicalQuestion')}
              placeholder="What should the radiologist focus on or answer?"
            />
          </div>
          <div>
            <label className={labelCls}>Additional Notes</label>
            <textarea
              rows={2}
              className={cn(inputCls, 'resize-none')}
              value={form.notes}
              onChange={set('notes')}
              placeholder="Any other information for the radiologist…"
            />
          </div>
        </div>

        {/* Request Image */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-secondary-800">Request Document</h2>
          <p className="text-sm text-secondary-500">Upload a photo of the referral form, printed request, or handwritten clinical note (optional).</p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={handleImageChange}
          />

          {imagePreview ? (
            <div className="relative w-full max-w-sm">
              <img src={imagePreview} alt="Request document preview" className="rounded-xl border border-secondary-200 w-full object-contain max-h-64" />
              <button
                type="button"
                onClick={() => { setImageFile(null); setImagePreview(null); }}
                className="absolute top-2 right-2 p-1.5 bg-white rounded-full shadow hover:bg-red-50 transition-colors"
              >
                <X size={14} className="text-red-500" />
              </button>
              <p className="mt-2 text-xs text-secondary-500">{imageFile?.name}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center w-full max-w-sm h-36 border-2 border-dashed border-secondary-200 rounded-2xl hover:border-blue-400 hover:bg-blue-50/30 transition-colors gap-3"
            >
              <FileImage size={28} className="text-secondary-400" />
              <span className="text-sm text-secondary-500">Click to upload referral / request image</span>
              <span className="text-xs text-secondary-400">JPG, PNG, PDF — max 10 MB</span>
            </button>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pb-6">
          <button type="button" onClick={() => navigate('/center/study-requests')} className="px-5 py-2.5 rounded-xl border border-secondary-200 text-secondary-700 text-sm font-medium hover:bg-secondary-50 transition-colors">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Upload size={16} />}
            {saving ? 'Submitting…' : 'Submit Request'}
          </button>
        </div>
      </form>
    </motion.div>
  );
};

export default StudyRequestForm;

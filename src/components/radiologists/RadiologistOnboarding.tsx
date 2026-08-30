import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Upload, ChevronRight, CheckCircle2, X, Phone, CreditCard, Star } from 'lucide-react';
import api from '../../api/axios';
import { toast } from 'react-toastify';
import type { UpdateRadiologistProfilePayload } from '../../types';
import Button from '../common/Button';

interface Props {
  onComplete: () => void;
  onSkip: () => void;
}

const SPECIALIZATIONS = ['CT', 'MRI', 'X-Ray', 'Ultrasound', 'Nuclear Medicine', 'Interventional', 'Mammography', 'Fluoroscopy', 'PET-CT', 'Neuroradiology', 'Chest', 'Musculoskeletal', 'Pediatric', 'Cardiac', 'Oncology'];

/**
 * First-login setup wizard for a new radiologist: contact/bio, national ID
 * and bank account (for payouts), specialization interests, and an optional
 * certificate upload. If the certificate upload request fails, falls back to
 * a local `URL.createObjectURL` preview so the step doesn't block progress
 * on a transient upload error. Skippable at any point via `onSkip`.
 */
const RadiologistOnboarding: React.FC<Props> = ({ onComplete, onSkip }) => {
  const { t } = useTranslation(['radiologists', 'common']);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [certPreview, setCertPreview] = useState('');
  const [certUploading, setCertUploading] = useState(false);
  const [form, setForm] = useState({
    phone: '',
    bio: '',
    nationalId: '',
    accountNumber: '',
    specialInterests: [] as string[],
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const toggleInterest = (s: string) =>
    setForm(f => ({ ...f, specialInterests: f.specialInterests.includes(s) ? f.specialInterests.filter(x => x !== s) : [...f.specialInterests, s] }));

  const handleCertUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCertUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload/image', fd);
      const url = res.data?.data?.url ?? res.data?.url;
      if (url) setCertPreview(url);
    } catch {
      setCertPreview(URL.createObjectURL(file));
    } finally {
      setCertUploading(false);
    }
  };

  const handleComplete = async () => {
    setSaving(true);
    try {
      const payload: UpdateRadiologistProfilePayload = {
        phone: form.phone || undefined,
        bio: form.bio || undefined,
        nationalId: form.nationalId || undefined,
        accountNumber: form.accountNumber || undefined,
        specialInterests: form.specialInterests,
        onboardingComplete: true,
      };
      if (certPreview) payload.certificate = certPreview;
      await api.patch('/radiologists/my-profile', payload);
      toast.success(t('radiologists:onboarding.completeSuccess'));
      onComplete();
    } catch {
      toast.error(t('radiologists:onboarding.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-4 py-3 rounded-xl border border-white/20 bg-white/10 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/30 text-sm';
  const labelCls = 'block text-sm font-medium text-white/80 mb-1.5';

  const stepContent = [
    // Step 0: Welcome
    <motion.div key="w" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-6">
      <div className="text-6xl">🩺</div>
      <h2 className="text-3xl font-bold text-white">{t('radiologists:onboarding.welcomeTitle')}</h2>
      <p className="text-white/70 max-w-md mx-auto leading-relaxed">
        {t('radiologists:onboarding.welcomeSubtitle')}
      </p>
      <Button variant="ghost" onClick={() => setStep(1)} className="gap-2 mx-auto px-8 py-3 rounded-2xl bg-white text-indigo-900 font-semibold hover:bg-white/90">
        {t('radiologists:onboarding.letsGo')} <ChevronRight size={18} />
      </Button>
    </motion.div>,

    // Step 1: Basic Info
    <motion.div key="basic" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">{t('radiologists:onboarding.basicInfoTitle')}</h2>
      <div>
        <label htmlFor="onboarding-phone" className={labelCls}><Phone size={14} className="inline mr-1" />{t('radiologists:onboarding.phoneLabel')}</label>
        <input id="onboarding-phone" type="tel" dir="ltr" value={form.phone} onChange={set('phone')} className={inputCls} placeholder="+249 XX XXX XXXX" />
      </div>
      <div>
        <label htmlFor="onboarding-national-id" className={labelCls}><CreditCard size={14} className="inline mr-1" />{t('radiologists:onboarding.nationalIdLabel')}</label>
        <input id="onboarding-national-id" value={form.nationalId} onChange={set('nationalId')} className={inputCls} placeholder={t('radiologists:onboarding.nationalIdPlaceholder') as string} />
      </div>
      <div>
        <label htmlFor="onboarding-account-number" className={labelCls}>{t('radiologists:onboarding.accountNumberLabel')}</label>
        <input id="onboarding-account-number" value={form.accountNumber} onChange={set('accountNumber')} className={inputCls} placeholder={t('radiologists:onboarding.accountNumberPlaceholder') as string} />
      </div>
      <div>
        <label htmlFor="onboarding-bio" className={labelCls}>{t('radiologists:onboarding.bioLabel')}</label>
        <textarea id="onboarding-bio" value={form.bio} onChange={set('bio')} rows={3} className={`${inputCls} resize-none`} placeholder={t('radiologists:onboarding.bioPlaceholder') as string} />
      </div>
      <div className="flex gap-3 pt-2">
        <Button variant="ghost" onClick={() => setStep(0)} className="px-5 py-2.5 border border-white/20 text-white text-sm hover:bg-white/10">{t('common:actions.back')}</Button>
        <Button variant="ghost" onClick={() => setStep(2)} className="flex-1 gap-2 py-2.5 bg-white text-indigo-900 font-semibold">
          {t('common:actions.next')} <ChevronRight size={16} />
        </Button>
      </div>
    </motion.div>,

    // Step 2: Interests & Certificate
    <motion.div key="interests" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">{t('radiologists:onboarding.specialtiesTitle')}</h2>
      <fieldset className="border-0 p-0 m-0">
        <legend className={labelCls}><Star size={14} className="inline mr-1" />{t('radiologists:onboarding.specialInterestsLabel')}</legend>
        <div className="flex flex-wrap gap-2 mt-1">
          {SPECIALIZATIONS.map(s => (
            <Button
              key={s}
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={form.specialInterests.includes(s)}
              onClick={() => toggleInterest(s)}
              className={`rounded-xl ${
                form.specialInterests.includes(s)
                  ? 'bg-white text-indigo-900 shadow-md hover:bg-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {t(`radiologists:onboarding.specializations.${s}`)}
            </Button>
          ))}
        </div>
      </fieldset>
      <div>
        <label className={labelCls}>{t('radiologists:onboarding.certificateLabel')}</label>
        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-white/30 rounded-2xl cursor-pointer hover:border-white/50 hover:bg-white/5 transition-all">
          {certPreview ? (
            <img src={certPreview} alt="cert" className="h-28 w-full object-contain rounded-xl p-1" />
          ) : certUploading ? (
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Upload size={24} className="text-white/50 mb-2" />
              <span className="text-sm text-white/50">{t('radiologists:onboarding.certificateUploadPrompt')}</span>
              <span className="text-xs text-white/30 mt-1">{t('radiologists:onboarding.certificateUploadHint')}</span>
            </>
          )}
          <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleCertUpload} />
        </label>
      </div>
      <div className="flex gap-3 pt-2">
        <Button variant="ghost" onClick={() => setStep(1)} className="px-5 py-2.5 border border-white/20 text-white text-sm hover:bg-white/10">{t('common:actions.back')}</Button>
        <Button
          variant="ghost"
          onClick={handleComplete}
          disabled={saving}
          className="flex-1 gap-2 py-2.5 bg-white text-indigo-900 font-semibold hover:bg-white/90"
        >
          {saving ? <div className="w-4 h-4 border-2 border-indigo-900 border-t-transparent rounded-full animate-spin" /> : <><CheckCircle2 size={16} /> {t('radiologists:onboarding.completeProfile')}</>}
        </Button>
      </div>
    </motion.div>,
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 flex items-center justify-center p-6">
      <Button variant="link" onClick={onSkip} className="absolute top-6 end-6 gap-1.5 text-white/50 hover:text-white text-sm">
        <X size={16} /> {t('common:actions.skipForNow')}
      </Button>

      <div className="w-full max-w-lg">
        {/* Step dots */}
        {step > 0 && (
          <div className="flex items-center justify-center gap-2 mb-8">
            {[1, 2].map(i => (
              <div key={i} className={`h-1.5 rounded-full transition-all ${i <= step ? 'w-8 bg-white' : 'w-3 bg-white/30'}`} />
            ))}
          </div>
        )}

        <AnimatePresence mode="wait">
          {stepContent[step]}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default RadiologistOnboarding;

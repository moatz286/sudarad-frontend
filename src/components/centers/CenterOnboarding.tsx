import React, { useState } from 'react';
import LocationPicker from './LocationPicker';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Phone, Globe, FileText, ChevronRight, CheckCircle2, X, Scan } from 'lucide-react';
import api from '../../api/axios';
import { billingApi } from '../../api/billing';
import type { BillingPeriodDays } from '../../api/billing';
import { PeriodPicker } from './CenterBilling';
import { toast } from 'react-toastify';
import Button from '../common/Button';

interface Props {
  onComplete: () => void;
  onSkip: () => void;
}

const STEP_KEYS = ['welcome', 'location', 'contact', 'services', 'billing', 'done'] as const;

const SUDAN_CITIES = [
  'Khartoum', 'Omdurman', 'Khartoum North', 'Port Sudan', 'Kassala',
  'Gadarif', 'Wad Madani', 'Atbara', 'El Obeid', 'Nyala', 'El Fasher',
  'Geneina', 'Malakal', 'Wau', 'Other',
];

const SCAN_TYPES = [
  'CT', 'MRI', 'X-Ray', 'Ultrasound', 'Mammography', 'Fluoroscopy',
  'PET-CT', 'Nuclear Medicine', 'Interventional Radiology',
  'Echocardiography', 'Bone Density (DEXA)', 'Oncology Imaging',
];

/**
 * First-login setup wizard for a new medical center: location (city/lat-lng),
 * contact info, and which scan types the center offers, stepped through
 * {@link STEP_KEYS}. Skippable at any point via `onSkip`; `onComplete` fires
 * after the profile update request succeeds.
 */
const CenterOnboarding: React.FC<Props> = ({ onComplete, onSkip }) => {
  const { t } = useTranslation(['settings', 'common', 'billing']);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [selectedScans, setSelectedScans] = useState<string[]>([]);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriodDays | null>(null);
  const [form, setForm] = useState({
    city: '',
    address: '',
    latitude: '',
    longitude: '',
    phone: '',
    website: '',
    description: '',
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const toggleScan = (s: string) =>
    setSelectedScans(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const handleComplete = async () => {
    setSaving(true);
    try {
      await api.patch('/centers/my', {
        city: form.city || undefined,
        address: form.address || undefined,
        latitude: form.latitude ? parseFloat(form.latitude) : undefined,
        longitude: form.longitude ? parseFloat(form.longitude) : undefined,
        phone: form.phone || undefined,
        website: form.website || undefined,
        description: form.description || undefined,
        availableScans: selectedScans,
        onboardingComplete: true,
      });
      // The payment period only takes effect after a system admin approves
      // it; a failure here shouldn't undo the profile, the center can pick
      // it again from the Billing page.
      if (billingPeriod) {
        await billingApi.requestPlan(billingPeriod).catch(() => toast.error(t('settings:onboarding.saveFailed')));
      }
      toast.success(t('settings:onboarding.completeSuccess'));
      onComplete();
    } catch {
      toast.error(t('settings:onboarding.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-4 py-3 rounded-xl border border-white/20 bg-white/10 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/30 text-sm';
  const labelCls = 'block text-sm font-medium text-white/80 mb-1.5';

  const stepContent = [
    // Step 0: Welcome
    <motion.div key="welcome" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-6">
      <div className="text-6xl">🏥</div>
      <h2 className="text-3xl font-bold text-white">{t('settings:onboarding.welcomeTitle')}</h2>
      <p className="text-white/70 max-w-md mx-auto leading-relaxed">
        {t('settings:onboarding.welcomeSubtitle')}
      </p>
      <Button
        variant="ghost"
        onClick={() => setStep(1)}
        className="gap-2 mx-auto px-8 py-3 rounded-2xl bg-white text-blue-900 font-semibold hover:bg-white/90"
      >
        {t('settings:onboarding.getStarted')} <ChevronRight size={18} />
      </Button>
    </motion.div>,

    // Step 1: Location
    <motion.div key="location" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">{t('settings:onboarding.locationTitle')}</h2>
      <p className="text-white/60 text-sm">{t('settings:onboarding.locationSubtitle')}</p>
      <div>
        <label htmlFor="onboarding-city" className={labelCls}>{t('settings:onboarding.cityLabel')}</label>
        <select id="onboarding-city" value={form.city} onChange={set('city')} className={inputCls}>
          <option value="" className="text-black">{t('settings:onboarding.citySelectPlaceholder')}</option>
          {SUDAN_CITIES.map(c => <option key={c} value={c} className="text-black">{t(`settings:onboarding.cities.${c}`)}</option>)}
        </select>
      </div>
      <div className="bg-white rounded-2xl p-4 text-secondary-900">
        <LocationPicker
          value={{ address: form.address, latitude: form.latitude ? parseFloat(form.latitude) : null, longitude: form.longitude ? parseFloat(form.longitude) : null }}
          inputClassName="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl outline-none text-sm text-secondary-900"
          onChange={(next, resolved) => setForm(f => ({
            ...f,
            address: next.address,
            latitude: next.latitude != null ? String(next.latitude) : '',
            longitude: next.longitude != null ? String(next.longitude) : '',
            city: resolved?.city && SUDAN_CITIES.includes(resolved.city) ? resolved.city : f.city,
          }))}
        />
      </div>
      <div className="flex gap-3 pt-2">
        <Button variant="ghost" onClick={() => setStep(0)} className="px-5 py-2.5 border border-white/20 text-white text-sm hover:bg-white/10">{t('common:actions.back')}</Button>
        <Button variant="ghost" onClick={() => setStep(2)} className="flex-1 gap-2 py-2.5 bg-white text-blue-900 font-semibold hover:bg-white/90">
          {t('common:actions.next')} <ChevronRight size={16} />
        </Button>
      </div>
    </motion.div>,

    // Step 2: Contact & Web
    <motion.div key="contact" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">{t('settings:onboarding.contactTitle')}</h2>
      <div>
        <label htmlFor="onboarding-center-phone" className={labelCls}><Phone size={14} className="inline mr-1" />{t('settings:onboarding.phoneLabel')}</label>
        <input id="onboarding-center-phone" type="tel" dir="ltr" value={form.phone} onChange={set('phone')} className={inputCls} placeholder="+249 XX XXX XXXX" />
      </div>
      <div>
        <label htmlFor="onboarding-center-website" className={labelCls}><Globe size={14} className="inline mr-1" />{t('settings:onboarding.websiteLabel')}</label>
        <input id="onboarding-center-website" type="url" dir="ltr" value={form.website} onChange={set('website')} className={inputCls} placeholder="https://yourcenter.sd" />
      </div>
      <div>
        <label htmlFor="onboarding-center-description" className={labelCls}><FileText size={14} className="inline mr-1" />{t('settings:onboarding.descriptionLabel')}</label>
        <textarea id="onboarding-center-description" value={form.description} onChange={set('description')} rows={3} className={`${inputCls} resize-none`} placeholder={t('settings:onboarding.descriptionPlaceholder') as string} />
      </div>
      <div className="flex gap-3 pt-2">
        <Button variant="ghost" onClick={() => setStep(1)} className="px-5 py-2.5 border border-white/20 text-white text-sm hover:bg-white/10">{t('common:actions.back')}</Button>
        <Button variant="ghost" onClick={() => setStep(3)} className="flex-1 gap-2 py-2.5 bg-white text-blue-900 font-semibold hover:bg-white/90">
          {t('common:actions.next')} <ChevronRight size={16} />
        </Button>
      </div>
    </motion.div>,

    // Step 3: Available Scans
    <motion.div key="scans" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">{t('settings:onboarding.scansTitle')}</h2>
      <p className="text-white/60 text-sm">{t('settings:onboarding.scansSubtitle')}</p>
      <fieldset className="border-0 p-0 m-0">
        <legend className={labelCls}><Scan size={14} className="inline mr-1" />{t('settings:onboarding.servicesLabel')}</legend>
        <div className="flex flex-wrap gap-2 mt-2">
          {SCAN_TYPES.map(s => (
            <Button
              key={s}
              variant="ghost"
              size="xs"
              aria-pressed={selectedScans.includes(s)}
              onClick={() => toggleScan(s)}
              className={`rounded-xl ${
                selectedScans.includes(s)
                  ? 'bg-white text-blue-900 shadow-md hover:bg-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {t(`settings:onboarding.scanTypes.${s}`)}
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-3 pt-2">
        <Button variant="ghost" onClick={() => setStep(2)} className="px-5 py-2.5 border border-white/20 text-white text-sm hover:bg-white/10">{t('common:actions.back')}</Button>
        <Button variant="ghost" onClick={() => setStep(4)} className="flex-1 gap-2 py-2.5 bg-white text-blue-900 font-semibold hover:bg-white/90">
          {t('common:actions.next')} <ChevronRight size={16} />
        </Button>
      </div>
    </motion.div>,

    // Step 4: Payment period (approved by a system admin before it applies)
    <motion.div key="billing" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">{t('billing:onboarding.title')}</h2>
      <p className="text-white/60 text-sm">{t('billing:onboarding.subtitle')}</p>
      <PeriodPicker value={billingPeriod} onChange={setBillingPeriod} tone="dark" />
      <div className="flex gap-3 pt-2">
        <Button variant="ghost" onClick={() => setStep(3)} className="px-5 py-2.5 border border-white/20 text-white text-sm hover:bg-white/10">{t('common:actions.back')}</Button>
        <Button
          variant="ghost"
          onClick={handleComplete}
          disabled={saving}
          className="flex-1 gap-2 py-2.5 bg-white text-blue-900 font-semibold hover:bg-white/90"
        >
          {saving ? <div className="w-4 h-4 border-2 border-blue-900 border-t-transparent rounded-full animate-spin" /> : <><CheckCircle2 size={16} /> {t('settings:onboarding.completeProfile')}</>}
        </Button>
      </div>
    </motion.div>,
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-950 flex items-center justify-center p-6">
      {/* Skip button */}
      <Button
        variant="link"
        onClick={onSkip}
        className="absolute top-6 end-6 gap-1.5 text-white/50 hover:text-white text-sm"
      >
        <X size={16} /> {t('common:actions.skipForNow')}
      </Button>

      <div className="w-full max-w-lg">
        {/* Progress */}
        {step > 0 && step < 3 && (
          <div className="flex items-center gap-2 mb-8">
            {STEP_KEYS.slice(1, -1).map((s, i) => (
              <React.Fragment key={s}>
                <div className={`flex items-center gap-1.5 text-xs font-medium ${i + 1 <= step ? 'text-white' : 'text-white/30'}`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs border ${i + 1 < step ? 'bg-white text-blue-900 border-white' : i + 1 === step ? 'border-white text-white' : 'border-white/30 text-white/30'}`}>
                    {i + 1 < step ? '✓' : i + 2}
                  </div>
                  {t(`settings:onboarding.steps.${s}`)}
                </div>
                {i < STEP_KEYS.length - 3 && <div className={`flex-1 h-0.5 ${i + 1 < step ? 'bg-white' : 'bg-white/20'}`} />}
              </React.Fragment>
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

export default CenterOnboarding;

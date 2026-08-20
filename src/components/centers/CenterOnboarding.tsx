import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, Globe, FileText, ChevronRight, CheckCircle2, X, Scan } from 'lucide-react';
import api from '../../api/axios';
import { toast } from 'react-toastify';

interface Props {
  onComplete: () => void;
  onSkip: () => void;
}

const STEPS = ['Welcome', 'Location', 'Contact & Web', 'Services', 'Done'];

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

const CenterOnboarding: React.FC<Props> = ({ onComplete, onSkip }) => {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [selectedScans, setSelectedScans] = useState<string[]>([]);
  const [form, setForm] = useState({
    city: '',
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
        latitude: form.latitude ? parseFloat(form.latitude) : undefined,
        longitude: form.longitude ? parseFloat(form.longitude) : undefined,
        phone: form.phone || undefined,
        website: form.website || undefined,
        description: form.description || undefined,
        availableScans: selectedScans,
        onboardingComplete: true,
      });
      toast.success('Profile completed! Welcome to Sudarad.');
      onComplete();
    } catch {
      toast.error('Failed to save. Please try again.');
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
      <h2 className="text-3xl font-bold text-white">Welcome to Sudarad!</h2>
      <p className="text-white/70 max-w-md mx-auto leading-relaxed">
        Let's complete your center profile so radiologists can find you and patients can get the care they need.
        This only takes 2 minutes.
      </p>
      <button
        onClick={() => setStep(1)}
        className="flex items-center gap-2 mx-auto px-8 py-3 bg-white text-blue-900 font-semibold rounded-2xl hover:bg-white/90 transition-colors"
      >
        Get Started <ChevronRight size={18} />
      </button>
    </motion.div>,

    // Step 1: Location
    <motion.div key="location" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">Where is your center located?</h2>
      <p className="text-white/60 text-sm">This helps radiologists and patients find you on the map.</p>
      <div>
        <label htmlFor="onboarding-city" className={labelCls}>City</label>
        <select id="onboarding-city" value={form.city} onChange={set('city')} className={inputCls}>
          <option value="" className="text-black">Select city…</option>
          {SUDAN_CITIES.map(c => <option key={c} value={c} className="text-black">{c}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="onboarding-latitude" className={labelCls}>Latitude (optional)</label>
          <input id="onboarding-latitude" type="number" step="any" value={form.latitude} onChange={set('latitude')} className={inputCls} placeholder="e.g. 15.5007" />
        </div>
        <div>
          <label htmlFor="onboarding-longitude" className={labelCls}>Longitude (optional)</label>
          <input id="onboarding-longitude" type="number" step="any" value={form.longitude} onChange={set('longitude')} className={inputCls} placeholder="e.g. 32.5599" />
        </div>
      </div>
      <div className="flex gap-3 pt-2">
        <button onClick={() => setStep(0)} className="px-5 py-2.5 border border-white/20 text-white rounded-xl text-sm hover:bg-white/10">Back</button>
        <button onClick={() => setStep(2)} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white text-blue-900 font-semibold rounded-xl hover:bg-white/90">
          Next <ChevronRight size={16} />
        </button>
      </div>
    </motion.div>,

    // Step 2: Contact & Web
    <motion.div key="contact" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">Contact & About</h2>
      <div>
        <label htmlFor="onboarding-center-phone" className={labelCls}><Phone size={14} className="inline mr-1" />Phone Number</label>
        <input id="onboarding-center-phone" type="tel" value={form.phone} onChange={set('phone')} className={inputCls} placeholder="+249 XX XXX XXXX" />
      </div>
      <div>
        <label htmlFor="onboarding-center-website" className={labelCls}><Globe size={14} className="inline mr-1" />Website (optional)</label>
        <input id="onboarding-center-website" type="url" value={form.website} onChange={set('website')} className={inputCls} placeholder="https://yourcenter.sd" />
      </div>
      <div>
        <label htmlFor="onboarding-center-description" className={labelCls}><FileText size={14} className="inline mr-1" />Description</label>
        <textarea id="onboarding-center-description" value={form.description} onChange={set('description')} rows={3} className={`${inputCls} resize-none`} placeholder="Tell radiologists about your center's services and specialties…" />
      </div>
      <div className="flex gap-3 pt-2">
        <button onClick={() => setStep(1)} className="px-5 py-2.5 border border-white/20 text-white rounded-xl text-sm hover:bg-white/10">Back</button>
        <button onClick={() => setStep(3)} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white text-blue-900 font-semibold rounded-xl hover:bg-white/90">
          Next <ChevronRight size={16} />
        </button>
      </div>
    </motion.div>,

    // Step 3: Available Scans
    <motion.div key="scans" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
      <h2 className="text-2xl font-bold text-white">Available Scan Types</h2>
      <p className="text-white/60 text-sm">Select the imaging services your center offers. This will appear on the public map.</p>
      <fieldset className="border-0 p-0 m-0">
        <legend className={labelCls}><Scan size={14} className="inline mr-1" />Services (select all that apply)</legend>
        <div className="flex flex-wrap gap-2 mt-2">
          {SCAN_TYPES.map(s => (
            <button
              key={s}
              type="button"
              aria-pressed={selectedScans.includes(s)}
              onClick={() => toggleScan(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                selectedScans.includes(s)
                  ? 'bg-white text-blue-900 shadow-md'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-3 pt-2">
        <button onClick={() => setStep(2)} className="px-5 py-2.5 border border-white/20 text-white rounded-xl text-sm hover:bg-white/10">Back</button>
        <button
          onClick={handleComplete}
          disabled={saving}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white text-blue-900 font-semibold rounded-xl hover:bg-white/90 disabled:opacity-50"
        >
          {saving ? <div className="w-4 h-4 border-2 border-blue-900 border-t-transparent rounded-full animate-spin" /> : <><CheckCircle2 size={16} /> Complete Profile</>}
        </button>
      </div>
    </motion.div>,
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 flex items-center justify-center p-6">
      {/* Skip button */}
      <button
        onClick={onSkip}
        className="absolute top-6 right-6 flex items-center gap-1.5 text-white/50 hover:text-white text-sm transition-colors"
      >
        <X size={16} /> Skip for now
      </button>

      <div className="w-full max-w-lg">
        {/* Progress */}
        {step > 0 && step < 3 && (
          <div className="flex items-center gap-2 mb-8">
            {STEPS.slice(1, -1).map((s, i) => (
              <React.Fragment key={s}>
                <div className={`flex items-center gap-1.5 text-xs font-medium ${i + 1 <= step ? 'text-white' : 'text-white/30'}`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs border ${i + 1 < step ? 'bg-white text-blue-900 border-white' : i + 1 === step ? 'border-white text-white' : 'border-white/30 text-white/30'}`}>
                    {i + 1 < step ? '✓' : i + 2}
                  </div>
                  {s}
                </div>
                {i < STEPS.length - 3 && <div className={`flex-1 h-0.5 ${i + 1 < step ? 'bg-white' : 'bg-white/20'}`} />}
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

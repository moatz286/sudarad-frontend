import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Save, Building2, MapPin, Phone, Mail, Globe, Bell, LoaderCircle, Settings, CreditCard, Landmark, Hash, Scan, Bot, Copy, Check, Eye, EyeOff, Send, FileText } from 'lucide-react';
import api, { ENV_API_URL } from '../../api/axios';
import { createAgentCredentials } from '../../api/auth';
import AgentCredentialFields from './AgentCredentialFields';
import { maskSecret } from '../../lib/maskSecret';
import type { AgentCredentialField } from './AgentCredentialFields';
import { cn, getErrorMessage } from '../../lib/utils';
import FormField from '../common/FormField';
import Button from '../common/Button';
import PaymentOtpModal from '../common/PaymentOtpModal';
import { initiateWalletVerification } from '../../api/payments';
import CenterReportTemplateUpload from './CenterReportTemplateUpload';

const ALL_SCAN_TYPES = [
  'CT', 'MRI', 'X-Ray', 'Ultrasound', 'Mammography', 'Fluoroscopy',
  'PET-CT', 'Nuclear Medicine', 'Interventional Radiology',
  'Echocardiography', 'Bone Density (DEXA)', 'Oncology Imaging',
];

const SUDAN_CITIES = [
  'Khartoum', 'Omdurman', 'Khartoum North', 'Port Sudan', 'Kassala',
  'Gadarif', 'Wad Madani', 'Atbara', 'El Obeid', 'Nyala', 'El Fasher',
  'Geneina', 'Malakal', 'Wau', 'Other',
];

interface CenterData {
  id: string;
  name: string;
  address: string;
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  phone: string;
  walletAccountId?: string | null;
  walletVerifiedAt?: string | null;
  email: string;
  website?: string;
  licenseNumber: string;
  isVerified: boolean;
  accountNumber?: string;
  bankName?: string;
  iban?: string;
  availableScans?: string[];
  releasePolicy?: 'MANUAL' | 'AUTO_ON_FINALIZE';
}

interface NotificationSettings {
  studyClaimed: boolean;
  reportSubmitted: boolean;
  deadlineReminders: boolean;
  paymentConfirmations: boolean;
}

/**
 * Center-wide settings: profile/contact/bank details, location, which scan
 * types are offered, notification preferences, and the upload-agent API key
 * (shown masked with a reveal/copy toggle).
 */
const CenterSettings: React.FC = () => {
  const { t } = useTranslation(['settings', 'common']);
  const [center, setCenter] = useState<CenterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'general' | 'services' | 'notifications' | 'preferences' | 'agent' | 'release' | 'reportTemplate'>('general');
  const [releasePolicy, setReleasePolicy] = useState<'MANUAL' | 'AUTO_ON_FINALIZE'>('MANUAL');
  const [verifyWalletOpen, setVerifyWalletOpen] = useState(false);
  // What the server holds — the typed value may differ until saved.
  const [savedWallet, setSavedWallet] = useState('');
  const [tokenCopied, setTokenCopied] = useState(false);
  const [tokenVisible, setTokenVisible] = useState(false);
  const [agentCreds, setAgentCreds] = useState<{ accessToken: string; refreshToken: string } | null>(null);
  const [agentCredsLoading, setAgentCredsLoading] = useState(false);
  const [agentCredsError, setAgentCredsError] = useState('');
  const [availableScans, setAvailableScans] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationSettings>({
    studyClaimed: true,
    reportSubmitted: true,
    deadlineReminders: true,
    paymentConfirmations: true,
  });
  const [preferences, setPreferences] = useState({
    theme: 'light' as 'light' | 'dark' | 'system',
    timezone: 'Africa/Khartoum',
    dateFormat: 'MM/DD/YYYY',
  });

  const fetchCenter = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/centers/my-center');
      const data = response.data?.data || response.data;
      setCenter(data);
      setSavedWallet(data?.walletAccountId ?? '');
      if (Array.isArray(data?.availableScans)) setAvailableScans(data.availableScans);
      if (data?.releasePolicy) setReleasePolicy(data.releasePolicy);

      // Load saved preferences from localStorage
      const savedPrefs = localStorage.getItem('center_preferences');
      if (savedPrefs) {
        setPreferences(JSON.parse(savedPrefs));
      }

      const savedNotifications = localStorage.getItem('center_notifications');
      if (savedNotifications) {
        setNotifications(JSON.parse(savedNotifications));
      }
    } catch (err) {
      console.error('Failed to fetch center:', err);
      setError(t('settings:loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchCenter();
  }, [fetchCenter]);

  const handleSaveGeneral = async () => {
    if (!center) return;
    
    setSaving(true);
    setError('');
    setSuccess('');
    
    try {
      // Only send fields that the backend expects
      // Note: email might be handled by a different endpoint
      const updateData: Record<string, unknown> = {
        name: center.name,
        address: center.address,
        phone: center.phone,
        city: center.city || undefined,
        latitude: center.latitude ?? undefined,
        longitude: center.longitude ?? undefined,
      };

      if (center.walletAccountId && center.walletAccountId.trim() !== '') {
        updateData.walletAccountId = center.walletAccountId.trim();
      }
      if (center.website && center.website.trim() !== '') {
        updateData.website = center.website;
      }
      if (center.accountNumber !== undefined) updateData.accountNumber = center.accountNumber;
      if (center.bankName !== undefined) updateData.bankName = center.bankName;
      if (center.iban !== undefined) updateData.iban = center.iban;

      const { data: saved } = await api.patch(`/centers/${center.id}`, updateData);
      const savedData = saved?.data ?? saved;
      setSavedWallet(savedData?.walletAccountId ?? center.walletAccountId ?? '');
      setCenter((prev) => (prev ? { ...prev, walletVerifiedAt: savedData?.walletVerifiedAt ?? null } : prev));
      setSuccess(t('settings:general.saveSuccess'));
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
      setError(getErrorMessage(err, t('settings:general.saveError')));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReleasePolicy = async () => {
    if (!center) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.patch(`/centers/${center.id}`, { releasePolicy });
      setSuccess(t('settings:release.saveSuccess'));
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(getErrorMessage(err, t('settings:release.saveError')));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveScans = async () => {
    setSaving(true);
    setError('');
    try {
      await api.patch('/centers/my', { availableScans });
      setSuccess(t('settings:services.saveSuccess'));
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError(t('settings:services.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const toggleScan = (s: string) =>
    setAvailableScans(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const handleSaveNotifications = () => {
    localStorage.setItem('center_notifications', JSON.stringify(notifications));
    setSuccess(t('settings:notifications.saveSuccess'));
    setTimeout(() => setSuccess(''), 3000);
  };

  const handleSavePreferences = () => {
    localStorage.setItem('center_preferences', JSON.stringify(preferences));
    const themeValue = preferences.theme;
    const preferLight =
      themeValue === 'light' ||
      (themeValue === 'system' && window.matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.classList.toggle('light', preferLight);
    setSuccess(t('settings:preferences.saveSuccess'));
    setTimeout(() => setSuccess(''), 3000);
  };

  const handleNotificationChange = (key: keyof NotificationSettings) => {
    setNotifications({ ...notifications, [key]: !notifications[key] });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoaderCircle className="animate-spin" size={32} />
      </div>
    );
  }

  if (!center) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
        <p className="text-red-700">{t('settings:loadError')}</p>
        <Button onClick={fetchCenter} className="mt-4">{t('settings:retry')}</Button>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-secondary-900">{t('settings:title')}</h1>
        <p className="mt-1 text-secondary-500">{t('settings:subtitle')}</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-4">
          <p className="text-green-700 text-sm">{success}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-secondary-200 overflow-x-auto">
        <nav className="flex gap-6 whitespace-nowrap">
          {([
            { id: 'general', labelKey: 'settings:tabs.general', icon: Building2 },
            { id: 'services', labelKey: 'settings:tabs.services', icon: Scan },
            { id: 'notifications', labelKey: 'settings:tabs.notifications', icon: Bell },
            { id: 'preferences', labelKey: 'settings:tabs.preferences', icon: Settings },
            { id: 'agent', labelKey: 'settings:tabs.agent', icon: Bot },
            { id: 'release', labelKey: 'settings:tabs.release', icon: Send },
            { id: 'reportTemplate', labelKey: 'settings:tabs.reportTemplate', icon: FileText },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            return (
              <Button
                key={tab.id}
                variant="ghost"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "gap-2 pb-3 text-sm relative",
                  activeTab === tab.id ? "text-blue-600 hover:bg-transparent" : "text-secondary-500 hover:text-secondary-700 hover:bg-transparent"
                )}
              >
                <Icon size={16} />
                {t(tab.labelKey)}
                {activeTab === tab.id && (
                  <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
                )}
              </Button>
            );
          })}
        </nav>
      </div>

      {/* General Tab */}
      {activeTab === 'general' && (
        <div className="card p-6">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Center Name */}
              <FormField id="center-name" label={t('settings:general.centerNameLabel')} required hint={t('settings:general.centerNameHint')}>
                <div className="relative">
                  <Building2 className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-name"
                    value={center.name}
                    onChange={(e) => setCenter({ ...center, name: e.target.value })}
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder={t('settings:general.centerNamePlaceholder')}
                  />
                </div>
              </FormField>

              {/* Phone */}
              <FormField id="center-phone" label={t('settings:general.phoneLabel')} hint={t('settings:general.phoneHint')} helper={t('settings:general.phoneHelper')}>
                <div className="relative">
                  <Phone className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-phone"
                    value={center.phone}
                    onChange={(e) => setCenter({ ...center, phone: e.target.value })}
                    aria-describedby="center-phone-description"
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder={t('settings:general.phonePlaceholder')}
                  />
                </div>
              </FormField>

              {/* Bravo wallet — saved once, used for every payment to the platform */}
              <FormField id="center-wallet" label={t('settings:general.walletLabel')} hint={t('settings:general.walletHint')}>
                <input
                  id="center-wallet"
                  inputMode="numeric"
                  autoComplete="off"
                  value={center.walletAccountId ?? ''}
                  onChange={(e) => setCenter({ ...center, walletAccountId: e.target.value.trim() })}
                  className="w-full px-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                  placeholder={t('settings:general.walletPlaceholder')}
                />
                {(center.walletAccountId ?? '').trim() !== '' && (
                  (center.walletAccountId ?? '') !== savedWallet ? (
                    <p className="mt-1 text-xs text-secondary-500">{t('settings:general.walletSaveFirst')}</p>
                  ) : center.walletVerifiedAt ? (
                    <p className="mt-1 text-xs font-medium text-emerald-700">✓ {t('settings:general.walletVerified')}</p>
                  ) : (
                    <div className="mt-2 flex items-center gap-3">
                      <span className="text-xs font-medium text-amber-700">{t('settings:general.walletNotVerified')}</span>
                      <Button type="button" variant="secondary" size="sm" onClick={() => setVerifyWalletOpen(true)}>
                        {t('settings:general.walletVerifyButton')}
                      </Button>
                    </div>
                  )
                )}
              </FormField>

              {/* City */}
              <FormField id="center-city" label={t('settings:general.cityLabel')} hint={t('settings:general.cityHint')}>
                <div className="relative">
                  <MapPin className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <select
                    id="center-city"
                    value={center.city || ''}
                    onChange={(e) => setCenter({ ...center, city: e.target.value })}
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm appearance-none bg-slate-100"
                  >
                    <option value="">{t('settings:general.cityPlaceholder')}</option>
                    {SUDAN_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </FormField>

              {/* Street Address */}
              <FormField id="center-address" label={t('settings:general.addressLabel')} hint={t('settings:general.addressHint')}>
                <div className="relative">
                  <MapPin className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-address"
                    value={center.address}
                    onChange={(e) => setCenter({ ...center, address: e.target.value })}
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder={t('settings:general.addressPlaceholder')}
                  />
                </div>
              </FormField>

              {/* Coordinates */}
              <FormField
                id="center-latitude"
                label={t('settings:general.latitudeLabel')}
                hint={t('settings:general.latitudeHint')}
              >
                <input
                  id="center-latitude"
                  type="number"
                  step="any"
                  value={center.latitude ?? ''}
                  onChange={(e) => setCenter({ ...center, latitude: e.target.value ? parseFloat(e.target.value) : null })}
                  className="w-full px-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm font-mono"
                  placeholder={t('settings:general.latitudePlaceholder')}
                />
              </FormField>
              <FormField
                id="center-longitude"
                label={t('settings:general.longitudeLabel')}
                hint={t('settings:general.longitudeHint')}
              >
                <input
                  id="center-longitude"
                  type="number"
                  step="any"
                  value={center.longitude ?? ''}
                  onChange={(e) => setCenter({ ...center, longitude: e.target.value ? parseFloat(e.target.value) : null })}
                  className="w-full px-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm font-mono"
                  placeholder={t('settings:general.longitudePlaceholder')}
                />
              </FormField>

              {/* Email */}
              <FormField id="center-email" label={t('settings:general.emailLabel')} hint={t('settings:general.emailHint')}>
                <div className="relative">
                  <Mail className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-email"
                    value={center.email}
                    disabled
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl bg-slate-50 text-slate-400 text-sm cursor-not-allowed"
                  />
                </div>
              </FormField>

              {/* Website */}
              <FormField id="center-website" label={t('settings:general.websiteLabel')} hint={t('settings:general.websiteHint')}>
                <div className="relative">
                  <Globe className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-website"
                    value={center.website || ''}
                    onChange={(e) => setCenter({ ...center, website: e.target.value })}
                    className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder={t('settings:general.websitePlaceholder')}
                  />
                </div>
              </FormField>

              {/* Payment section */}
              <div className="md:col-span-2 pt-2">
                <p className="text-sm font-semibold text-secondary-700 mb-4 flex items-center gap-2">
                  <CreditCard size={16} className="text-blue-500" /> {t('settings:general.paymentDetails')}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <FormField id="center-account-number" label={t('settings:general.accountNumberLabel')} hint={t('settings:general.accountNumberHint')}>
                    <div className="relative">
                      <CreditCard className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                      <input
                        id="center-account-number"
                        value={center.accountNumber || ''}
                        onChange={(e) => setCenter({ ...center, accountNumber: e.target.value })}
                        className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                        placeholder={t('settings:general.accountNumberPlaceholder')}
                      />
                    </div>
                  </FormField>
                  <FormField id="center-bank-name" label={t('settings:general.bankNameLabel')} hint={t('settings:general.bankNameHint')}>
                    <div className="relative">
                      <Landmark className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                      <input
                        id="center-bank-name"
                        value={center.bankName || ''}
                        onChange={(e) => setCenter({ ...center, bankName: e.target.value })}
                        className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                        placeholder={t('settings:general.bankNamePlaceholder')}
                      />
                    </div>
                  </FormField>
                  <FormField id="center-iban" label={t('settings:general.ibanLabel')} className="md:col-span-2" hint={t('settings:general.ibanHint')} helper={t('settings:general.ibanHelper')}>
                    <div className="relative">
                      <Hash className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                      <input
                        id="center-iban"
                        value={center.iban || ''}
                        onChange={(e) => setCenter({ ...center, iban: e.target.value.toUpperCase() })}
                        aria-describedby="center-iban-description"
                        className="w-full ps-9 pe-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm font-mono tracking-wider"
                        placeholder={t('settings:general.ibanPlaceholder')}
                      />
                    </div>
                  </FormField>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={handleSaveGeneral} disabled={saving}>
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? t('settings:general.saving') : t('settings:general.saveChanges')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Services Tab */}
      {activeTab === 'services' && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-2">{t('settings:services.title')}</h3>
          <p className="text-sm text-secondary-500 mb-4">{t('settings:services.description')}</p>
          <div className="flex flex-wrap gap-2 mb-6">
            {ALL_SCAN_TYPES.map(s => (
              <Button
                key={s}
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => toggleScan(s)}
                className={cn(
                  'rounded-xl border',
                  availableScans.includes(s)
                    ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-600'
                    : 'bg-slate-100 text-secondary-600 border-secondary-200 hover:border-blue-400'
                )}
              >
                {s}
              </Button>
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={handleSaveScans} disabled={saving}>
              {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
              {saving ? t('settings:services.saving') : t('settings:services.saveServices')}
            </Button>
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div className="card p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-secondary-100">
              <div>
                <p className="font-medium text-secondary-900">{t('settings:notifications.studyClaimedTitle')}</p>
                <p className="text-sm text-secondary-500">{t('settings:notifications.studyClaimedDesc')}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => handleNotificationChange('studyClaimed')}
                className={cn(
                  "relative h-6 w-11 p-0 rounded-full",
                  notifications.studyClaimed ? "bg-blue-600 hover:bg-blue-600" : "bg-secondary-300 hover:bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-slate-100 transition-transform",
                  notifications.studyClaimed ? "translate-x-6" : "translate-x-1"
                )} />
              </Button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-secondary-100">
              <div>
                <p className="font-medium text-secondary-900">{t('settings:notifications.reportSubmittedTitle')}</p>
                <p className="text-sm text-secondary-500">{t('settings:notifications.reportSubmittedDesc')}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => handleNotificationChange('reportSubmitted')}
                className={cn(
                  "relative h-6 w-11 p-0 rounded-full",
                  notifications.reportSubmitted ? "bg-blue-600 hover:bg-blue-600" : "bg-secondary-300 hover:bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-slate-100 transition-transform",
                  notifications.reportSubmitted ? "translate-x-6" : "translate-x-1"
                )} />
              </Button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-secondary-100">
              <div>
                <p className="font-medium text-secondary-900">{t('settings:notifications.deadlineRemindersTitle')}</p>
                <p className="text-sm text-secondary-500">{t('settings:notifications.deadlineRemindersDesc')}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => handleNotificationChange('deadlineReminders')}
                className={cn(
                  "relative h-6 w-11 p-0 rounded-full",
                  notifications.deadlineReminders ? "bg-blue-600 hover:bg-blue-600" : "bg-secondary-300 hover:bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-slate-100 transition-transform",
                  notifications.deadlineReminders ? "translate-x-6" : "translate-x-1"
                )} />
              </Button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-secondary-100">
              <div>
                <p className="font-medium text-secondary-900">{t('settings:notifications.paymentConfirmationsTitle')}</p>
                <p className="text-sm text-secondary-500">{t('settings:notifications.paymentConfirmationsDesc')}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => handleNotificationChange('paymentConfirmations')}
                className={cn(
                  "relative h-6 w-11 p-0 rounded-full",
                  notifications.paymentConfirmations ? "bg-blue-600 hover:bg-blue-600" : "bg-secondary-300 hover:bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-slate-100 transition-transform",
                  notifications.paymentConfirmations ? "translate-x-6" : "translate-x-1"
                )} />
              </Button>
            </div>
          </div>
          <div className="flex justify-end mt-6">
            <Button onClick={handleSaveNotifications}>
              <Save size={16} />
              {t('settings:notifications.saveNotificationSettings')}
            </Button>
          </div>
        </div>
      )}

      {/* Patient Release Policy Tab */}
      {activeTab === 'reportTemplate' && <CenterReportTemplateUpload />}

      {activeTab === 'release' && (
        <div className="card p-6">
          <div className="flex items-center justify-between py-3 border-b border-secondary-100">
            <div className="pe-4">
              <p className="font-medium text-secondary-900">{t('settings:release.autoReleaseTitle')}</p>
              <p className="text-sm text-secondary-500 mt-1">{t('settings:release.autoReleaseDesc')}</p>
            </div>
            <Button
              variant="ghost"
              onClick={() => setReleasePolicy((p) => (p === 'AUTO_ON_FINALIZE' ? 'MANUAL' : 'AUTO_ON_FINALIZE'))}
              className={cn(
                'relative h-6 w-11 p-0 rounded-full shrink-0',
                releasePolicy === 'AUTO_ON_FINALIZE' ? 'bg-blue-600 hover:bg-blue-600' : 'bg-secondary-300 hover:bg-secondary-300',
              )}
            >
              <span className={cn(
                'inline-block h-4 w-4 transform rounded-full bg-slate-100 transition-transform',
                releasePolicy === 'AUTO_ON_FINALIZE' ? 'translate-x-6' : 'translate-x-1',
              )} />
            </Button>
          </div>

          <p className="mt-4 text-sm text-secondary-500">
            {releasePolicy === 'AUTO_ON_FINALIZE' ? t('settings:release.autoExplanation') : t('settings:release.manualExplanation')}
          </p>

          <div className="flex justify-end mt-6">
            <Button onClick={handleSaveReleasePolicy} disabled={saving}>
              <Save size={16} />
              {t('settings:release.save')}
            </Button>
          </div>
        </div>
      )}

      {/* DICOM Agent Tab */}
      {activeTab === 'agent' && (() => {
        // The agent talks to the API root; ENV_API_URL ends in /api/v1.
        const agentApiUrl = ENV_API_URL.replace(/\/api\/v\d+\/?$/, '');
        // One entry per .env line — each gets its own copy button, and the
        // same list is joined into the paste-ready block below.
        const placeholder = '<generate credentials above>';
        const fields: AgentCredentialField[] = [
          { key: 'SUDARAD_API', value: agentApiUrl },
          { key: 'CENTER_TOKEN', value: agentCreds?.accessToken ?? placeholder, secret: !!agentCreds },
          { key: 'CENTER_REFRESH_TOKEN', value: agentCreds?.refreshToken ?? placeholder, secret: !!agentCreds },
          ...(center?.id ? [{ key: 'CENTER_ID', value: center.id }] : []),
          { key: 'AE_TITLE', value: 'SUDARAD_AGENT' },
          { key: 'LISTEN_PORT', value: '11112' },
        ];
        const envBlock = (reveal: boolean) =>
          fields
            .map((f) => `${f.key}=${f.secret && !reveal ? maskSecret(f.value) : f.value}`)
            .join('\n');

        const generateCredentials = async () => {
          setAgentCredsLoading(true);
          setAgentCredsError('');
          try {
            setAgentCreds(await createAgentCredentials());
            setTokenVisible(false);
          } catch (err) {
            setAgentCredsError(getErrorMessage(err, t('settings:agent.generateFailed')));
          } finally {
            setAgentCredsLoading(false);
          }
        };

        const copyEnv = () => {
          navigator.clipboard.writeText(envBlock(true));
          setTokenCopied(true);
          setTimeout(() => setTokenCopied(false), 2000);
        };

        return (
          <div className="space-y-5">
            {/* Credentials card */}
            <div className="card p-6">
              <div className="flex items-start gap-3 mb-5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600 flex-shrink-0">
                  <Bot size={20} />
                </div>
                <div>
                  <h3 className="font-semibold text-secondary-900">{t('settings:agent.tokenTitle')}</h3>
                  <p className="text-sm text-secondary-500 mt-0.5">{t('settings:agent.credentialsDesc')}</p>
                </div>
              </div>

              <Button
                type="button"
                variant="primary"
                onClick={generateCredentials}
                disabled={agentCredsLoading}
                className="gap-2"
              >
                <Bot size={16} />
                {agentCredsLoading
                  ? t('settings:agent.generating')
                  : agentCreds
                    ? t('settings:agent.generateAgain')
                    : t('settings:agent.generate')}
              </Button>
              {agentCredsError && (
                <p role="alert" className="mt-3 text-sm text-red-600">{agentCredsError}</p>
              )}

              {agentCreds && (
                <div className="mt-5 space-y-3">
                  <AgentCredentialFields fields={fields} visible={tokenVisible} />
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="ghost"
                      icon
                      size="md"
                      onClick={() => setTokenVisible(v => !v)}
                      className="rounded-lg hover:bg-secondary-200 text-secondary-500"
                      title={tokenVisible ? t('settings:agent.hideToken') : t('settings:agent.revealToken')}
                    >
                      {tokenVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={copyEnv}
                      className={cn(
                        'gap-1.5 rounded-lg',
                        tokenCopied
                          ? 'bg-green-100 text-green-700 hover:bg-green-100'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      )}
                    >
                      {tokenCopied ? <Check size={14} /> : <Copy size={14} />}
                      {tokenCopied ? t('settings:agent.copied') : t('settings:agent.copyAll')}
                    </Button>
                  </div>
                </div>
              )}

              <p className="mt-3 text-xs text-secondary-400">
                {t('settings:agent.tokenConfidentialityWarning')}
              </p>
            </div>

            {/* Quick setup reference */}
            <div className="card p-6">
              <h3 className="font-semibold text-secondary-900 mb-4">{t('settings:agent.quickSetupTitle')}</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-secondary-500 uppercase tracking-wider mb-2">{t('settings:agent.linuxPasteInto')} <code className="normal-case font-mono">/opt/sudarad-agent/.env</code></p>
                  <pre className="bg-secondary-900 text-secondary-100 rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">{envBlock(tokenVisible)}</pre>
                </div>
                <div>
                  <p className="text-xs font-semibold text-secondary-500 uppercase tracking-wider mb-2">{t('settings:agent.windowsPasteInto')} <code className="normal-case font-mono">C:\Program Files\Sudarad Agent\.env</code></p>
                  <pre className="bg-secondary-900 text-secondary-100 rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">{envBlock(tokenVisible)}</pre>
                </div>
              </div>
            </div>

            {/* Scanner config reference */}
            <div className="card p-6">
              <h3 className="font-semibold text-secondary-900 mb-3">{t('settings:agent.scannerConfigTitle')}</h3>
              <p className="text-sm text-secondary-500 mb-4">{t('settings:agent.scannerConfigDesc')}</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: t('settings:agent.remoteAeTitle'), value: 'SUDARAD_AGENT' },
                  { label: t('settings:agent.remotePort'), value: '11112' },
                  { label: t('settings:agent.remoteHostIp'), value: t('settings:agent.remoteHostIpValue') },
                  { label: t('settings:agent.calledAe'), value: 'SUDARAD_AGENT' },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-secondary-50 border border-secondary-200 rounded-xl p-3">
                    <p className="text-xs font-semibold text-secondary-400 uppercase tracking-wider mb-1">{label}</p>
                    <p className="font-mono text-sm font-semibold text-secondary-800">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Preferences Tab */}
      {activeTab === 'preferences' && (
        <div className="card p-6">
          <div className="space-y-6">
            <div>
              <label htmlFor="center-pref-theme" className="block text-sm font-medium text-secondary-700 mb-1">{t('settings:preferences.themeLabel')}</label>
              <select
                id="center-pref-theme"
                value={preferences.theme}
                onChange={(e) => setPreferences({ ...preferences, theme: e.target.value as 'light' | 'dark' | 'system' })}
                className="w-full md:w-64 px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              >
                <option value="light">{t('settings:preferences.themeLight')}</option>
                <option value="dark">{t('settings:preferences.themeDark')}</option>
                <option value="system">{t('settings:preferences.themeSystem')}</option>
              </select>
            </div>
            <div>
              <label htmlFor="center-pref-timezone" className="block text-sm font-medium text-secondary-700 mb-1">{t('settings:preferences.timezoneLabel')}</label>
              <select
                id="center-pref-timezone"
                value={preferences.timezone}
                onChange={(e) => setPreferences({ ...preferences, timezone: e.target.value })} 
                className="w-full md:w-64 px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              >
                <option value="Africa/Khartoum">Africa/Khartoum (GMT+2)</option>
                <option value="Africa/Cairo">Africa/Cairo (GMT+2)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New York (GMT-5)</option>
                <option value="Europe/London">Europe/London (GMT+0)</option>
              </select>
            </div>
            <div>
              <label htmlFor="center-pref-date-format" className="block text-sm font-medium text-secondary-700 mb-1">{t('settings:preferences.dateFormatLabel')}</label>
              <select
                id="center-pref-date-format"
                value={preferences.dateFormat}
                onChange={(e) => setPreferences({ ...preferences, dateFormat: e.target.value })} 
                className="w-full md:w-64 px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              >
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end mt-6">
            <Button onClick={handleSavePreferences}>
              <Save size={16} />
              {t('settings:preferences.savePreferences')}
            </Button>
          </div>
        </div>
      )}

      <PaymentOtpModal
        open={verifyWalletOpen}
        onClose={() => setVerifyWalletOpen(false)}
        title={t('settings:general.walletVerifyTitle')}
        amountLabel={t('settings:general.walletVerifyBody')}
        askAccount={false}
        onInitiate={() => initiateWalletVerification()}
        onSuccess={() => setCenter((prev) => (prev ? { ...prev, walletVerifiedAt: new Date().toISOString() } : prev))}
      />
    </motion.div>
  );
};

export default CenterSettings;
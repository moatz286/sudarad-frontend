import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Save, Building2, MapPin, Phone, Mail, Globe, Bell, LoaderCircle, Settings, CreditCard, Landmark, Hash, Scan, Bot, Copy, Check, Eye, EyeOff } from 'lucide-react';
import api from '../../api/axios';
import { cn, getErrorMessage } from '../../lib/utils';
import FormField from '../common/FormField';
import Button from '../common/Button';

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
  email: string;
  website?: string;
  licenseNumber: string;
  isVerified: boolean;
  accountNumber?: string;
  bankName?: string;
  iban?: string;
  availableScans?: string[];
}

interface NotificationSettings {
  studyClaimed: boolean;
  reportSubmitted: boolean;
  deadlineReminders: boolean;
  paymentConfirmations: boolean;
}

const CenterSettings: React.FC = () => {
  const [center, setCenter] = useState<CenterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'general' | 'services' | 'notifications' | 'preferences' | 'agent'>('general');
  const [tokenCopied, setTokenCopied] = useState(false);
  const [tokenVisible, setTokenVisible] = useState(false);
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

  useEffect(() => {
    fetchCenter();
  }, []);

  const fetchCenter = async () => {
    try {
      setLoading(true);
      const response = await api.get('/centers/my-center');
      const data = response.data?.data || response.data;
      setCenter(data);
      if (Array.isArray(data?.availableScans)) setAvailableScans(data.availableScans);
      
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
      setError('Failed to load center data');
    } finally {
      setLoading(false);
    }
  };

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

      if (center.website && center.website.trim() !== '') {
        updateData.website = center.website;
      }
      if (center.accountNumber !== undefined) updateData.accountNumber = center.accountNumber;
      if (center.bankName !== undefined) updateData.bankName = center.bankName;
      if (center.iban !== undefined) updateData.iban = center.iban;

      await api.patch(`/centers/${center.id}`, updateData);
      setSuccess('Settings saved successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
      setError(getErrorMessage(err, 'Failed to save settings'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveScans = async () => {
    setSaving(true);
    setError('');
    try {
      await api.patch('/centers/my', { availableScans });
      setSuccess('Available scans updated');
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const toggleScan = (s: string) =>
    setAvailableScans(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  const handleSaveNotifications = () => {
    localStorage.setItem('center_notifications', JSON.stringify(notifications));
    setSuccess('Notification settings saved');
    setTimeout(() => setSuccess(''), 3000);
  };

  const handleSavePreferences = () => {
    localStorage.setItem('center_preferences', JSON.stringify(preferences));
    const t = preferences.theme;
    const preferLight =
      t === 'light' ||
      (t === 'system' && window.matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.classList.toggle('light', preferLight);
    setSuccess('Preferences saved');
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
        <p className="text-red-700">Failed to load center data</p>
        <Button onClick={fetchCenter} className="mt-4">Retry</Button>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-secondary-900">Center Settings</h1>
        <p className="mt-1 text-secondary-500">Manage your center profile and preferences</p>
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
            { id: 'general', label: 'General', icon: Building2 },
            { id: 'services', label: 'Services', icon: Scan },
            { id: 'notifications', label: 'Notifications', icon: Bell },
            { id: 'preferences', label: 'Preferences', icon: Settings },
            { id: 'agent', label: 'DICOM Agent', icon: Bot },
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
                {tab.label}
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
              <FormField id="center-name" label="Center Name" required hint="This is the official name displayed to radiologists and on reports.">
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-name"
                    value={center.name}
                    onChange={(e) => setCenter({ ...center, name: e.target.value })}
                    className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder="e.g. Khartoum Imaging Center"
                  />
                </div>
              </FormField>

              {/* Phone */}
              <FormField id="center-phone" label="Phone" hint="Include country code. This appears on the public map so patients can contact you." helper="Format: +249 9X XXX XXXX">
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-phone"
                    value={center.phone}
                    onChange={(e) => setCenter({ ...center, phone: e.target.value })}
                    aria-describedby="center-phone-description"
                    className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder="+249 9X XXX XXXX"
                  />
                </div>
              </FormField>

              {/* City */}
              <FormField id="center-city" label="City" hint="Your city helps radiologists and patients find you on the interactive map.">
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <select
                    id="center-city"
                    value={center.city || ''}
                    onChange={(e) => setCenter({ ...center, city: e.target.value })}
                    className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm appearance-none bg-slate-100"
                  >
                    <option value="">Select city…</option>
                    {SUDAN_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </FormField>

              {/* Street Address */}
              <FormField id="center-address" label="Street Address" hint="Full street address used in formal documents and reports.">
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-address"
                    value={center.address}
                    onChange={(e) => setCenter({ ...center, address: e.target.value })}
                    className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder="Street, district, building number"
                  />
                </div>
              </FormField>

              {/* Coordinates */}
              <FormField
                id="center-latitude"
                label="Latitude"
                hint="GPS latitude for precise map placement. Find it on Google Maps by right-clicking your location."
              >
                <input
                  id="center-latitude"
                  type="number"
                  step="any"
                  value={center.latitude ?? ''}
                  onChange={(e) => setCenter({ ...center, latitude: e.target.value ? parseFloat(e.target.value) : null })}
                  className="w-full px-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm font-mono"
                  placeholder="e.g. 15.5007"
                />
              </FormField>
              <FormField
                id="center-longitude"
                label="Longitude"
                hint="GPS longitude for precise map placement. Find it on Google Maps by right-clicking your location."
              >
                <input
                  id="center-longitude"
                  type="number"
                  step="any"
                  value={center.longitude ?? ''}
                  onChange={(e) => setCenter({ ...center, longitude: e.target.value ? parseFloat(e.target.value) : null })}
                  className="w-full px-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm font-mono"
                  placeholder="e.g. 32.5599"
                />
              </FormField>

              {/* Email */}
              <FormField id="center-email" label="Email" hint="Login email — cannot be changed here. Contact support to update it.">
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-email"
                    value={center.email}
                    disabled
                    className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl bg-slate-50 text-slate-400 text-sm cursor-not-allowed"
                  />
                </div>
              </FormField>

              {/* Website */}
              <FormField id="center-website" label="Website" hint="Your center's website URL. Include https:// prefix.">
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                  <input
                    id="center-website"
                    value={center.website || ''}
                    onChange={(e) => setCenter({ ...center, website: e.target.value })}
                    className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                    placeholder="https://yourcenter.sd"
                  />
                </div>
              </FormField>

              {/* Payment section */}
              <div className="md:col-span-2 pt-2">
                <p className="text-sm font-semibold text-secondary-700 mb-4 flex items-center gap-2">
                  <CreditCard size={16} className="text-blue-500" /> Payment Details
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <FormField id="center-account-number" label="Account Number" hint="Bank account used to receive payments from Sudarad for completed studies.">
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                      <input
                        id="center-account-number"
                        value={center.accountNumber || ''}
                        onChange={(e) => setCenter({ ...center, accountNumber: e.target.value })}
                        className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                        placeholder="Bank account number"
                      />
                    </div>
                  </FormField>
                  <FormField id="center-bank-name" label="Bank Name" hint="Name of the bank where your account is held.">
                    <div className="relative">
                      <Landmark className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                      <input
                        id="center-bank-name"
                        value={center.bankName || ''}
                        onChange={(e) => setCenter({ ...center, bankName: e.target.value })}
                        className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm"
                        placeholder="e.g. Sudan Commerce Bank"
                      />
                    </div>
                  </FormField>
                  <FormField id="center-iban" label="IBAN" className="md:col-span-2" hint="International Bank Account Number — required for international transfers. Format: SD followed by 22 digits." helper="Format: SD00 0000 0000 0000 0000 0000">
                    <div className="relative">
                      <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
                      <input
                        id="center-iban"
                        value={center.iban || ''}
                        onChange={(e) => setCenter({ ...center, iban: e.target.value.toUpperCase() })}
                        aria-describedby="center-iban-description"
                        className="w-full pl-9 pr-4 py-2.5 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm font-mono tracking-wider"
                        placeholder="SD00 0000 0000 0000 0000 0000"
                      />
                    </div>
                  </FormField>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={handleSaveGeneral} disabled={saving}>
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Services Tab */}
      {activeTab === 'services' && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-secondary-900 mb-2">Available Scan Types</h3>
          <p className="text-sm text-secondary-500 mb-4">Select the imaging services your center currently offers. These appear on the public map.</p>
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
              {saving ? 'Saving...' : 'Save Services'}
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
                <p className="font-medium text-secondary-900">Study Claimed</p>
                <p className="text-sm text-secondary-500">Get notified when a radiologist claims your study</p>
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
                <p className="font-medium text-secondary-900">Report Submitted</p>
                <p className="text-sm text-secondary-500">Get notified when a report is submitted</p>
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
                <p className="font-medium text-secondary-900">Deadline Reminders</p>
                <p className="text-sm text-secondary-500">Get reminders before study deadlines</p>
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
                <p className="font-medium text-secondary-900">Payment Confirmations</p>
                <p className="text-sm text-secondary-500">Get notified about payment transactions</p>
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
              Save Notification Settings
            </Button>
          </div>
        </div>
      )}

      {/* DICOM Agent Tab */}
      {activeTab === 'agent' && (() => {
        const token = localStorage.getItem('accessToken') || '';
        const maskedToken = token ? `${token.slice(0, 20)}${'•'.repeat(20)}${token.slice(-8)}` : '';

        const copyToken = () => {
          navigator.clipboard.writeText(token);
          setTokenCopied(true);
          setTimeout(() => setTokenCopied(false), 2000);
        };

        return (
          <div className="space-y-5">
            {/* Token card */}
            <div className="card p-6">
              <div className="flex items-start gap-3 mb-5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600 flex-shrink-0">
                  <Bot size={20} />
                </div>
                <div>
                  <h3 className="font-semibold text-secondary-900">Center JWT Token</h3>
                  <p className="text-sm text-secondary-500 mt-0.5">
                    Used to authenticate the Sudarad DICOM Agent. Paste this token into the agent's <code className="text-xs bg-secondary-100 px-1 py-0.5 rounded">.env</code> file as <code className="text-xs bg-secondary-100 px-1 py-0.5 rounded">CENTER_TOKEN</code>.
                  </p>
                </div>
              </div>

              <div className="bg-secondary-50 border border-secondary-200 rounded-xl p-3 flex items-center gap-3">
                <code className="flex-1 text-xs font-mono text-secondary-700 break-all leading-relaxed select-all">
                  {tokenVisible ? token : maskedToken}
                </code>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    variant="ghost"
                    icon
                    size="md"
                    onClick={() => setTokenVisible(v => !v)}
                    className="rounded-lg hover:bg-secondary-200 text-secondary-500"
                    title={tokenVisible ? 'Hide token' : 'Reveal token'}
                  >
                    {tokenVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={copyToken}
                    className={cn(
                      'gap-1.5 rounded-lg',
                      tokenCopied
                        ? 'bg-green-100 text-green-700 hover:bg-green-100'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    )}
                  >
                    {tokenCopied ? <Check size={14} /> : <Copy size={14} />}
                    {tokenCopied ? 'Copied!' : 'Copy'}
                  </Button>
                </div>
              </div>

              <p className="mt-3 text-xs text-secondary-400">
                Keep this token confidential. Anyone with this token can upload studies on behalf of your center.
              </p>
            </div>

            {/* Quick setup reference */}
            <div className="card p-6">
              <h3 className="font-semibold text-secondary-900 mb-4">Quick Setup Reference</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-secondary-500 uppercase tracking-wider mb-2">Linux — paste into <code className="normal-case font-mono">/opt/sudarad-agent/.env</code></p>
                  <pre className="bg-secondary-900 text-secondary-100 rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
{`SUDARAD_API=https://api.sudarad.io
CENTER_TOKEN=${tokenVisible ? token : '<paste token here>'}
AE_TITLE=SUDARAD_AGENT
LISTEN_PORT=11112`}
                  </pre>
                </div>
                <div>
                  <p className="text-xs font-semibold text-secondary-500 uppercase tracking-wider mb-2">Windows — paste into <code className="normal-case font-mono">C:\Program Files\Sudarad Agent\.env</code></p>
                  <pre className="bg-secondary-900 text-secondary-100 rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
{`SUDARAD_API=https://api.sudarad.io
CENTER_TOKEN=${tokenVisible ? token : '<paste token here>'}
AE_TITLE=SUDARAD_AGENT
LISTEN_PORT=11112`}
                  </pre>
                </div>
              </div>
            </div>

            {/* Scanner config reference */}
            <div className="card p-6">
              <h3 className="font-semibold text-secondary-900 mb-3">Scanner DICOM Send Settings</h3>
              <p className="text-sm text-secondary-500 mb-4">Configure these values on your MRI/CT scanner's DICOM Send or Storage SCU screen.</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Remote AE Title', value: 'SUDARAD_AGENT' },
                  { label: 'Remote Port', value: '11112' },
                  { label: 'Remote Host / IP', value: 'IP of agent machine' },
                  { label: 'Called AE', value: 'SUDARAD_AGENT' },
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
              <label htmlFor="center-pref-theme" className="block text-sm font-medium text-secondary-700 mb-1">Theme</label>
              <select
                id="center-pref-theme"
                value={preferences.theme}
                onChange={(e) => setPreferences({ ...preferences, theme: e.target.value as 'light' | 'dark' | 'system' })}
                className="w-full md:w-64 px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            </div>
            <div>
              <label htmlFor="center-pref-timezone" className="block text-sm font-medium text-secondary-700 mb-1">Time Zone</label>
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
              <label htmlFor="center-pref-date-format" className="block text-sm font-medium text-secondary-700 mb-1">Date Format</label>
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
              Save Preferences
            </Button>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default CenterSettings;
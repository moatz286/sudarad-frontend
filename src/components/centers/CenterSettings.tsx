import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Save, Building2, MapPin, Phone, Mail, Globe, Bell, LoaderCircle, Settings, CreditCard, Landmark, Hash, Scan } from 'lucide-react';
import api from '../../api/axios';
import { cn } from '../../lib/utils';

const ALL_SCAN_TYPES = [
  'CT', 'MRI', 'X-Ray', 'Ultrasound', 'Mammography', 'Fluoroscopy',
  'PET-CT', 'Nuclear Medicine', 'Interventional Radiology',
  'Echocardiography', 'Bone Density (DEXA)', 'Oncology Imaging',
];

interface CenterData {
  id: string;
  name: string;
  address: string;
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
  const [activeTab, setActiveTab] = useState<'general' | 'services' | 'notifications' | 'preferences'>('general');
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
      const updateData: any = {
        name: center.name,
        address: center.address,
        phone: center.phone,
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
    } catch (err: any) {
      console.error('Failed to save settings:', err);
      setError(err.response?.data?.message || 'Failed to save settings');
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
        <button onClick={fetchCenter} className="btn-primary mt-4">Retry</button>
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
      <div className="border-b border-secondary-200">
        <nav className="flex gap-6">
          {[
            { id: 'general', label: 'General', icon: Building2 },
            { id: 'services', label: 'Services', icon: Scan },
            { id: 'notifications', label: 'Notifications', icon: Bell },
            { id: 'preferences', label: 'Preferences', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-2 pb-3 text-sm font-medium transition-colors relative",
                  activeTab === tab.id ? "text-blue-600" : "text-secondary-500 hover:text-secondary-700"
                )}
              >
                <Icon size={16} />
                {tab.label}
                {activeTab === tab.id && (
                  <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* General Tab */}
      {activeTab === 'general' && (
        <div className="card p-6">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Center Name</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input 
                    value={center.name} 
                    onChange={(e) => setCenter({ ...center, name: e.target.value })} 
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter center name"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Phone</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input 
                    value={center.phone} 
                    onChange={(e) => setCenter({ ...center, phone: e.target.value })} 
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter phone number"
                  />
                </div>
                <p className="text-xs text-secondary-400 mt-1">Format: +249XXXXXXXXX</p>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-secondary-700 mb-1">Address</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input 
                    value={center.address} 
                    onChange={(e) => setCenter({ ...center, address: e.target.value })} 
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter address"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Email (Read Only)</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input 
                    value={center.email} 
                    disabled
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl bg-slate-50 text-slate-500"
                  />
                </div>
                <p className="text-xs text-secondary-400 mt-1">Email cannot be changed from settings</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Website</label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input
                    value={center.website || ''}
                    onChange={(e) => setCenter({ ...center, website: e.target.value })}
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter website URL"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Account Number</label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input
                    value={center.accountNumber || ''}
                    onChange={(e) => setCenter({ ...center, accountNumber: e.target.value })}
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Bank account number for payments"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Bank Name</label>
                <div className="relative">
                  <Landmark className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input
                    value={center.bankName || ''}
                    onChange={(e) => setCenter({ ...center, bankName: e.target.value })}
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="e.g. Sudan Commerce Bank"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-secondary-700 mb-1">IBAN</label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400" size={18} />
                  <input
                    value={center.iban || ''}
                    onChange={(e) => setCenter({ ...center, iban: e.target.value.toUpperCase() })}
                    className="w-full pl-10 pr-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none font-mono tracking-wider"
                    placeholder="SD00 0000 0000 0000 0000 0000"
                  />
                </div>
                <p className="text-xs text-secondary-400 mt-1">International Bank Account Number</p>
              </div>
            </div>

            <div className="flex justify-end">
              <button onClick={handleSaveGeneral} disabled={saving} className="btn-primary inline-flex items-center gap-2 disabled:opacity-50">
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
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
              <button
                key={s}
                type="button"
                onClick={() => toggleScan(s)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-sm font-medium border transition-all',
                  availableScans.includes(s)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-secondary-600 border-secondary-200 hover:border-blue-400'
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            <button onClick={handleSaveScans} disabled={saving} className="btn-primary inline-flex items-center gap-2 disabled:opacity-50">
              {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
              {saving ? 'Saving...' : 'Save Services'}
            </button>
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
              <button 
                onClick={() => handleNotificationChange('studyClaimed')} 
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                  notifications.studyClaimed ? "bg-blue-600" : "bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  notifications.studyClaimed ? "translate-x-6" : "translate-x-1"
                )} />
              </button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-secondary-100">
              <div>
                <p className="font-medium text-secondary-900">Report Submitted</p>
                <p className="text-sm text-secondary-500">Get notified when a report is submitted</p>
              </div>
              <button 
                onClick={() => handleNotificationChange('reportSubmitted')} 
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                  notifications.reportSubmitted ? "bg-blue-600" : "bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  notifications.reportSubmitted ? "translate-x-6" : "translate-x-1"
                )} />
              </button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-secondary-100">
              <div>
                <p className="font-medium text-secondary-900">Deadline Reminders</p>
                <p className="text-sm text-secondary-500">Get reminders before study deadlines</p>
              </div>
              <button 
                onClick={() => handleNotificationChange('deadlineReminders')} 
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                  notifications.deadlineReminders ? "bg-blue-600" : "bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  notifications.deadlineReminders ? "translate-x-6" : "translate-x-1"
                )} />
              </button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-secondary-100">
              <div>
                <p className="font-medium text-secondary-900">Payment Confirmations</p>
                <p className="text-sm text-secondary-500">Get notified about payment transactions</p>
              </div>
              <button 
                onClick={() => handleNotificationChange('paymentConfirmations')} 
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                  notifications.paymentConfirmations ? "bg-blue-600" : "bg-secondary-300"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  notifications.paymentConfirmations ? "translate-x-6" : "translate-x-1"
                )} />
              </button>
            </div>
          </div>
          <div className="flex justify-end mt-6">
            <button onClick={handleSaveNotifications} className="btn-primary inline-flex items-center gap-2">
              <Save size={16} />
              Save Notification Settings
            </button>
          </div>
        </div>
      )}

      {/* Preferences Tab */}
      {activeTab === 'preferences' && (
        <div className="card p-6">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Theme</label>
              <select 
                value={preferences.theme} 
                onChange={(e) => setPreferences({ ...preferences, theme: e.target.value as any })} 
                className="w-full md:w-64 px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Time Zone</label>
              <select 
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
              <label className="block text-sm font-medium text-secondary-700 mb-1">Date Format</label>
              <select 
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
            <button onClick={handleSavePreferences} className="btn-primary inline-flex items-center gap-2">
              <Save size={16} />
              Save Preferences
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default CenterSettings;
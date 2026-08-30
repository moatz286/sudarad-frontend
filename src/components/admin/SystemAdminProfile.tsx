import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import * as profilesApi from '../../api/profiles';
import { Save, Shield, Mail, Phone, LoaderCircle, BadgeCheck, UserCircle2, Building2 } from 'lucide-react';
import Button from '../common/Button';

interface SystemAdminProfileData {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  department?: string;
}

/**
 * Profile editor for a system-admin user. Falls back to the auth context's
 * `user` fields (and a hardcoded department default) if the dedicated
 * profile fetch fails, so the form is never left blank on a transient error.
 */
const SystemAdminProfile: React.FC = () => {
  const { t } = useTranslation(['admin']);
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [formData, setFormData] = useState<SystemAdminProfileData>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    department: 'System Administration',
  });

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const data = await profilesApi.getSystemAdminProfile();
      setFormData({
        firstName: data.firstName || user?.firstName || '',
        lastName: data.lastName || user?.lastName || '',
        email: data.email || user?.email || '',
        phone: data.phone || '',
        department: data.department || 'System Administration',
      });
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      // Use user data as fallback
      setFormData({
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        email: user?.email || '',
        phone: '',
        department: 'System Administration',
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await profilesApi.updateSystemAdminProfile(formData);
      setSuccess(t('admin:systemAdminProfile.updateSuccess'));
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError(t('admin:systemAdminProfile.updateError'));
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoaderCircle className="animate-spin" size={32} />
      </div>
    );
  }

  const initials = `${formData.firstName?.[0] ?? ''}${formData.lastName?.[0] ?? ''}` || 'SA';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('admin:systemAdminProfile.title')}</h1>
          <p className="mt-1 text-secondary-500">{t('admin:systemAdminProfile.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge-success inline-flex items-center gap-2">
            <BadgeCheck size={16} />
            {t('admin:systemAdminProfile.badge')}
          </span>
        </div>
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Sidebar */}
        <div className="xl:col-span-1">
          <div className="card overflow-hidden">
            <div className="bg-linear-to-r from-purple-600 to-indigo-600 px-6 py-8 text-white">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/15 text-2xl font-bold">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-semibold">
                    {formData.firstName} {formData.lastName}
                  </h2>
                  <p className="mt-1 truncate text-sm text-purple-100">{formData.email}</p>
                  <p className="mt-2 text-sm text-purple-100">{formData.department}</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-3 rounded-2xl border border-slate-100 p-4">
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Mail size={16} />
                  <span className="truncate">{formData.email}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Phone size={16} />
                  <span>{formData.phone || t('admin:systemAdminProfile.noPhone')}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Building2 size={16} />
                  <span>{formData.department}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Shield size={16} className="text-purple-600" />
                  <p className="text-sm font-semibold text-slate-900">{t('admin:systemAdminProfile.permissionsLabel')}</p>
                </div>
                <p className="text-sm text-slate-600">{t('admin:systemAdminProfile.permissionsDescription')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="xl:col-span-2">
          <form onSubmit={handleSubmit} className="card p-6">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-secondary-900">{t('admin:systemAdminProfile.form.title')}</h2>
                <p className="text-sm text-secondary-500">{t('admin:systemAdminProfile.form.subtitle')}</p>
              </div>
              <Button variant="primary" type="submit" disabled={saving} className="inline-flex items-center gap-2 self-start">
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? t('admin:systemAdminProfile.form.saving') : t('admin:systemAdminProfile.form.save')}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label htmlFor="sysadmin-first-name" className="mb-2 block text-sm font-medium text-slate-700">{t('admin:systemAdminProfile.form.firstName')}</label>
                <input
                  id="sysadmin-first-name"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
                  placeholder={t('admin:systemAdminProfile.form.firstNamePlaceholder')}
                  required
                />
              </div>
              <div>
                <label htmlFor="sysadmin-last-name" className="mb-2 block text-sm font-medium text-slate-700">{t('admin:systemAdminProfile.form.lastName')}</label>
                <input
                  id="sysadmin-last-name"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
                  placeholder={t('admin:systemAdminProfile.form.lastNamePlaceholder')}
                  required
                />
              </div>
              <div>
                <label htmlFor="sysadmin-email" className="mb-2 block text-sm font-medium text-slate-700">{t('admin:systemAdminProfile.form.email')}</label>
                <input
                  id="sysadmin-email"
                  value={formData.email}
                  disabled
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500"
                />
              </div>
              <div>
                <label htmlFor="sysadmin-phone" className="mb-2 block text-sm font-medium text-slate-700">{t('admin:systemAdminProfile.form.phone')}</label>
                <input
                  id="sysadmin-phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
                  placeholder={t('admin:systemAdminProfile.form.phonePlaceholder')}
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="sysadmin-department" className="mb-2 block text-sm font-medium text-slate-700">{t('admin:systemAdminProfile.form.department')}</label>
                <input
                  id="sysadmin-department"
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
                  placeholder={t('admin:systemAdminProfile.form.departmentPlaceholder')}
                />
              </div>
            </div>
          </form>

          {/* Profile Summary Card */}
          <div className="mt-6 card p-6 bg-linear-to-br from-[#0f172a] to-[#1e293b] text-white">
            <div className="flex items-center gap-3 mb-4">
              <div className="rounded-2xl bg-white/10 p-3 text-purple-300">
                <UserCircle2 size={20} />
              </div>
              <div>
                <h3 className="text-lg font-semibold">{t('admin:systemAdminProfile.summary.title')}</h3>
                <p className="text-sm text-[#cbd5e1]">{t('admin:systemAdminProfile.summary.subtitle')}</p>
              </div>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#cbd5e1]">{t('admin:systemAdminProfile.summary.accountType')}</span>
                <span className="text-purple-300">{t('admin:systemAdminProfile.badge')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#cbd5e1]">{t('admin:systemAdminProfile.permissionsLabel')}</span>
                <span className="text-green-400">{t('admin:systemAdminProfile.summary.fullAccess')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#cbd5e1]">{t('admin:systemAdminProfile.summary.profileStatus')}</span>
                <span className="text-blue-300">{t('admin:userManagement.active')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default SystemAdminProfile;
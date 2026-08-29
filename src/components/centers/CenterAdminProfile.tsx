import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../hooks/useAuth';
import AccountDeletionSection from '../common/AccountDeletionSection';
import api from '../../api/axios';
import { Save, Building2, Mail, Phone, Globe, LoaderCircle, BadgeCheck, ShieldCheck, UserCircle2, CreditCard, FileText, Landmark, Hash } from 'lucide-react';
import Button from '../common/Button';

interface CenterProfile {
  id: string;
  name: string;
  licenseNumber: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  description?: string;
  accountNumber?: string;
  bankName?: string;
  iban?: string;
  isVerified: boolean;
  logo?: string;
  admin: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    position?: string;
  };
}

/** Profile editor for a medical center admin: center details (name, contact, bank info for payouts) plus the admin's own personal info, and an embedded {@link AccountDeletionSection}. */
const CenterAdminProfile: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<CenterProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    adminPhone: '',
    position: '',
    centerName: '',
    centerAddress: '',
    centerPhone: '',
    centerEmail: '',
    centerWebsite: '',
    centerLicenseNumber: '',
    centerDescription: '',
    centerAccountNumber: '',
    centerBankName: '',
    centerIban: '',
  });

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get('/centers/my-center');
      const centerData = response.data?.data || response.data;

      setProfile(centerData);
      setFormData({
        firstName: centerData.admin?.firstName || user?.firstName || '',
        lastName: centerData.admin?.lastName || user?.lastName || '',
        adminPhone: centerData.admin?.phone || '',
        position: centerData.admin?.position || 'Administrator',
        centerName: centerData.name || '',
        centerAddress: centerData.address || '',
        centerPhone: centerData.phone || '',
        centerEmail: centerData.email || '',
        centerWebsite: centerData.website || '',
        centerLicenseNumber: centerData.licenseNumber || '',
        centerDescription: centerData.description || '',
        centerAccountNumber: centerData.accountNumber || '',
        centerBankName: centerData.bankName || '',
        centerIban: centerData.iban || '',
      });
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      setError('Failed to load profile. Please refresh the page.');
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
      await Promise.all([
        api.patch(`/centers/${profile?.id}`, {
          name: formData.centerName,
          address: formData.centerAddress,
          phone: formData.centerPhone,
          website: formData.centerWebsite,
          description: formData.centerDescription,
          accountNumber: formData.centerAccountNumber,
          bankName: formData.centerBankName,
          iban: formData.centerIban,
        }),
        api.patch('/users/me', {
          firstName: formData.firstName,
          lastName: formData.lastName,
          phone: formData.adminPhone,
          position: formData.position,
        }),
      ]);
      setSuccess('Profile updated successfully');
      await fetchProfile();
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError('Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoaderCircle className="animate-spin" size={32} />
      </div>
    );
  }

  const initials = `${formData.firstName?.[0] ?? ''}${formData.lastName?.[0] ?? ''}` || 'CA';

  const completeness = [
    formData.firstName,
    formData.lastName,
    formData.adminPhone,
    formData.centerName,
    formData.centerAddress,
    formData.centerPhone,
    formData.centerDescription,
    formData.centerAccountNumber,
  ].filter(Boolean).length * 12.5;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">Center Admin Profile</h1>
          <p className="mt-1 text-secondary-500">Manage your personal and center information</p>
        </div>
        <div className="flex items-center gap-2">
          {profile?.isVerified ? (
            <span className="badge-success inline-flex items-center gap-2">
              <BadgeCheck size={16} />
              Verified Center
            </span>
          ) : (
            <span className="badge-warning inline-flex items-center gap-2">
              <ShieldCheck size={16} />
              Pending Verification
            </span>
          )}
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
            <div className="bg-linear-to-r from-blue-600 to-blue-800 px-6 py-8 text-white">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/15 text-2xl font-bold">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-semibold">
                    {formData.firstName} {formData.lastName}
                  </h2>
                  <p className="mt-1 truncate text-sm text-white/70">{profile?.email || user?.email}</p>
                  <p className="mt-2 text-sm text-white/70">{formData.position}</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-3 rounded-2xl border border-slate-100 p-4">
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Mail size={16} />
                  <span className="truncate">{profile?.email || user?.email}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Phone size={16} />
                  <span>{formData.adminPhone || 'No phone number added'}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Building2 size={16} />
                  <span>{formData.position}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck size={16} className="text-blue-600" />
                  <p className="text-sm font-semibold text-slate-900">Center Status</p>
                </div>
                <p className="text-sm text-slate-600">
                  {profile?.isVerified
                    ? 'Your center is verified and fully operational.'
                    : 'Your center is pending verification. Complete your profile to expedite approval.'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-slate-900">Profile completeness</p>
                  <span className="text-sm font-medium text-blue-600">{completeness}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200">
                  <div
                    className="h-2 rounded-full bg-blue-500 transition-all"
                    style={{ width: `${completeness}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="xl:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-blue-100 rounded-xl">
                  <Building2 className="text-blue-600" size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-secondary-900">Center Information</h2>
                  <p className="text-sm text-secondary-500">Update your medical center details</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label htmlFor="centerName" className="block text-sm font-medium text-secondary-700 mb-1">Center Name</label>
                  <input
                    id="centerName"
                    name="centerName"
                    value={formData.centerName}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter center name"
                  />
                </div>
                <div>
                  <label htmlFor="centerLicenseNumber" className="block text-sm font-medium text-secondary-700 mb-1">License Number</label>
                  <input
                    id="centerLicenseNumber"
                    name="centerLicenseNumber"
                    value={formData.centerLicenseNumber}
                    disabled
                    aria-describedby="centerLicenseNumber-hint"
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl bg-slate-50 text-slate-500"
                  />
                  <p id="centerLicenseNumber-hint" className="text-xs text-secondary-400 mt-1">License number cannot be changed</p>
                </div>
                <div>
                  <label htmlFor="centerPhone" className="block text-sm font-medium text-secondary-700 mb-1">Phone</label>
                  <input
                    id="centerPhone"
                    name="centerPhone"
                    value={formData.centerPhone}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter phone number"
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="centerAddress" className="block text-sm font-medium text-secondary-700 mb-1">Address</label>
                  <input
                    id="centerAddress"
                    name="centerAddress"
                    value={formData.centerAddress}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter address"
                  />
                </div>
                <div>
                  <label htmlFor="centerWebsite" className="block text-sm font-medium text-secondary-700 mb-1">
                    <Globe size={14} className="inline mr-1" />
                    Website
                  </label>
                  <input
                    id="centerWebsite"
                    name="centerWebsite"
                    value={formData.centerWebsite}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="https://yourcenter.com"
                  />
                </div>
                <div>
                  <label htmlFor="centerAccountNumber" className="block text-sm font-medium text-secondary-700 mb-1">
                    <CreditCard size={14} className="inline mr-1" />
                    Account Number
                  </label>
                  <input
                    id="centerAccountNumber"
                    name="centerAccountNumber"
                    value={formData.centerAccountNumber}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Bank account number for payments"
                  />
                </div>
                <div>
                  <label htmlFor="centerBankName" className="block text-sm font-medium text-secondary-700 mb-1">
                    <Landmark size={14} className="inline mr-1" />
                    Bank Name
                  </label>
                  <input
                    id="centerBankName"
                    name="centerBankName"
                    value={formData.centerBankName}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="e.g. Sudan Commerce Bank"
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="centerIban" className="block text-sm font-medium text-secondary-700 mb-1">
                    <Hash size={14} className="inline mr-1" />
                    IBAN
                  </label>
                  <input
                    id="centerIban"
                    name="centerIban"
                    value={formData.centerIban}
                    onChange={(e) => setFormData({ ...formData, centerIban: e.target.value.toUpperCase() })}
                    aria-describedby="centerIban-hint"
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none font-mono tracking-wider"
                    placeholder="SD00 0000 0000 0000 0000 0000"
                  />
                  <p id="centerIban-hint" className="text-xs text-secondary-400 mt-1">International Bank Account Number</p>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="centerDescription" className="block text-sm font-medium text-secondary-700 mb-1">
                    <FileText size={14} className="inline mr-1" />
                    Center Description
                  </label>
                  <textarea
                    id="centerDescription"
                    name="centerDescription"
                    value={formData.centerDescription}
                    onChange={handleChange}
                    rows={3}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
                    placeholder="Brief description of your medical center, services, and specialties"
                  />
                </div>
              </div>
            </div>

            <div className="card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-purple-100 rounded-xl">
                  <UserCircle2 className="text-purple-600" size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-secondary-900">Personal Information</h2>
                  <p className="text-sm text-secondary-500">Update your personal details</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="adminFirstName" className="block text-sm font-medium text-secondary-700 mb-1">First Name</label>
                  <input
                    id="adminFirstName"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter first name"
                  />
                </div>
                <div>
                  <label htmlFor="adminLastName" className="block text-sm font-medium text-secondary-700 mb-1">Last Name</label>
                  <input
                    id="adminLastName"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter last name"
                  />
                </div>
                <div>
                  <label htmlFor="adminPhone" className="block text-sm font-medium text-secondary-700 mb-1">Phone</label>
                  <input
                    id="adminPhone"
                    name="adminPhone"
                    value={formData.adminPhone}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter phone number"
                  />
                </div>
                <div>
                  <label htmlFor="position" className="block text-sm font-medium text-secondary-700 mb-1">Position</label>
                  <input
                    id="position"
                    name="position"
                    value={formData.position}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    placeholder="Enter position"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="primary"
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 disabled:opacity-50"
              >
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
          <AccountDeletionSection />
        </div>
      </div>
    </motion.div>
  );
};

export default CenterAdminProfile;

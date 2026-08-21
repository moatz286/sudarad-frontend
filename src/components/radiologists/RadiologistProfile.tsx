import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import AccountDeletionSection from '../common/AccountDeletionSection';
import {
  Award,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CreditCard,
  FileBadge2,
  LoaderCircle,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCircle2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../hooks/useAuth';
import * as radiologistsApi from '../../api/radiologists';
import { getErrorMessage } from '../../lib/utils';
import type { RadiologistProfileData, UpdateRadiologistProfilePayload } from '../../types';
import Button from '../common/Button';

const specializationOptions = [
  'NEURORADIOLOGY',
  'MSK',
  'CHEST',
  'CARDIAC',
  'ABDOMINAL',
  'PELVIC',
  'PEDIATRIC',
  'HEAD_AND_NECK',
  'BREAST',
  'VASCULAR',
  'NUCLEAR_MEDICINE',
  'EMERGENCY',
];

const workPreferenceOptions: Array<{ value: 'PER_CASE' | 'CONTRACTED'; label: string }> = [
  { value: 'PER_CASE', label: 'Per Case' },
  { value: 'CONTRACTED', label: 'Contracted' },
];

const formatList = (items: string[] = []) => items.filter(Boolean).join(', ');

const parseCommaSeparated = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const getInitials = (firstName?: string, lastName?: string, email?: string) =>
  `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.trim() || email?.[0]?.toUpperCase() || 'R';

const isValidUrl = (val: unknown): val is string =>
  typeof val === 'string' && val.startsWith('http');

type RawRadiologistProfile = Partial<RadiologistProfileData> & {
  user?: { firstName?: string; lastName?: string; email?: string; phone?: string; title?: string };
  profileImage?: string;
};

const normalizeProfile = (raw: RawRadiologistProfile): RadiologistProfileData => ({
  ...raw,
  role: 'RADIOLOGIST',
  firstName: raw.firstName || raw.user?.firstName || '',
  lastName: raw.lastName || raw.user?.lastName || '',
  email: raw.email || raw.user?.email || '',
  phone: raw.phone || raw.user?.phone || '',
  title: raw.title || raw.user?.title || '',
  licenseNumber: raw.licenseNumber || '',
  specialization: raw.specialization || [],
  workPreference: raw.workPreference || 'PER_CASE',
  specialInterests: raw.specialInterests || [],
  certificate: isValidUrl(raw.certificate) ? raw.certificate : undefined,
  avatarUrl: isValidUrl(raw.avatarUrl) ? raw.avatarUrl : (isValidUrl(raw.profileImage) ? raw.profileImage : undefined),
});

const RadiologistProfile: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<RadiologistProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<UpdateRadiologistProfilePayload & { specialInterestsInput: string }>({
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      title: '',
      licenseNumber: '',
      nationalId: '',
      specialization: [],
      workPreference: 'PER_CASE',
      specialInterests: [],
      specialInterestsInput: '',
      bio: '',
      avatarUrl: '',
      signatureUrl: '',
      accountNumber: '',
    },
  });

  const selectedSpecializations = watch('specialization') || [];

  const applyProfile = useCallback((raw: RawRadiologistProfile) => {
    const data = normalizeProfile(raw);
    setProfile(data);
    reset({
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone || '',
      title: data.title || '',
      licenseNumber: data.licenseNumber || '',
      nationalId: data.nationalId || '',
      specialization: data.specialization || [],
      workPreference: data.workPreference || 'PER_CASE',
      specialInterests: data.specialInterests || [],
      specialInterestsInput: formatList(data.specialInterests),
      bio: data.bio || '',
      avatarUrl: data.avatarUrl || '',
      signatureUrl: data.signatureUrl || '',
      accountNumber: data.accountNumber || '',
    });
  }, [reset]);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const raw = await radiologistsApi.getMyProfile();
      applyProfile(raw);
    } catch (fetchError) {
      console.error('Failed to fetch radiologist profile:', fetchError);
      setError(getErrorMessage(fetchError, 'Failed to load profile data.'));
    } finally {
      setLoading(false);
    }
  }, [applyProfile]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const onSubmit = async (data: UpdateRadiologistProfilePayload & { specialInterestsInput: string }) => {
    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const avatarUrl = data.avatarUrl?.trim();
      const signatureUrl = data.signatureUrl?.trim();

      const payload: UpdateRadiologistProfilePayload = {
        firstName: data.firstName?.trim(),
        lastName: data.lastName?.trim(),
        phone: data.phone?.trim(),
        title: data.title?.trim(),
        licenseNumber: data.licenseNumber?.trim(),
        nationalId: data.nationalId?.trim() || undefined,
        specialization: data.specialization || [],
        workPreference: data.workPreference,
        specialInterests: parseCommaSeparated(data.specialInterestsInput || ''),
        bio: data.bio?.trim(),
        accountNumber: data.accountNumber?.trim(),
        // Only include URL fields when they have a value — backend validates them as URLs
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(signatureUrl ? { signatureUrl } : {}),
      };

      const updated = await radiologistsApi.updateProfile(payload);
      applyProfile(updated);
      setSuccess('Profile updated successfully.');
    } catch (submitError) {
      console.error('Failed to update radiologist profile:', submitError);
      setError(getErrorMessage(submitError, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCertificateUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setUploading(true);
      setError('');
      setSuccess('');
      await radiologistsApi.uploadCertificate(file);
      setSuccess('Certificate uploaded successfully.');
      await fetchProfile();
    } catch (uploadError) {
      console.error('Certificate upload failed:', uploadError);
      setError(getErrorMessage(uploadError, 'Failed to upload certificate.'));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const profileHighlights = useMemo(
    () => [
      {
        label: 'Verification',
        value: profile?.isVerified ? 'Verified' : 'Pending review',
        tone: profile?.isVerified ? 'badge-success' : 'badge-warning',
        icon: profile?.isVerified ? BadgeCheck : ShieldCheck,
      },
      {
        label: 'Tier',
        value: profile?.tier || 'General',
        tone: 'badge-info',
        icon: Award,
      },
      {
        label: 'Reviews',
        value: `${profile?.totalReviews ?? 0} total`,
        tone: 'badge-info',
        icon: Sparkles,
      },
      {
        label: 'Rating',
        value: profile?.rating ? `${profile.rating.toFixed(1)}/5` : 'Not rated yet',
        tone: profile?.rating ? 'badge-success' : 'badge-warning',
        icon: Stethoscope,
      },
    ],
    [profile]
  );

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600">
          <LoaderCircle className="animate-spin" size={22} />
          <span className="text-sm font-medium">Loading profile...</span>
        </div>
      </div>
    );
  }

  const initials = getInitials(profile?.firstName || user?.firstName, profile?.lastName || user?.lastName, profile?.email || user?.email);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">Radiologist Profile</h1>
          <p className="mt-1 text-secondary-500">Manage credentials, preferences, and profile presentation.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="badge-info inline-flex items-center gap-2">
            <Stethoscope size={16} />
            {profile?.workPreference === 'CONTRACTED' ? 'Contracted workflow' : 'Per-case workflow'}
          </span>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      {success ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{success}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-1">
          <div className="card overflow-hidden p-0">
            <div className="bg-linear-to-r from-blue-600 via-blue-800 to-slate-900 px-6 py-8 text-white">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/15 text-2xl font-bold">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-semibold">
                    {[profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'Radiologist'}
                  </h2>
                  <p className="mt-1 truncate text-sm text-blue-100">{profile?.email || user?.email}</p>
                  <p className="mt-2 text-sm text-blue-100">{profile?.title || 'Consultant Radiologist'}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
                {profileHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                      <div className="mb-2 flex items-center gap-2 text-slate-500">
                        <Icon size={16} />
                        <span className="text-xs font-medium uppercase tracking-wide">{item.label}</span>
                      </div>
                      <span className={item.tone}>{item.value}</span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3 rounded-2xl border border-slate-100 p-4">
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Mail size={16} />
                  <span className="truncate">{profile?.email || user?.email || 'No email provided'}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Phone size={16} />
                  <span>{profile?.phone || 'No phone number added'}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <FileBadge2 size={16} />
                  <span>License: {profile?.licenseNumber || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <BriefcaseBusiness size={16} />
                  <span>{profile?.workPreference === 'CONTRACTED' ? 'Contracted coverage' : 'Per-case assignments'}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Credential files</p>
                <p className="mt-1 text-sm text-slate-500">
                  {profile?.certificate
                    ? 'Certificate is on file. Upload a new file to replace it.'
                    : 'Upload your credential certificate for verification.'}
                </p>
                {profile?.certificate && (
                  <a
                    href={profile.certificate}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline"
                  >
                    <FileBadge2 size={12} />
                    View current certificate
                  </a>
                )}
                <label className="btn-secondary mt-3 inline-flex cursor-pointer items-center gap-2">
                  {uploading ? <LoaderCircle className="animate-spin" size={16} /> : <FileBadge2 size={16} />}
                  {uploading ? 'Uploading...' : profile?.certificate ? 'Replace Certificate' : 'Upload Certificate'}
                  <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png" onChange={handleCertificateUpload} />
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-2">
          <form onSubmit={handleSubmit(onSubmit)} className="card p-6">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-secondary-900">Professional information</h2>
                <p className="text-sm text-secondary-500">Keep your public-facing identity and reporting preferences up to date.</p>
              </div>
              <Button variant="primary" type="submit" disabled={saving} className="inline-flex items-center gap-2 self-start">
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="radiologist-first-name" className="mb-2 block text-sm font-medium text-slate-700">First Name</label>
                <input
                  id="radiologist-first-name"
                  {...register('firstName', { required: 'First name is required' })}
                  aria-describedby={errors.firstName ? 'radiologist-first-name-error' : undefined}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Enter first name"
                />
                {errors.firstName ? <p id="radiologist-first-name-error" className="mt-1 text-sm text-red-600">{errors.firstName.message}</p> : null}
              </div>

              <div>
                <label htmlFor="radiologist-last-name" className="mb-2 block text-sm font-medium text-slate-700">Last Name</label>
                <input
                  id="radiologist-last-name"
                  {...register('lastName', { required: 'Last name is required' })}
                  aria-describedby={errors.lastName ? 'radiologist-last-name-error' : undefined}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Enter last name"
                />
                {errors.lastName ? <p id="radiologist-last-name-error" className="mt-1 text-sm text-red-600">{errors.lastName.message}</p> : null}
              </div>

              <div>
                <label htmlFor="radiologist-title" className="mb-2 block text-sm font-medium text-slate-700">Professional Title</label>
                <input
                  id="radiologist-title"
                  {...register('title')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Consultant Radiologist"
                />
              </div>

              <div>
                <label htmlFor="radiologist-phone" className="mb-2 block text-sm font-medium text-slate-700">Phone Number</label>
                <input
                  id="radiologist-phone"
                  {...register('phone')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="+20 100 000 0000"
                />
              </div>

              <div>
                <label htmlFor="radiologist-email" className="mb-2 block text-sm font-medium text-slate-700">Email Address</label>
                <input
                  id="radiologist-email"
                  value={profile?.email || user?.email || ''}
                  disabled
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="radiologist-license-number" className="mb-2 block text-sm font-medium text-slate-700">License Number</label>
                <input
                  id="radiologist-license-number"
                  {...register('licenseNumber', { required: 'License number is required' })}
                  aria-describedby={errors.licenseNumber ? 'radiologist-license-number-error' : undefined}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="License number"
                />
                {errors.licenseNumber ? <p id="radiologist-license-number-error" className="mt-1 text-sm text-red-600">{errors.licenseNumber.message}</p> : null}
              </div>

              <div>
                <label htmlFor="radiologist-national-id" className="mb-2 block text-sm font-medium text-slate-700">National ID</label>
                <input
                  id="radiologist-national-id"
                  {...register('nationalId')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="National ID number"
                />
              </div>

              <div>
                <label htmlFor="radiologist-work-preference" className="mb-2 block text-sm font-medium text-slate-700">Work Preference</label>
                <select
                  id="radiologist-work-preference"
                  {...register('workPreference')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                >
                  {workPreferenceOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="radiologist-avatar-url" className="mb-2 block text-sm font-medium text-slate-700">Avatar URL</label>
                <input
                  id="radiologist-avatar-url"
                  {...register('avatarUrl')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="https://..."
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">Specializations</label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {specializationOptions.map((option) => {
                    const checked = selectedSpecializations.includes(option);

                    return (
                      <label
                        key={option}
                        className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                          checked
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          value={option}
                          checked={checked}
                          onChange={(event) => {
                            const nextValues = event.target.checked
                              ? [...selectedSpecializations, option]
                              : selectedSpecializations.filter((item) => item !== option);

                            setValue('specialization', nextValues, { shouldDirty: true });
                          }}
                        />
                        <span>{option.replaceAll('_', ' ')}</span>
                      </label>
                    );
                  })}
                </div>
                {selectedSpecializations.length === 0 ? (
                  <p className="mt-2 text-sm text-amber-600">Select at least one specialization.</p>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-special-interests" className="mb-2 block text-sm font-medium text-slate-700">Special Interests</label>
                <input
                  id="radiologist-special-interests"
                  {...register('specialInterestsInput')}
                  aria-describedby="radiologist-special-interests-hint"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Brain tumors, trauma, stroke imaging"
                />
                <p id="radiologist-special-interests-hint" className="mt-1 text-xs text-slate-500">Separate topics with commas.</p>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-bio" className="mb-2 block text-sm font-medium text-slate-700">Bio</label>
                <textarea
                  id="radiologist-bio"
                  {...register('bio')}
                  rows={5}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Share your expertise, reporting interests, and turnaround strengths."
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-signature-url" className="mb-2 block text-sm font-medium text-slate-700">Signature URL</label>
                <input
                  id="radiologist-signature-url"
                  {...register('signatureUrl')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="https://..."
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-account-number" className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <CreditCard size={14} />
                  Account Number
                </label>
                <input
                  id="radiologist-account-number"
                  {...register('accountNumber')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Bank account number for receiving payments"
                />
              </div>
            </div>
          </form>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-2xl bg-blue-50 p-3 text-blue-600">
                  <UserCircle2 size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-secondary-900">Profile Summary</h3>
                  <p className="text-sm text-secondary-500">Quick overview of your account data.</p>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <dt className="text-slate-500">Specializations</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {profile?.specialization?.length ? profile.specialization.join(', ') : 'Not set'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <dt className="text-slate-500">Special Interests</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {profile?.specialInterests?.length ? profile.specialInterests.join(', ') : 'Not set'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-slate-500">Bio Status</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {profile?.bio ? 'Completed' : 'Awaiting summary'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="card p-6 bg-linear-to-br from-[#0f172a] to-[#1e293b] text-white">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-2xl bg-white/10 p-3 text-blue-300">
                  <Building2 size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Reporting Readiness</h3>
                  <p className="text-sm text-[#cbd5e1]">Signals used to support case assignment quality.</p>
                </div>
              </div>
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#cbd5e1]">Verification</span>
                  <span className={profile?.isVerified ? 'text-green-400' : 'text-amber-400'}>
                    {profile?.isVerified ? 'Approved' : 'Pending'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#cbd5e1]">Certificate</span>
                  <span className={profile?.certificate ? 'text-green-400' : 'text-amber-400'}>
                    {profile?.certificate ? 'Uploaded' : 'Missing'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#cbd5e1]">Profile completeness</span>
                  <span className="text-blue-300">
                    {Math.round(
                      [
                        profile?.firstName,
                        profile?.lastName,
                        profile?.phone,
                        profile?.licenseNumber,
                        profile?.bio,
                        profile?.certificate,
                      ].filter(Boolean).length / 6 * 100
                    )}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AccountDeletionSection />
    </motion.div>
  );
};

export default RadiologistProfile;
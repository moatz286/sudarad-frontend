import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import AccountDeletionSection from '../common/AccountDeletionSection';
import CenterRoom from '../centers/CenterRoom';
import { centerRoomApi } from '../../api/centerRoom';
import type { RoomLeadCenter } from '../../api/centerRoom';
import {
  Award,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CreditCard,
  Wallet,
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
import PaymentOtpModal from '../common/PaymentOtpModal';
import { initiateWalletVerification } from '../../api/payments';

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

/** Renders a string array as a comma-separated display list, dropping empty entries. */
const formatList = (items: string[] = []) => items.filter(Boolean).join(', ');

/** Parses a comma-separated input field back into a trimmed, non-empty string array — the inverse of {@link formatList}. */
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
  reportableModalities: raw.reportableModalities || [],
  certificate: isValidUrl(raw.certificate) ? raw.certificate : undefined,
  avatarUrl: isValidUrl(raw.avatarUrl) ? raw.avatarUrl : (isValidUrl(raw.profileImage) ? raw.profileImage : undefined),
});

/**
 * Radiologist profile editor: personal/professional info, specialization
 * (multi-select from {@link specializationOptions}) and special interests
 * (free-text, comma-separated via {@link parseCommaSeparated}), and bank
 * details for payouts, plus an embedded {@link AccountDeletionSection}.
 */
const RadiologistProfile: React.FC = () => {
  const { t } = useTranslation(['profile', 'common']);
  const { user } = useAuth();
  const [profile, setProfile] = useState<RadiologistProfileData | null>(null);
  const [leadRooms, setLeadRooms] = useState<RoomLeadCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [verifyWalletOpen, setVerifyWalletOpen] = useState(false);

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
      bravoWalletId: '',
    },
  });

  const selectedSpecializations = watch('specialization') || [];
  const selectedModalities = watch('reportableModalities') || [];

  const workPreferenceOptions: Array<{ value: 'PER_CASE' | 'CONTRACTED'; label: string }> = useMemo(
    () => [
      { value: 'PER_CASE', label: t('profile:form.workPreferencePerCase') },
      { value: 'CONTRACTED', label: t('profile:form.workPreferenceContracted') },
    ],
    [t]
  );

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
      reportableModalities: data.reportableModalities || [],
      specialInterestsInput: formatList(data.specialInterests),
      bio: data.bio || '',
      avatarUrl: data.avatarUrl || '',
      signatureUrl: data.signatureUrl || '',
      accountNumber: data.accountNumber || '',
      bravoWalletId: data.bravoWalletId || '',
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
      setError(getErrorMessage(fetchError, t('profile:loadError')));
    } finally {
      setLoading(false);
    }
  }, [applyProfile, t]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (!profile?.id) {
      setLeadRooms([]);
      return;
    }
    let active = true;
    void centerRoomApi.getMyLeadRooms()
      .then((rooms) => { if (active) setLeadRooms(rooms); })
      .catch((fetchError) => console.error('Failed to fetch led rooms:', fetchError));
    return () => { active = false; };
  }, [profile?.id]);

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
        reportableModalities: data.reportableModalities || [],
        bio: data.bio?.trim(),
        accountNumber: data.accountNumber?.trim(),
        // Backend validates it as 8-15 digits, so an empty field is omitted rather than sent as ''
        bravoWalletId: data.bravoWalletId?.trim() || undefined,
        // Only include URL fields when they have a value — backend validates them as URLs
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(signatureUrl ? { signatureUrl } : {}),
      };

      const updated = await radiologistsApi.updateProfile(payload);
      applyProfile(updated);
      setSuccess(t('profile:updateSuccess'));
    } catch (submitError) {
      console.error('Failed to update radiologist profile:', submitError);
      setError(getErrorMessage(submitError, t('profile:updateError')));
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
      setSuccess(t('profile:certificateUploadSuccess'));
      await fetchProfile();
    } catch (uploadError) {
      console.error('Certificate upload failed:', uploadError);
      setError(getErrorMessage(uploadError, t('profile:certificateUploadError')));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const profileHighlights = useMemo(
    () => [
      {
        label: t('profile:highlights.verification'),
        value: profile?.isVerified ? t('profile:highlights.verified') : t('profile:highlights.pendingReview'),
        tone: profile?.isVerified ? 'badge-success' : 'badge-warning',
        icon: profile?.isVerified ? BadgeCheck : ShieldCheck,
      },
      {
        label: t('profile:highlights.tier'),
        value: profile?.tier || t('profile:highlights.tierGeneral'),
        tone: 'badge-info',
        icon: Award,
      },
      {
        label: t('profile:highlights.reviews'),
        value: t('profile:highlights.reviewsTotal', { count: profile?.totalReviews ?? 0 }),
        tone: 'badge-info',
        icon: Sparkles,
      },
      {
        label: t('profile:highlights.rating'),
        value: profile?.rating ? t('profile:highlights.ratingValue', { rating: profile.rating.toFixed(1) }) : t('profile:highlights.notRated'),
        tone: profile?.rating ? 'badge-success' : 'badge-warning',
        icon: Stethoscope,
      },
    ],
    [profile, t]
  );

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600">
          <LoaderCircle className="animate-spin" size={22} />
          <span className="text-sm font-medium">{t('profile:loading')}</span>
        </div>
      </div>
    );
  }

  const initials = getInitials(profile?.firstName || user?.firstName, profile?.lastName || user?.lastName, profile?.email || user?.email);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('profile:header.title')}</h1>
          <p className="mt-1 text-secondary-500">{t('profile:header.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="badge-info inline-flex items-center gap-2">
            <Stethoscope size={16} />
            {profile?.workPreference === 'CONTRACTED' ? t('profile:header.contractedWorkflow') : t('profile:header.perCaseWorkflow')}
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
            <div className="bg-linear-to-r from-blue-600 via-blue-800 to-[#0f172a] px-6 py-8 text-white">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/15 text-2xl font-bold">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-semibold">
                    {[profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || t('profile:sidebar.defaultName')}
                  </h2>
                  <p className="mt-1 truncate text-sm text-white/70">{profile?.email || user?.email}</p>
                  <p className="mt-2 text-sm text-white/70">{profile?.title || t('profile:sidebar.defaultTitle')}</p>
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
                  <span className="truncate">{profile?.email || user?.email || t('profile:sidebar.noEmail')}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Phone size={16} />
                  <span>{profile?.phone || t('profile:sidebar.noPhone')}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <FileBadge2 size={16} />
                  <span>{t('profile:sidebar.licensePrefix')} {profile?.licenseNumber || t('profile:sidebar.licenseNotProvided')}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <BriefcaseBusiness size={16} />
                  <span>{profile?.workPreference === 'CONTRACTED' ? t('profile:sidebar.contractedCoverage') : t('profile:sidebar.perCaseAssignments')}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">{t('profile:sidebar.credentialFiles')}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {profile?.certificate
                    ? t('profile:sidebar.certificateOnFile')
                    : t('profile:sidebar.certificateMissing')}
                </p>
                {profile?.certificate && (
                  <a
                    href={profile.certificate}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline"
                  >
                    <FileBadge2 size={12} />
                    {t('profile:sidebar.viewCurrentCertificate')}
                  </a>
                )}
                <label className="btn-secondary mt-3 inline-flex cursor-pointer items-center gap-2">
                  {uploading ? <LoaderCircle className="animate-spin" size={16} /> : <FileBadge2 size={16} />}
                  {uploading ? t('profile:sidebar.uploading') : profile?.certificate ? t('profile:sidebar.replaceCertificate') : t('profile:sidebar.uploadCertificate')}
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
                <h2 className="text-xl font-semibold text-secondary-900">{t('profile:form.sectionTitle')}</h2>
                <p className="text-sm text-secondary-500">{t('profile:form.sectionSubtitle')}</p>
              </div>
              <Button variant="primary" type="submit" disabled={saving} className="inline-flex items-center gap-2 self-start">
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? t('profile:form.saving') : t('profile:form.saveChanges')}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="radiologist-first-name" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.firstName')}</label>
                <input
                  id="radiologist-first-name"
                  {...register('firstName', { required: t('profile:form.firstNameRequired') })}
                  aria-describedby={errors.firstName ? 'radiologist-first-name-error' : undefined}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.firstNamePlaceholder')}
                />
                {errors.firstName ? <p id="radiologist-first-name-error" className="mt-1 text-sm text-red-600">{errors.firstName.message}</p> : null}
              </div>

              <div>
                <label htmlFor="radiologist-last-name" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.lastName')}</label>
                <input
                  id="radiologist-last-name"
                  {...register('lastName', { required: t('profile:form.lastNameRequired') })}
                  aria-describedby={errors.lastName ? 'radiologist-last-name-error' : undefined}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.lastNamePlaceholder')}
                />
                {errors.lastName ? <p id="radiologist-last-name-error" className="mt-1 text-sm text-red-600">{errors.lastName.message}</p> : null}
              </div>

              <div>
                <label htmlFor="radiologist-title" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.title')}</label>
                <input
                  id="radiologist-title"
                  {...register('title')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.titlePlaceholder')}
                />
              </div>

              <div>
                <label htmlFor="radiologist-phone" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.phone')}</label>
                <input
                  id="radiologist-phone"
                  {...register('phone')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.phonePlaceholder')}
                />
              </div>

              <div>
                <label htmlFor="radiologist-email" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.email')}</label>
                <input
                  id="radiologist-email"
                  value={profile?.email || user?.email || ''}
                  disabled
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="radiologist-license-number" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.licenseNumber')}</label>
                <input
                  id="radiologist-license-number"
                  {...register('licenseNumber', { required: t('profile:form.licenseNumberRequired') })}
                  aria-describedby={errors.licenseNumber ? 'radiologist-license-number-error' : undefined}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.licenseNumberPlaceholder')}
                />
                {errors.licenseNumber ? <p id="radiologist-license-number-error" className="mt-1 text-sm text-red-600">{errors.licenseNumber.message}</p> : null}
              </div>

              <div>
                <label htmlFor="radiologist-national-id" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.nationalId')}</label>
                <input
                  id="radiologist-national-id"
                  {...register('nationalId')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.nationalIdPlaceholder')}
                />
              </div>

              <div>
                <label htmlFor="radiologist-work-preference" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.workPreference')}</label>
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
                <label htmlFor="radiologist-avatar-url" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.avatarUrl')}</label>
                <input
                  id="radiologist-avatar-url"
                  {...register('avatarUrl')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.urlPlaceholder')}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.specializations')}</label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {specializationOptions.map((option) => {
                    const checked = selectedSpecializations.includes(option);

                    return (
                      <label
                        key={option}
                        className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                          checked
                            ? 'border-blue-200 bg-blue-50 text-blue-300'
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
                  <p className="mt-2 text-sm text-amber-600">{t('profile:form.specializationsRequired')}</p>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <p className="mb-1 text-sm font-medium text-slate-700">{t('profile:form.reportableModalities')}</p>
                <p className="mb-2 text-xs text-slate-500">{t('profile:form.reportableModalitiesHint')}</p>
                <div className="flex flex-wrap gap-2">
                  {(['CT', 'MRI', 'XRAY', 'FLUOROSCOPY'] as const).map((modality) => {
                    const checked = selectedModalities.includes(modality);
                    return (
                      <label
                        key={modality}
                        className={`flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm ${
                          checked ? 'border-blue-200 bg-blue-50 text-blue-300' : 'border-slate-200 bg-slate-100 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => setValue(
                            'reportableModalities',
                            event.target.checked
                              ? [...selectedModalities, modality]
                              : selectedModalities.filter((item) => item !== modality),
                            { shouldDirty: true },
                          )}
                        />
                        <span>{t(`profile:form.modality.${modality}`)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-special-interests" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.specialInterests')}</label>
                <input
                  id="radiologist-special-interests"
                  {...register('specialInterestsInput')}
                  aria-describedby="radiologist-special-interests-hint"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.specialInterestsPlaceholder')}
                />
                <p id="radiologist-special-interests-hint" className="mt-1 text-xs text-slate-500">{t('profile:form.specialInterestsHint')}</p>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-bio" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.bio')}</label>
                <textarea
                  id="radiologist-bio"
                  {...register('bio')}
                  rows={5}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.bioPlaceholder')}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-signature-url" className="mb-2 block text-sm font-medium text-slate-700">{t('profile:form.signatureUrl')}</label>
                <input
                  id="radiologist-signature-url"
                  {...register('signatureUrl')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.urlPlaceholder')}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-account-number" className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <CreditCard size={14} />
                  {t('profile:form.accountNumber')}
                </label>
                <input
                  id="radiologist-account-number"
                  {...register('accountNumber')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.accountNumberPlaceholder')}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="radiologist-bravo-wallet" className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Wallet size={14} />
                  {t('profile:form.bravoWalletId')}
                </label>
                <input
                  id="radiologist-bravo-wallet"
                  inputMode="numeric"
                  {...register('bravoWalletId', { pattern: { value: /^\d{8,15}$/, message: t('profile:form.bravoWalletIdInvalid') } })}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder={t('profile:form.bravoWalletIdPlaceholder')}
                />
                {errors.bravoWalletId && <p className="mt-1 text-xs text-rose-600">{errors.bravoWalletId.message}</p>}
                {(() => {
                  const typed = (watch('bravoWalletId') || '').trim();
                  const saved = profile?.bravoWalletId || '';
                  if (!typed) return null;
                  if (typed !== saved) return <p className="mt-1 text-xs text-slate-500">{t('profile:form.walletSaveFirst')}</p>;
                  return profile?.bravoWalletVerifiedAt ? (
                    <p className="mt-1 text-xs font-medium text-emerald-700">✓ {t('profile:form.walletVerified')}</p>
                  ) : (
                    <div className="mt-2 flex items-center gap-3">
                      <span className="text-xs font-medium text-amber-700">{t('profile:form.walletNotVerified')}</span>
                      <Button type="button" variant="secondary" size="sm" onClick={() => setVerifyWalletOpen(true)}>
                        {t('profile:form.walletVerifyButton')}
                      </Button>
                    </div>
                  );
                })()}
              </div>
            </div>
          </form>
          <PaymentOtpModal
            open={verifyWalletOpen}
            onClose={() => setVerifyWalletOpen(false)}
            title={t('profile:form.walletVerifyTitle')}
            amountLabel={t('profile:form.walletVerifyBody')}
            askAccount={false}
            onInitiate={() => initiateWalletVerification()}
            onSuccess={() => setProfile((prev) => (prev ? { ...prev, bravoWalletVerifiedAt: new Date().toISOString() } : prev))}
          />

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-2xl bg-blue-50 p-3 text-blue-600">
                  <UserCircle2 size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-secondary-900">{t('profile:summary.title')}</h3>
                  <p className="text-sm text-secondary-500">{t('profile:summary.subtitle')}</p>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <dt className="text-slate-500">{t('profile:summary.specializations')}</dt>
                  <dd className="text-end font-medium text-slate-900">
                    {profile?.specialization?.length ? profile.specialization.join(', ') : t('profile:summary.notSet')}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <dt className="text-slate-500">{t('profile:summary.specialInterests')}</dt>
                  <dd className="text-end font-medium text-slate-900">
                    {profile?.specialInterests?.length ? profile.specialInterests.join(', ') : t('profile:summary.notSet')}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-slate-500">{t('profile:summary.bioStatus')}</dt>
                  <dd className="text-end font-medium text-slate-900">
                    {profile?.bio ? t('profile:summary.bioCompleted') : t('profile:summary.bioAwaiting')}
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
                  <h3 className="text-lg font-semibold">{t('profile:readiness.title')}</h3>
                  <p className="text-sm text-[#cbd5e1]">{t('profile:readiness.subtitle')}</p>
                </div>
              </div>
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#cbd5e1]">{t('profile:readiness.verification')}</span>
                  <span className={profile?.isVerified ? 'text-green-400' : 'text-amber-400'}>
                    {profile?.isVerified ? t('profile:readiness.approved') : t('profile:readiness.pending')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#cbd5e1]">{t('profile:readiness.certificate')}</span>
                  <span className={profile?.certificate ? 'text-green-400' : 'text-amber-400'}>
                    {profile?.certificate ? t('profile:readiness.uploaded') : t('profile:readiness.missing')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#cbd5e1]">{t('profile:readiness.completeness')}</span>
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

      {leadRooms.map((center) => (
        <CenterRoom
          key={center.id}
          centerId={center.id}
          canManage={false}
          isLead
          leadId={center.roomLeadRadiologistId}
          quota={center.contractedDailyQuota}
        />
      ))}

      <AccountDeletionSection />
    </motion.div>
  );
};

export default RadiologistProfile;
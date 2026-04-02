import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  LoaderCircle,
  Mail,
  Phone,
  Save,
  Shield,
  ShieldAlert,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import * as profilesApi from '../../api/profiles';
import { useAuth } from '../../contexts/AuthContext';
import type { SystemAdminProfile as SystemAdminProfileData, UpdateSystemAdminProfilePayload } from '../../types';

const formatPermissionLabel = (permission: string) =>
  permission
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const getInitials = (firstName?: string, lastName?: string, email?: string) =>
  `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.trim() || email?.[0]?.toUpperCase() || 'A';

const SystemAdminProfile: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<SystemAdminProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateSystemAdminProfilePayload>({
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      title: '',
      department: '',
      bio: '',
      avatarUrl: '',
      signatureUrl: '',
    },
  });

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await profilesApi.getSystemAdminProfile();
      setProfile(data);
      reset({
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        phone: data.phone || '',
        title: data.title || '',
        department: data.department || '',
        bio: data.bio || '',
        avatarUrl: data.avatarUrl || '',
        signatureUrl: data.signatureUrl || '',
      });
    } catch (fetchError: any) {
      console.error('Failed to fetch system admin profile:', fetchError);
      setError(fetchError?.response?.data?.message || 'Failed to load profile data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const onSubmit = async (data: UpdateSystemAdminProfilePayload) => {
    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const payload: UpdateSystemAdminProfilePayload = {
        firstName: data.firstName?.trim(),
        lastName: data.lastName?.trim(),
        phone: data.phone?.trim(),
        title: data.title?.trim(),
        department: data.department?.trim(),
        bio: data.bio?.trim(),
        avatarUrl: data.avatarUrl?.trim(),
        signatureUrl: data.signatureUrl?.trim(),
      };

      const updated = await profilesApi.updateSystemAdminProfile(payload);
      setProfile(updated);
      reset({
        firstName: updated.firstName || '',
        lastName: updated.lastName || '',
        phone: updated.phone || '',
        title: updated.title || '',
        department: updated.department || '',
        bio: updated.bio || '',
        avatarUrl: updated.avatarUrl || '',
        signatureUrl: updated.signatureUrl || '',
      });
      setSuccess('Profile updated successfully.');
    } catch (submitError: any) {
      console.error('Failed to update system admin profile:', submitError);
      setError(submitError?.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const profileHighlights = useMemo(
    () => [
      {
        label: 'Role',
        value: 'System Administrator',
        tone: 'badge-info',
        icon: Shield,
      },
      {
        label: 'Department',
        value: profile?.department || 'Platform Operations',
        tone: 'badge-success',
        icon: Building2,
      },
      {
        label: 'Permissions',
        value: `${profile?.permissions?.length ?? 0} assigned`,
        tone: profile?.permissions?.length ? 'badge-success' : 'badge-warning',
        icon: BadgeCheck,
      },
      {
        label: 'Account State',
        value: user?.isActive ? 'Active' : 'Restricted',
        tone: user?.isActive ? 'badge-success' : 'badge-error',
        icon: user?.isActive ? Sparkles : ShieldAlert,
      },
    ],
    [profile, user]
  );

  const profileCompleteness = useMemo(() => {
    const completedFields = [
      profile?.firstName,
      profile?.lastName,
      profile?.phone,
      profile?.title,
      profile?.department,
      profile?.bio,
    ].filter(Boolean).length;

    return Math.min(100, Math.round((completedFields / 6) * 100));
  }, [profile]);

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
          <h1 className="text-3xl font-bold text-secondary-900">System Admin Profile</h1>
          <p className="mt-1 text-secondary-500">Manage platform identity, administrative contacts, and oversight details.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="badge-info inline-flex items-center gap-2">
            <Shield size={16} />
            {profile?.department || 'Platform Operations'}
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
            <div className="bg-linear-to-r from-slate-900 via-indigo-700 to-blue-600 px-6 py-8 text-white">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/15 text-2xl font-bold">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-semibold">
                    {[profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'System Admin'}
                  </h2>
                  <p className="mt-1 truncate text-sm text-blue-100">{profile?.email || user?.email}</p>
                  <p className="mt-2 text-sm text-blue-100">{profile?.title || 'Administrator'}</p>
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
                  <BriefcaseBusiness size={16} />
                  <span>{profile?.department || 'Department not assigned'}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Shield size={16} />
                  <span>{profile?.title || 'Administrative title not set'}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Administrative scope</p>
                <p className="mt-1 text-sm text-slate-500">
                  {profile?.permissions?.length
                    ? 'Your current permissions reflect platform governance responsibilities.'
                    : 'No permissions were returned for this account yet.'}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(profile?.permissions?.length ? profile.permissions : ['PROFILE_ACCESS']).map((permission) => (
                    <span key={permission} className="badge-info">
                      {formatPermissionLabel(permission)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-2">
          <form onSubmit={handleSubmit(onSubmit)} className="card p-6">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-secondary-900">Administrative information</h2>
                <p className="text-sm text-secondary-500">Keep your profile aligned with internal operations and communication preferences.</p>
              </div>
              <button type="submit" disabled={saving} className="btn-primary inline-flex items-center gap-2 self-start">
                {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">First Name</label>
                <input
                  {...register('firstName', { required: 'First name is required' })}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Enter first name"
                />
                {errors.firstName ? <p className="mt-1 text-sm text-red-600">{errors.firstName.message}</p> : null}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Last Name</label>
                <input
                  {...register('lastName', { required: 'Last name is required' })}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Enter last name"
                />
                {errors.lastName ? <p className="mt-1 text-sm text-red-600">{errors.lastName.message}</p> : null}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Administrative Title</label>
                <input
                  {...register('title')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Chief Operations Administrator"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Phone Number</label>
                <input
                  {...register('phone')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="+20 100 000 0000"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Email Address</label>
                <input
                  value={profile?.email || user?.email || ''}
                  disabled
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Department</label>
                <input
                  {...register('department')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Platform Operations"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Avatar URL</label>
                <input
                  {...register('avatarUrl')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="https://..."
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Signature URL</label>
                <input
                  {...register('signatureUrl')}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="https://..."
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">Professional Bio</label>
                <textarea
                  {...register('bio')}
                  rows={5}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-hidden transition focus:border-blue-400"
                  placeholder="Summarize your operational focus, oversight responsibilities, and leadership scope."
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
                  <h3 className="text-lg font-semibold text-secondary-900">Permissions & Department</h3>
                  <p className="text-sm text-secondary-500">A quick operational summary of this administrator account.</p>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="text-right font-medium text-slate-900">{profile?.department || 'Not assigned'}</dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <dt className="text-slate-500">Title</dt>
                  <dd className="text-right font-medium text-slate-900">{profile?.title || 'Not set'}</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-slate-500">Permission Coverage</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {profile?.permissions?.length ? `${profile.permissions.length} permissions` : 'No permissions listed'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap gap-2">
                {(profile?.permissions || []).map((permission) => (
                  <span key={permission} className="badge-success">
                    {formatPermissionLabel(permission)}
                  </span>
                ))}
                {!profile?.permissions?.length ? <span className="badge-warning">Awaiting permission sync</span> : null}
              </div>
            </div>

            <div className="card bg-linear-to-br from-slate-900 to-slate-800 p-6 text-white">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-2xl bg-white/10 p-3 text-blue-300">
                  <Shield size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Account Status</h3>
                  <p className="text-sm text-slate-300">Readiness indicators for platform administration.</p>
                </div>
              </div>
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Account access</span>
                  <span className={user?.isActive ? 'text-green-400' : 'text-amber-400'}>
                    {user?.isActive ? 'Active' : 'Limited'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Directory profile</span>
                  <span className={profile?.bio ? 'text-green-400' : 'text-amber-400'}>
                    {profile?.bio ? 'Completed' : 'Needs summary'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Profile completeness</span>
                  <span className="text-blue-300">{profileCompleteness}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Permission readiness</span>
                  <span className={profile?.permissions?.length ? 'text-green-400' : 'text-amber-400'}>
                    {profile?.permissions?.length ? 'Configured' : 'Pending'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default SystemAdminProfile;
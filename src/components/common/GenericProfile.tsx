import React from 'react';
import { useTranslation } from 'react-i18next';
import { Mail, Calendar, ShieldCheck, ShieldOff, Clock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { formatDate } from '../../lib/formatters';
import type { UserRole } from '../../types';

const ROLE_LABEL_KEYS: Partial<Record<UserRole, string>> = {
  REGISTRAR: 'genericProfile.roles.registrar',
  ACCOUNTANT: 'genericProfile.roles.accountant',
  SUPPORT_AGENT: 'genericProfile.roles.supportAgent',
};

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}

const InfoRow: React.FC<InfoRowProps> = ({ icon, label, value }) => (
  <div className="flex items-center gap-3 py-3 border-b border-secondary-100 last:border-b-0">
    <div className="text-secondary-400">{icon}</div>
    <div className="min-w-0 flex-1">
      <p className="text-xs text-secondary-500">{label}</p>
      <p className="text-sm font-medium text-secondary-900 truncate">{value}</p>
    </div>
  </div>
);

/**
 * Read-only account overview for roles with no dedicated profile page or
 * editable-profile backend endpoint yet (REGISTRAR, ACCOUNTANT,
 * SUPPORT_AGENT) — previously these fell through `ProfileRoute`'s switch
 * to a `/login` redirect, bouncing an already-authenticated user out of
 * their own session just for visiting `/profile`. Shows only fields already
 * present on the auth context's `user` (from `/auth/me`), so it needs no new
 * backend support; unlike `RadiologistProfile`/`CenterAdminProfile`/
 * `SystemAdminProfile`, it has nothing to edit or save.
 */
const GenericProfile: React.FC = () => {
  const { t } = useTranslation('common');
  const { user } = useAuth();

  if (!user) return null;

  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() || '?';
  const roleLabel = t(ROLE_LABEL_KEYS[user.role] ?? 'genericProfile.roles.fallback');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="card flex items-center gap-4 p-6">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-blue-500 to-blue-800 text-xl font-semibold text-white">
          {initials}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-secondary-900">
            {`${user.firstName} ${user.lastName}`.trim() || user.email}
          </h1>
          <p className="text-sm text-secondary-500">{roleLabel}</p>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-secondary-500">
          {t('genericProfile.accountInfo')}
        </h2>
        <InfoRow icon={<Mail size={16} />} label={t('genericProfile.email')} value={user.email} />
        <InfoRow
          icon={user.isActive ? <ShieldCheck size={16} /> : <ShieldOff size={16} />}
          label={t('genericProfile.status')}
          value={t(user.isActive ? 'genericProfile.active' : 'genericProfile.inactive')}
        />
        <InfoRow icon={<Calendar size={16} />} label={t('genericProfile.memberSince')} value={formatDate(user.createdAt)} />
        {user.lastLogin && (
          <InfoRow icon={<Clock size={16} />} label={t('genericProfile.lastLogin')} value={formatDate(user.lastLogin)} />
        )}
      </div>
    </div>
  );
};

export default GenericProfile;

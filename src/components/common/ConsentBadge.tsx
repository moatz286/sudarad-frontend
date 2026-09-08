import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';

/** Shared "consent captured / missing" pill — was duplicated with identical
 *  markup and i18n keys in both PendingReleaseList.tsx (bulk release) and
 *  StudyDetails.tsx (single-study release panel). */
const ConsentBadge: React.FC<{ captured: boolean; className?: string }> = ({ captured, className }) => {
  const { t } = useTranslation('studies');
  return (
    <span
      className={cn(
        'rounded-full px-2.5 py-0.5 text-xs font-medium',
        captured ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600',
        className,
      )}
    >
      {captured ? t('details.consentCaptured') : t('details.consentMissing')}
    </span>
  );
};

export default ConsentBadge;

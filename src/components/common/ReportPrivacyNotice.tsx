import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Reminder shown wherever a radiologist writes report text: cases are shown by reference number only, and report text can later be read by others (e.g. in the teaching library), so it must not contain patient identifiers. */
const ReportPrivacyNotice: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t } = useTranslation('common');
  return (
    <div role="note" className={`flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-600 ${className}`}>
      <ShieldAlert size={16} className="mt-0.5 shrink-0" />
      <p>{t('reportPrivacy.notice')}</p>
    </div>
  );
};

export default ReportPrivacyNotice;

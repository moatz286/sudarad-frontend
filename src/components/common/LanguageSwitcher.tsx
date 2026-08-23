import React from 'react';
import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../hooks/useLanguage';
import { cn } from '../../lib/utils';

interface LanguageSwitcherProps {
  className?: string;
}

/**
 * Toggles between the two supported languages. A simple toggle (rather than
 * a dropdown) is intentional — there are only ever two options, so the
 * button's label is always "switch to the other language."
 */
const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ className }) => {
  const { t } = useTranslation('common');
  const { language, setLanguage } = useLanguage();
  const nextLanguage = language === 'en' ? 'ar' : 'en';

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={t('language.label')}
      title={t('language.label')}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors',
        className
      )}
    >
      <Globe size={14} />
      <span>{nextLanguage === 'ar' ? t('language.arabic') : t('language.english')}</span>
    </button>
  );
};

export default LanguageSwitcher;

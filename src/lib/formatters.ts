import { arSA, enUS } from 'date-fns/locale';
import i18n from '../i18n';

const localeFor = (language?: string) => {
  const lang = language ?? i18n.language;
  return lang === 'ar' ? 'ar-SD' : 'en-US';
};

// For date-fns `format()`, which takes a Locale object rather than a BCP-47 tag.
export const dateFnsLocale = (language?: string) =>
  (language ?? i18n.language) === 'ar' ? arSA : enUS;

export const formatDate = (date: string | Date, language?: string): string =>
  new Date(date).toLocaleDateString(localeFor(language), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

export const formatDateTime = (date: string | Date, language?: string): string =>
  new Date(date).toLocaleDateString(localeFor(language), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const formatDateLong = (date: string | Date, language?: string): string =>
  new Date(date).toLocaleDateString(localeFor(language), { dateStyle: 'long' });

// SDG has no widely-supported Intl currency symbol, so the literal "SDG"
// prefix (already used everywhere in this app) is kept explicit rather than
// relying on Intl's currency symbol resolution, which is inconsistent for
// SDG across locales/browsers. Only the numeric grouping/decimal formatting
// is made locale-aware.
export const formatCurrency = (amount: number, language?: string): string =>
  `SDG ${amount.toLocaleString(localeFor(language), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatNumber = (
  value: number,
  language?: string,
  options?: Intl.NumberFormatOptions
): string => value.toLocaleString(localeFor(language), options);

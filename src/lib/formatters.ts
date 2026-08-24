import { arSA, enUS } from 'date-fns/locale';
import i18n from '../i18n';

// The `-u-nu-latn` extension keeps digits as plain 0-9: 'ar-SD' alone makes
// Intl render Eastern Arabic-Indic numerals (٠١٢٣...), which would be the
// only place in the app using them — every other number on screen (counts,
// percentages passed straight through without going via these helpers)
// stays in Latin digits regardless of language.
const localeFor = (language?: string) => {
  const lang = language ?? i18n.language;
  return lang === 'ar' ? 'ar-SD-u-nu-latn' : 'en-US';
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

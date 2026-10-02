import { arSA, enUS } from 'date-fns/locale';
import i18n from '../i18n';
import { APP_TIME_ZONE } from './dateTime';

// The `-u-nu-latn` extension keeps digits as plain 0-9: 'ar-SD' alone makes
// Intl render Eastern Arabic-Indic numerals (٠١٢٣...), which would be the
// only place in the app using them — every other number on screen (counts,
// percentages passed straight through without going via these helpers)
// stays in Latin digits regardless of language.
const localeFor = (language?: string) => {
  const lang = language ?? i18n.language;
  return lang === 'ar' ? 'ar-SD-u-nu-latn' : 'en-US';
};

/** Resolves the date-fns `Locale` object matching the current (or given) language, for use with date-fns `format()`, which needs a `Locale` rather than a BCP-47 tag. */
export const dateFnsLocale = (language?: string) =>
  (language ?? i18n.language) === 'ar' ? arSA : enUS;

/** Formats a date as e.g. "Aug 28, 2026", localized to the given (or current) language. */
export const formatDate = (date: string | Date, language?: string): string =>
  new Date(date).toLocaleDateString(localeFor(language), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  });

/** Formats a date with time, e.g. "Aug 28, 2026, 03:45 PM", localized to the given (or current) language. */
export const formatDateTime = (date: string | Date, language?: string): string =>
  new Date(date).toLocaleDateString(localeFor(language), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: APP_TIME_ZONE,
  });

/** Formats a date in long form, e.g. "August 28, 2026", localized to the given (or current) language. */
export const formatDateLong = (date: string | Date, language?: string): string =>
  new Date(date).toLocaleDateString(localeFor(language), {
    dateStyle: 'long',
    timeZone: APP_TIME_ZONE,
  });

// SDG has no widely-supported Intl currency symbol, so the literal "SDG"
// prefix (already used everywhere in this app) is kept explicit rather than
// relying on Intl's currency symbol resolution, which is inconsistent for
// SDG across locales/browsers. Only the numeric grouping/decimal formatting
// is made locale-aware.
export const formatCurrency = (amount: number, language?: string): string =>
  `SDG ${amount.toLocaleString(localeFor(language), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Formats a plain number with locale-aware grouping/decimal separators (digits stay Latin regardless of language — see {@link localeFor}). */
export const formatNumber = (
  value: number,
  language?: string,
  options?: Intl.NumberFormatOptions
): string => value.toLocaleString(localeFor(language), options);

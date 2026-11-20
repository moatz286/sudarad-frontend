/**
 * Voice commands for report dictation.
 *
 * Browser speech engines return plain words, so a radiologist who says
 * "no focal lesion full stop new line" gets the literal text
 * "no focal lesion full stop new line". `formatDictation` turns the spoken
 * command words into punctuation / line breaks and tidies the spacing.
 *
 * It is applied to the *raw* transcript every time it is displayed or
 * inserted (never stored back), so it is safe to call repeatedly and a
 * language switch re-formats the same raw text.
 *
 * Deliberately NOT supported: "period" and "colon" — both are ordinary words
 * in reports ("neonatal period", "the colon is distended") and would be
 * corrupted. (Arabic "نقطتان" for ":" is safe: the anatomical word is "القولون".)
 * Mirrors `lib/core/speech/dictation_commands.dart` in the mobile app; keep
 * the two command tables in sync.
 */

export type DictationLang = 'en-US' | 'ar-SA';

interface VoiceCommand {
  phrases: string[];
  output: string;
}

const EN_COMMANDS: VoiceCommand[] = [
  { phrases: ['new paragraph', 'next paragraph'], output: '\n\n' },
  { phrases: ['new line', 'next line'], output: '\n' },
  { phrases: ['full stop'], output: '.' },
  { phrases: ['comma'], output: ',' },
  { phrases: ['semicolon', 'semi colon'], output: ';' },
  { phrases: ['question mark'], output: '?' },
  { phrases: ['exclamation mark'], output: '!' },
];

const AR_COMMANDS: VoiceCommand[] = [
  { phrases: ['فقرة جديدة'], output: '\n\n' },
  { phrases: ['سطر جديد'], output: '\n' },
  { phrases: ['فاصلة منقوطة'], output: '؛' },
  { phrases: ['فاصلة'], output: '،' },
  { phrases: ['علامة استفهام'], output: '؟' },
  { phrases: ['علامة تعجب'], output: '!' },
  { phrases: ['نقطتان'], output: ':' },
  { phrases: ['نقطة'], output: '.' },
];

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A command only counts as a whole word (letters, combining marks such as
// Arabic diacritics, and digits all count as part of a word), so "comma" inside "commas" (or
// "semi colon" vs "semicolon") is matched exactly and nothing longer is touched.
const buildMatchers = (commands: VoiceCommand[]) =>
  commands
    .flatMap(({ phrases, output }) => phrases.map((phrase) => ({ phrase, output })))
    // Longest phrase first so "فاصلة منقوطة" wins over "فاصلة".
    .sort((a, b) => b.phrase.length - a.phrase.length)
    .map(({ phrase, output }) => ({
      output,
      regex: new RegExp(
        `(?<![\\p{L}\\p{M}\\p{N}])${phrase.split(/\s+/).map(escapeRegExp).join('\\s+')}(?![\\p{L}\\p{M}\\p{N}])`,
        'giu',
      ),
    }));

const MATCHERS: Record<DictationLang, ReturnType<typeof buildMatchers>> = {
  'en-US': buildMatchers(EN_COMMANDS),
  'ar-SA': buildMatchers(AR_COMMANDS),
};

/** Replaces spoken commands with punctuation/line breaks and tidies spacing. */
export function formatDictation(raw: string, lang: DictationLang): string {
  if (!raw) return '';
  let text = raw;
  for (const { regex, output } of MATCHERS[lang]) {
    text = text.replace(regex, output);
  }
  text = text
    // No space before punctuation or a line break.
    .replace(/[ \t]+(?=[.,:;?!،؛؟\n])/g, '')
    // No indentation at the start of a line.
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  if (lang === 'en-US') {
    // Start sentences and lines with a capital.
    text = text.replace(
      /(^|[.?!]\s+|\n)(\p{Ll})/gu,
      (_match, lead: string, letter: string) => lead + letter.toLocaleUpperCase('en-US'),
    );
  }
  return text;
}

/**
 * Heuristics that turn the raw OCR text of a patient ID document (Sudanese
 * national ID / civil registration card, or a passport) into form fields.
 * Port of the mobile app's `OcrService` extractors so both clients read the
 * same document the same way. Results are best-guesses only: callers must let
 * the user review/edit every pre-filled value.
 */
import type { PatientIdType } from '../types';

const ARABIC_SCRIPT = /[\u0600-\u06FF]/;

/** Whether `text` contains Arabic-script characters (i.e. needs romanizing before use as a Latin Patient Name). */
export const isArabicText = (text: string): boolean => ARABIC_SCRIPT.test(text);

/**
 * Many Sudanese documents print numbers in Arabic-Indic (٠-٩) or
 * Persian (۰-۹) numerals. Every extractor below assumes ASCII digits, so
 * normalize immediately on receipt.
 */
export const normalizeDigits = (text: string): string =>
  text
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));

const longestFirst = (a: string, b: string) => b.length - a.length;

/**
 * National Number / passport number. Primary target: the "الرقم الوطني" or
 * "National No" label (value on the same or next line); then a standalone
 * 14-digit run (Sudanese national ID format) or a passport-style number;
 * then tokens on lines mentioning id/passport/no; finally the longest
 * alphanumeric token. A purely numeric result is returned digits-only so
 * hyphen-grouped numbers ("119-6323-9656") match the QR payload format.
 */
export const extractPatientId = (text: string): string | null => {
  const clean = (value: string): string => (/^[\d\- ]+$/.test(value) ? value.replace(/\D/g, '') : value);
  const lines = text.split('\n');
  const labelPattern = /(الرقم\s*الوطني|national\s*no)/i;
  const digitRun = /\d[\d\- ]{2,}\d/g;

  for (let i = 0; i < lines.length; i++) {
    if (!labelPattern.test(lines[i])) continue;
    const onLine = [...lines[i].matchAll(digitRun)].map((m) => m[0]).sort(longestFirst);
    if (onLine.length) return clean(onLine[0]);
    if (i + 1 < lines.length) {
      const onNext = [...lines[i + 1].matchAll(digitRun)].map((m) => m[0]).sort(longestFirst);
      if (onNext.length) return clean(onNext[0]);
    }
  }

  const nationalId = text.match(/\b\d{14}\b/);
  if (nationalId) return nationalId[0];

  const passportNumber = text.match(/\b[A-Za-z]{1,2}\d{6,7}\b/);
  if (passportNumber) return passportNumber[0];

  const tokenPattern = /[A-Za-z0-9-]{5,}/g;
  const fallbackLabel = /\b(id|passport|no)\b/i;
  const candidates: string[] = [];
  for (const line of lines) {
    if (!fallbackLabel.test(line)) continue;
    candidates.push(...[...line.matchAll(tokenPattern)].map((m) => m[0]));
  }
  const withDigits = candidates.filter((c) => /\d/.test(c));
  const pool = (withDigits.length ? withDigits : candidates).sort(longestFirst);
  if (pool.length) return pool[0];

  const all = [...text.matchAll(tokenPattern)].map((m) => m[0]).sort(longestFirst);
  return all.length ? all[0] : null;
};

/**
 * Passports print the holder's name in Latin capitals (skipping all-caps
 * boilerplate headers); Sudanese ID cards are Arabic-only, so fall back to the
 * "الاسم" label — not "اسم الوالدة" (mother's name) nor the "الاسم الكامل"
 * section header.
 */
export const extractName = (text: string): string | null => {
  const lines = text.split('\n');
  const capsName = /^[A-Z][A-Z\s]{4,}$/;
  const boilerplate =
    /\b(REPUBLIC|MINISTRY|PASSPORT|SUDAN|POLICE|FORCES|CORPORATION|DIRECTORATE|REGISTRATION|GENERAL|CIVIL|INTERIOR|HEADQUARTERS)\b/;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!capsName.test(trimmed) || boilerplate.test(trimmed)) continue;
    const words = trimmed.split(/\s+/).filter((w) => w.length >= 2);
    if (words.length >= 2) return trimmed;
  }

  const arabicOnly = /^[\u0600-\u06FF\s]+$/;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('الاسم') || trimmed.startsWith('الاسم الكامل')) continue;
    const value = trimmed.replace('الاسم', '').trim();
    if (value.length >= 3 && arabicOnly.test(value)) return value;
  }
  return null;
};

// ICAO 9303 TD3 machine-readable zone, line 2: 9-char document number, check
// digit, 3-letter nationality, 6-digit DOB, check digit, sex (M/F/<), 6-digit
// expiry, check digit, 14-char personal number, 2 check digits. Sex sits at a
// fixed offset (index 20) whatever the document's language.
const MRZ_LINE2 = /[A-Z0-9<]{9}\d[A-Z<]{3}\d{6}\d[MF<]\d{6}\d[A-Z0-9<]{14}[A-Z0-9<]\d/;
// MRZ line 1 starts with "P<" (or "P" + type letter) then the issuing state.
const MRZ_LINE1 = /^P[A-Z<][A-Z]{3}[A-Z<]{2,}/;

const compactLines = (text: string): string[] =>
  text.split('\n').map((l) => l.replace(/\s+/g, '').toUpperCase());

const genderFromMrz = (text: string): 'Male' | 'Female' | null => {
  for (const line of compactLines(text)) {
    const match = line.match(MRZ_LINE2);
    if (!match) continue;
    const sex = match[0][20];
    if (sex === 'M') return 'Male';
    if (sex === 'F') return 'Female';
  }
  return null;
};

const genderFromLabel = (text: string): 'Male' | 'Female' | null => {
  // Cloud Vision often drops the hamza (انثى) or reads the final alef
  // maqsura as ya (انثي) — normalize before matching.
  const normalized = text.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
  const lines = normalized.split('\n');
  const female = /(^|[^\u0600-\u06FF])انثي($|[^\u0600-\u06FF])/;
  // Word-bounded so "تذكرة" (ticket) / "مذكرة" don't read as male.
  const male = /(^|[^\u0600-\u06FF])ذكر($|[^\u0600-\u06FF])/;
  const label = /(الجنس|\bsex\b|\bgender\b)/i;
  const latinFemale = /\b(f|female)\b/i;
  const latinMale = /\b(m|male)\b/i;

  for (let i = 0; i < lines.length; i++) {
    if (!label.test(lines[i])) continue;
    const nearby = `${lines[i]} ${i + 1 < lines.length ? lines[i + 1] : ''}`;
    if (female.test(nearby)) return 'Female';
    if (male.test(nearby)) return 'Male';
    const withoutLabel = nearby.replace(new RegExp(label.source, 'gi'), ' ');
    if (latinFemale.test(withoutLabel)) return 'Female';
    if (latinMale.test(withoutLabel)) return 'Male';
  }
  if (female.test(normalized)) return 'Female';
  if (male.test(normalized)) return 'Male';
  return null;
};

/** Gender for the form's dropdown ('Male' | 'Female'): passport MRZ first, then a printed Arabic/English label. */
export const extractGender = (text: string): 'Male' | 'Female' | null => genderFromMrz(text) ?? genderFromLabel(text);

/** "Date of Birth" label (passports), else a line with "الميلاد" that isn't "مكان الميلاد" (place of birth). */
export const extractDateOfBirth = (text: string): Date | null => {
  const lines = text.split('\n');
  const datePattern = /(\d{1,2})[-/](\d{1,2})[-/](\d{4})/;

  const tryLines = (matchesLabel: (line: string) => boolean): Date | null => {
    for (let i = 0; i < lines.length; i++) {
      if (!matchesLabel(lines[i])) continue;
      for (const line of [lines[i], ...(i + 1 < lines.length ? [lines[i + 1]] : [])]) {
        const m = line.match(datePattern);
        if (!m) continue;
        const day = Number(m[1]);
        const month = Number(m[2]);
        const year = Number(m[3]);
        if (month < 1 || month > 12 || day < 1 || day > 31) continue;
        const date = new Date(year, month - 1, day);
        // Reject overflowed dates such as 31/02.
        if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) return date;
      }
    }
    return null;
  };

  return (
    tryLines((l) => /date\s*of\s*birth/i.test(l)) ?? tryLines((l) => l.includes('الميلاد') && !l.includes('مكان'))
  );
};

/** Age in whole years from the detected date of birth; null when none is found or the result is implausible. */
export const extractAge = (text: string, now: Date = new Date()): number | null => {
  const dob = extractDateOfBirth(text);
  if (!dob) return null;
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
};

/**
 * Best guess at which kind of ID the photo shows. Only returns a value when
 * the evidence is clear (passport MRZ / "PASSPORT" heading, or the Sudanese
 * national-number label / a 14-digit run); otherwise null so the user's own
 * selection is left alone.
 */
export const detectIdType = (text: string): Extract<PatientIdType, 'PASSPORT' | 'NATIONAL_ID'> | null => {
  const compact = compactLines(text);
  if (compact.some((l) => MRZ_LINE1.test(l) || MRZ_LINE2.test(l)) || /\bpassport\b/i.test(text)) return 'PASSPORT';
  if (/(الرقم\s*الوطني|national\s*no)/i.test(text) || /\b\d{14}\b/.test(text)) return 'NATIONAL_ID';
  return null;
};

export interface IdDocumentFields {
  patientId: string | null;
  /** Raw name as printed (may be Arabic — romanize before using as Patient Name). */
  name: string | null;
  age: number | null;
  gender: 'Male' | 'Female' | null;
  idType: Extract<PatientIdType, 'PASSPORT' | 'NATIONAL_ID'> | null;
}

/** Runs every extractor over OCR text (digits normalized first). A QR payload, when the document has one, wins for the ID number. */
export const parseIdDocument = (rawText: string, qrValue?: string | null): IdDocumentFields => {
  const text = normalizeDigits(rawText);
  const qr = qrValue ? normalizeDigits(qrValue.trim()) : '';
  return {
    patientId: qr || extractPatientId(text),
    name: extractName(text),
    age: extractAge(text),
    gender: extractGender(text),
    idType: detectIdType(text),
  };
};

interface BarcodeDetectorLike {
  detect: (image: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

/**
 * Reads a QR code from the photo using the browser's built-in BarcodeDetector
 * (Chromium / Android Chrome / Safari 17+). Sudanese national ID cards carry a
 * QR with the National Number as plain digits, which is more reliable than OCR.
 * Returns null where unsupported or nothing is found — never throws.
 */
export const scanQrFromImage = async (file: File): Promise<string | null> => {
  try {
    const Detector = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike })
      .BarcodeDetector;
    if (!Detector) return null;
    const bitmap = await createImageBitmap(file);
    try {
      const codes = await new Detector({ formats: ['qr_code'] }).detect(bitmap);
      const value = codes.map((c) => c.rawValue?.trim()).find((v) => !!v);
      return value || null;
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
};

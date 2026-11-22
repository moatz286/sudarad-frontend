import { describe, expect, it } from 'vitest';
import {
  detectIdType,
  extractAge,
  extractDateOfBirth,
  extractGender,
  extractName,
  extractPatientId,
  isArabicText,
  normalizeDigits,
  parseIdDocument,
} from './idOcr';

const PASSPORT_TEXT = [
  'THE REPUBLIC OF THE SUDAN',
  'PASSPORT',
  'MUTAZ IYSAA ABDELRHMAN GABSHA',
  'Date of Birth 17/06/1995',
  'National No 119-6323-9656',
  'P<SDNGABSHA<<MUTAZ<<<<<<<<<<<<<<<<<<<<<<<<<<',
  'P090123158SDN9506170M3202160<<<<<<<<<<<<<<<8',
].join('\n');

const ARABIC_ID_TEXT = ['جمهورية السودان', 'الاسم معتز عيسى عبدالرحمن', 'الرقم الوطني ١١٩٦٣٢٣٩٦٥٦', 'الجنس ذكر', 'تاريخ الميلاد 01-02-1990'].join('\n');

describe('normalizeDigits', () => {
  it('converts Arabic-Indic and Persian digits to ASCII', () => {
    expect(normalizeDigits('١٢٣٤٥٦٧٨٩٠ ۱۲۳')).toBe('1234567890 123');
  });
});

describe('extractPatientId', () => {
  it('reads the number after the National No label and strips hyphens', () => {
    expect(extractPatientId('National No 119-6323-9656')).toBe('11963239656');
  });
  it('reads the value from the next line', () => {
    expect(extractPatientId('الرقم الوطني\n11963239656')).toBe('11963239656');
  });
  it('falls back to a 14-digit run', () => {
    expect(extractPatientId('some text 12345678901234 more')).toBe('12345678901234');
  });
  it('falls back to a passport-style number', () => {
    expect(extractPatientId('Holder\nP0901231')).toBe('P0901231');
  });
  it('returns null for empty text', () => {
    expect(extractPatientId('')).toBeNull();
  });
});

describe('extractName', () => {
  it('prefers the Latin all-caps name and skips boilerplate headers', () => {
    expect(extractName(PASSPORT_TEXT)).toBe('MUTAZ IYSAA ABDELRHMAN GABSHA');
  });
  it('reads the Arabic name label', () => {
    expect(extractName(ARABIC_ID_TEXT)).toBe('معتز عيسى عبدالرحمن');
    expect(isArabicText('معتز عيسى')).toBe(true);
  });
  it('ignores the "full name" header and mother name', () => {
    expect(extractName('الاسم الكامل\nاسم الوالدة فاطمة')).toBeNull();
  });
});

describe('extractGender', () => {
  it('reads sex from the passport MRZ', () => {
    expect(extractGender(PASSPORT_TEXT)).toBe('Male');
    expect(extractGender('P090123158SDN9506170F3202160<<<<<<<<<<<<<<<8')).toBe('Female');
  });
  it('tolerates a stray space inside the MRZ', () => {
    expect(extractGender('P090123158SDN9506170M3202160<<<<<<<< <<<<<<<8')).toBe('Male');
  });
  it('reads the Arabic label, tolerating a dropped hamza', () => {
    expect(extractGender('الجنس ذكر')).toBe('Male');
    expect(extractGender('الجنس انثى')).toBe('Female');
  });
  it('does not read "تذكرة" as male', () => {
    expect(extractGender('تذكرة سفر')).toBeNull();
  });
});

describe('date of birth / age', () => {
  it('reads the Date of Birth label', () => {
    expect(extractDateOfBirth('Date of Birth 17/06/1995')?.getFullYear()).toBe(1995);
  });
  it('reads the Arabic birth label but not place of birth', () => {
    expect(extractDateOfBirth('مكان الميلاد 05-05-2001\nتاريخ الميلاد 01-02-1990')?.getFullYear()).toBe(1990);
  });
  it('rejects impossible dates', () => {
    expect(extractDateOfBirth('Date of Birth 31/02/1990')).toBeNull();
  });
  it('computes age relative to now', () => {
    expect(extractAge('Date of Birth 17/06/1995', new Date(2026, 5, 16))).toBe(30);
    expect(extractAge('Date of Birth 17/06/1995', new Date(2026, 5, 17))).toBe(31);
  });
});

describe('detectIdType', () => {
  it('detects a passport from the MRZ or heading', () => {
    expect(detectIdType(PASSPORT_TEXT)).toBe('PASSPORT');
  });
  it('detects a national ID from the Arabic label', () => {
    expect(detectIdType(ARABIC_ID_TEXT)).toBe('NATIONAL_ID');
  });
  it('returns null when unclear', () => {
    expect(detectIdType('hello world')).toBeNull();
  });
});

describe('parseIdDocument', () => {
  it('prefers a QR payload for the ID number', () => {
    expect(parseIdDocument(PASSPORT_TEXT, '١١٩٦٣٢٣٩٦٥٦').patientId).toBe('11963239656');
  });
  it('normalizes Arabic digits before extracting', () => {
    const parsed = parseIdDocument(ARABIC_ID_TEXT);
    expect(parsed.patientId).toBe('11963239656');
    expect(parsed.gender).toBe('Male');
    expect(parsed.idType).toBe('NATIONAL_ID');
  });
});

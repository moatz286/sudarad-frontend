import { describe, expect, it } from 'vitest';
import { formatDictation } from './dictationCommands';

describe('formatDictation (English)', () => {
  it('turns spoken punctuation into symbols and tidies spacing', () => {
    expect(formatDictation('no focal lesion full stop', 'en-US')).toBe('No focal lesion.');
    expect(formatDictation('liver comma spleen and kidneys are normal', 'en-US')).toBe(
      'Liver, spleen and kidneys are normal',
    );
    expect(formatDictation('is there a mass question mark', 'en-US')).toBe('Is there a mass?');
    expect(formatDictation('mild effusion semicolon no mass', 'en-US')).toBe(
      'Mild effusion; no mass',
    );
  });

  it('handles new line and new paragraph, capitalising what follows', () => {
    expect(formatDictation('first line new line second line', 'en-US')).toBe(
      'First line\nSecond line',
    );
    expect(formatDictation('one full stop new paragraph two', 'en-US')).toBe('One.\n\nTwo');
  });

  it('is case-insensitive and tolerant of extra whitespace', () => {
    expect(formatDictation('Normal   FULL   STOP', 'en-US')).toBe('Normal.');
  });

  it('only matches whole words', () => {
    expect(formatDictation('commas are fine', 'en-US')).toBe('Commas are fine');
    expect(formatDictation('semicolon', 'en-US')).toBe(';');
    expect(formatDictation('semi colon', 'en-US')).toBe(';');
  });

  it('does not treat ordinary report words ("period", "colon") as commands', () => {
    expect(formatDictation('in the neonatal period', 'en-US')).toBe('In the neonatal period');
    expect(formatDictation('thickening of the sigmoid colon', 'en-US')).toBe(
      'Thickening of the sigmoid colon',
    );
  });

  it('leaves text without commands alone (apart from the leading capital)', () => {
    expect(formatDictation('there is a 3.5 cm nodule', 'en-US')).toBe(
      'There is a 3.5 cm nodule',
    );
  });

  it('is idempotent', () => {
    const once = formatDictation('a comma b full stop new line c', 'en-US');
    expect(formatDictation(once, 'en-US')).toBe(once);
  });

  it('returns an empty string for empty input', () => {
    expect(formatDictation('', 'en-US')).toBe('');
    expect(formatDictation('   ', 'en-US')).toBe('');
  });
});

describe('formatDictation (Arabic)', () => {
  it('turns spoken Arabic commands into Arabic punctuation', () => {
    expect(formatDictation('لا توجد آفة بؤرية نقطة', 'ar-SA')).toBe('لا توجد آفة بؤرية.');
    expect(formatDictation('الكبد فاصلة الطحال', 'ar-SA')).toBe('الكبد، الطحال');
    expect(formatDictation('هل يوجد ورم علامة استفهام', 'ar-SA')).toBe('هل يوجد ورم؟');
    expect(formatDictation('أ فاصلة منقوطة ب', 'ar-SA')).toBe('أ؛ ب');
    expect(formatDictation('النتيجة نقطتان طبيعي', 'ar-SA')).toBe('النتيجة: طبيعي');
  });

  it('handles new line and new paragraph', () => {
    expect(formatDictation('السطر الأول سطر جديد السطر الثاني', 'ar-SA')).toBe(
      'السطر الأول\nالسطر الثاني',
    );
    expect(formatDictation('أ فقرة جديدة ب', 'ar-SA')).toBe('أ\n\nب');
  });

  it('does not change letter case or touch longer words containing a command', () => {
    expect(formatDictation('نقطةٌ', 'ar-SA')).toBe('نقطةٌ');
    expect(formatDictation('normal', 'ar-SA')).toBe('normal');
  });

  it('does not apply English commands when the language is Arabic, and vice versa', () => {
    expect(formatDictation('full stop', 'ar-SA')).toBe('full stop');
    expect(formatDictation('نقطة', 'en-US')).toBe('نقطة');
  });
});

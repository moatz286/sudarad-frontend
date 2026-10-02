import { afterEach, describe, expect, it, vi } from 'vitest';
import { format, isToday, isYesterday, todayInAppZone } from './dateTime';
import { formatDate, formatDateTime } from './formatters';

// 22:30 UTC on 1 Oct is 00:30 on 2 Oct in Khartoum (UTC+2, no DST).
const AFTER_KHARTOUM_MIDNIGHT = new Date('2026-10-01T22:30:00Z');

describe('dateTime (Khartoum default)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats in Khartoum time whatever the browser time zone is', () => {
    expect(format(AFTER_KHARTOUM_MIDNIGHT, 'yyyy-MM-dd HH:mm')).toBe('2026-10-02 00:30');
    expect(format(new Date('2026-06-23T05:39:00Z'), 'HH:mm')).toBe('07:39');
  });

  it('accepts ISO strings and timestamps', () => {
    expect(format('2026-10-01T22:30:00Z', 'yyyy-MM-dd')).toBe('2026-10-02');
    expect(format(AFTER_KHARTOUM_MIDNIGHT.getTime(), 'yyyy-MM-dd')).toBe('2026-10-02');
  });

  it('lets a caller pass options such as a locale through', () => {
    expect(format(AFTER_KHARTOUM_MIDNIGHT, 'yyyy-MM-dd', {})).toBe('2026-10-02');
  });

  it('judges today/yesterday by the Khartoum calendar day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-02T08:00:00Z')); // 10:00 on 2 Oct in Khartoum
    expect(isToday(AFTER_KHARTOUM_MIDNIGHT)).toBe(true); // 00:30 on 2 Oct Khartoum
    expect(isToday(new Date('2026-10-01T21:59:00Z'))).toBe(false); // 23:59 on 1 Oct Khartoum
    expect(isYesterday(new Date('2026-10-01T21:59:00Z'))).toBe(true);
  });

  it('gives today as YYYY-MM-DD in Khartoum', () => {
    expect(todayInAppZone(AFTER_KHARTOUM_MIDNIGHT)).toBe('2026-10-02');
    expect(todayInAppZone(new Date('2026-10-01T21:59:00Z'))).toBe('2026-10-01');
  });

  it('formatDate / formatDateTime also use Khartoum time', () => {
    expect(formatDate(AFTER_KHARTOUM_MIDNIGHT, 'en')).toBe('Oct 2, 2026');
    expect(formatDateTime(AFTER_KHARTOUM_MIDNIGHT, 'en')).toContain('Oct 2, 2026');
    expect(formatDateTime(AFTER_KHARTOUM_MIDNIGHT, 'en')).toMatch(/12:30\s?AM/);
  });
});

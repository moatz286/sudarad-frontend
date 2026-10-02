/**
 * The app's default time zone. Sudan (Africa/Khartoum) is UTC+2 all year with
 * no daylight saving, so every date and time on screen is shown in Khartoum
 * time whatever the browser's own time zone is.
 *
 * Use these instead of importing `format`/`isToday`/`isYesterday` straight
 * from date-fns, which would use the browser's time zone.
 */
import {
  format as dfFormat,
  isToday as dfIsToday,
  isYesterday as dfIsYesterday,
  type FormatOptions,
} from 'date-fns';
import { tz } from '@date-fns/tz';

export const APP_TIME_ZONE = 'Africa/Khartoum';

const inAppZone = tz(APP_TIME_ZONE);

/** date-fns `format`, rendering in Khartoum time. */
export const format = (
  date: Date | number | string,
  pattern: string,
  options?: FormatOptions
): string => dfFormat(date, pattern, { in: inAppZone, ...options });

/** True if `date` falls on today's date in Khartoum. */
export const isToday = (date: Date | number | string): boolean =>
  dfIsToday(date, { in: inAppZone });

/** True if `date` falls on yesterday's date in Khartoum. */
export const isYesterday = (date: Date | number | string): boolean =>
  dfIsYesterday(date, { in: inAppZone });

/** `YYYY-MM-DD` of today in Khartoum (e.g. for `<input type="date" max>`). */
export const todayInAppZone = (now: Date = new Date()): string =>
  dfFormat(now, 'yyyy-MM-dd', { in: inAppZone });

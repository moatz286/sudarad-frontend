import { useEffect, useRef, useCallback } from 'react';

const EVENTS: (keyof WindowEventMap)[] = [
  'mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click',
];

/**
 * Logs the user out after `timeoutMs` of no interaction.
 * Only active when `active` is true (i.e. user is authenticated).
 */
export function useInactivityLogout(
  onLogout: () => void,
  timeoutMs = 30 * 60 * 1000, // 30 minutes
  active = true,
) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reset = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(onLogout, timeoutMs);
  }, [onLogout, timeoutMs]);

  useEffect(() => {
    if (!active) return;

    reset(); // start the timer immediately on mount

    EVENTS.forEach(e => window.addEventListener(e, reset, { passive: true }));

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      EVENTS.forEach(e => window.removeEventListener(e, reset));
    };
  }, [active, reset]);
}

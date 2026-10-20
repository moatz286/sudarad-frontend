import { useCallback, useEffect, useRef, useState } from 'react';
import { getWeasisLaunchLink } from '../api/studies';
import { getErrorMessage } from '../lib/utils';

export type WeasisLaunchStatus =
  /** Nothing happening. */
  | 'idle'
  /** Asking the backend for a launch link. */
  | 'requesting'
  /** Link handed to the OS; watching for Weasis to take over. */
  | 'launching'
  /** The browser lost focus right after the hand-off — Weasis (or the browser's "open app?" prompt) appeared. */
  | 'opened'
  /** Nothing visibly happened — Weasis is probably not installed / the protocol is not registered. */
  | 'not-opened'
  /** The backend refused or failed. */
  | 'error';

/** How long to wait for a sign of the hand-off before suggesting Weasis may be missing. */
export const HANDOFF_WAIT_MS = 3000;

/**
 * Hands a `weasis://` URI to the operating system by clicking a throwaway
 * anchor. Browsers don't tell a page whether a protocol handler exists, so
 * the caller watches for side effects (see `watchForHandoff`).
 */
const openProtocolUri = (uri: string) => {
  const anchor = document.createElement('a');
  anchor.href = uri;
  anchor.rel = 'noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
};

/**
 * When an external app (or the browser's "Open Weasis?" prompt) takes over,
 * the page loses focus or is hidden. That is the only observable signal, so
 * it is treated as success; silence for `HANDOFF_WAIT_MS` is treated as
 * "probably not installed". Returns a cleanup function.
 */
const watchForHandoff = (
  onHandoff: () => void,
  onSilence: () => void,
): (() => void) => {
  const cleanup = () => {
    window.clearTimeout(timer);
    window.removeEventListener('blur', handoff);
    window.removeEventListener('pagehide', handoff);
    document.removeEventListener('visibilitychange', onVisibility);
  };
  const handoff = () => {
    cleanup();
    onHandoff();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') handoff();
  };
  const timer = window.setTimeout(() => {
    cleanup();
    onSilence();
  }, HANDOFF_WAIT_MS);

  window.addEventListener('blur', handoff);
  window.addEventListener('pagehide', handoff);
  document.addEventListener('visibilitychange', onVisibility);
  return cleanup;
};

export interface UseWeasisLauncherResult {
  status: WeasisLaunchStatus;
  /** Set when `status === 'error'`. */
  error: string | null;
  /** Set when nothing visibly happened and the link is still valid: lets the UI offer a plain click, which browsers always allow to open a protocol handler. */
  manualLaunchUrl: string | null;
  /** True while a request or hand-off is in flight. */
  isBusy: boolean;
  launch: () => Promise<void>;
  reset: () => void;
}

/**
 * Opens a study in the locally installed Weasis: asks the backend for a
 * short-lived launch link, hands the `weasis://` URI to the OS, then reports
 * whether Weasis appears to have opened.
 *
 * @param fallbackError Shown when the backend gives no usable message.
 */
export function useWeasisLauncher(
  studyInstanceUID: string,
  fallbackError: string,
): UseWeasisLauncherResult {
  const [status, setStatus] = useState<WeasisLaunchStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [manualLaunchUrl, setManualLaunchUrl] = useState<string | null>(null);

  const busyRef = useRef(false);
  const stopWatching = useRef<(() => void) | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopWatching.current?.();
    };
  }, []);

  const launch = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    stopWatching.current?.();
    setError(null);
    setManualLaunchUrl(null);
    setStatus('requesting');

    try {
      const received = await getWeasisLaunchLink(studyInstanceUID);
      if (!mounted.current) return;
      // Never hand anything but a weasis:// URI to the OS (e.g. a compromised
      // response containing javascript: or another app's scheme).
      if (!received.launchUrl.startsWith('weasis://')) {
        throw new Error('The server returned an invalid Weasis launch link');
      }
      setStatus('launching');

      stopWatching.current = watchForHandoff(
        () => {
          busyRef.current = false;
          if (mounted.current) setStatus('opened');
        },
        () => {
          busyRef.current = false;
          if (!mounted.current) return;
          if (new Date(received.expiresAt).getTime() > Date.now()) {
            setManualLaunchUrl(received.launchUrl);
          }
          setStatus('not-opened');
        },
      );
      openProtocolUri(received.launchUrl);
    } catch (err) {
      busyRef.current = false;
      if (!mounted.current) return;
      setError(getErrorMessage(err, fallbackError));
      setStatus('error');
    }
  }, [studyInstanceUID, fallbackError]);

  const reset = useCallback(() => {
    stopWatching.current?.();
    busyRef.current = false;
    setStatus('idle');
    setError(null);
  }, []);

  return {
    status,
    error,
    manualLaunchUrl,
    isBusy: status === 'requesting' || status === 'launching',
    launch,
    reset,
  };
}

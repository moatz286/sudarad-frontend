import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, ExternalLink } from 'lucide-react';
import axios from 'axios';
import { getStudyDicomToken } from '../../api/studies';
import Button from './Button';

interface OHIFViewerProps {
  studyId: string;
  onError?: (error: string) => void;
}

/**
 * Embeds the OHIF DICOM viewer for a study in an iframe, using a short-lived
 * token fetched from `getStudyDicomToken`. The iframe's `src`
 * (`iframeViewerUrl`) carries no token at all — it's delivered separately via
 * `postMessage` once the viewer signals it's ready (see the message-listener
 * effect below and the paired auth bridge in the OHIF fork), so it never sits
 * in browser history or access logs. The "open in new tab" button still uses
 * the self-contained, token-in-URL `viewerUrl` instead, since a `noopener`
 * new tab has no postMessage channel back to us.
 *
 * Since the underlying JWT expires after an hour, {@link scheduleRefresh}
 * re-fetches a fresh token 5 minutes before expiry, re-posts it to the
 * already-loaded iframe, and keeps rescheduling itself — a 404 on refresh
 * means the study was removed, surfaced as a terminal error rather than
 * retried. Also manages browser fullscreen for the viewer container.
 */
export const OHIFViewer: React.FC<OHIFViewerProps> = ({ studyId, onError }) => {
  const [iframeViewerUrl, setIframeViewerUrl] = useState<string | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef    = useRef<HTMLDivElement>(null);
  const iframeRef       = useRef<HTMLIFrameElement>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read by the postMessage listener effect below — a ref (not state) since
  // updating it on token refresh shouldn't itself trigger a re-render.
  const viewerTokenRef  = useRef<string | null>(null);
  // onError is typically passed as an inline, unmemoized arrow function by
  // callers — putting it directly in an effect's deps would re-run that
  // effect (and re-fetch the viewer URL) on every parent render. Keeping the
  // latest callback in a ref instead lets the effect read it without
  // depending on its identity.
  const onErrorRef = useRef(onError);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  // Send the current token to the iframe directly — used both on refresh
  // (where the viewer is already loaded and won't announce "ready" again)
  // and as the response to that readiness announcement below.
  const sendAuthToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    const url = iframeViewerUrl;
    if (!win || !url || !viewerTokenRef.current) return;
    win.postMessage({ type: 'sudarad:auth', token: viewerTokenRef.current }, new URL(url).origin);
  }, [iframeViewerUrl]);

  // Responds to the OHIF viewer's "sudarad:ready" announcement (sent once
  // its own message listener is registered — see the auth bridge in the
  // Viewers fork) by posting the current token back to it. Origin-checked
  // both ways: only accepted from the exact origin we embedded, and only
  // sent back to that same origin, never '*'.
  useEffect(() => {
    if (!iframeViewerUrl) return;
    const expectedOrigin = new URL(iframeViewerUrl).origin;

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== expectedOrigin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'sudarad:ready') {
        sendAuthToIframe();
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [iframeViewerUrl, sendAuthToIframe]);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      containerRef.current.requestFullscreen().catch(console.error);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);

    refreshTimerRef.current = setTimeout(async () => {
      try {
        // Get a fresh token — backend mints a new one each call. The iframe
        // itself doesn't need reloading: its src (StudyInstanceUIDs +
        // apiBaseUrl only) never changes, only the token does, so it's just
        // re-posted to the already-loaded viewer.
        const { viewerUrl: freshUrl, viewerToken } = await getStudyDicomToken(studyId);
        setViewerUrl(freshUrl);
        viewerTokenRef.current = viewerToken;
        sendAuthToIframe();
        scheduleRefresh();
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setError('This study is no longer available.');
        } else {
          console.error('Failed to refresh viewer token:', err);
        }
      }
    }, 55 * 60 * 1000); // refresh 5 min before the 1-hour JWT expires
  }, [studyId, sendAuthToIframe]);

  useEffect(() => {
    async function fetchViewerUrl() {
      try {
        setLoading(true);
        const { viewerUrl: url, iframeViewerUrl: iframeUrl, viewerToken } = await getStudyDicomToken(studyId);
        setViewerUrl(url);
        setIframeViewerUrl(iframeUrl);
        viewerTokenRef.current = viewerToken;
        scheduleRefresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load DICOM viewer';
        setError(msg);
        onErrorRef.current?.(msg);
      } finally {
        setLoading(false);
      }
    }

    if (studyId) fetchViewerUrl();

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, [studyId, scheduleRefresh]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-150 bg-slate-50 rounded-xl">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
          <p className="text-secondary-900">Loading DICOM Viewer from Cloud Run...</p>
          <p className="text-secondary-500 text-sm">This may take a few seconds</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-150 bg-red-950/20 border border-red-900/50 rounded-xl">
        <div className="text-center p-6 max-w-md">
          <div className="text-red-500 text-5xl mb-4">⚠️</div>
          <h3 className="text-red-400 font-semibold mb-2">Viewer Unavailable</h3>
          <p className="text-red-400/70 text-sm">{error}</p>
          <Button
            variant="ghost"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-150 rounded-xl overflow-hidden border border-gray-800 bg-black shadow-2xl"
    >
      <iframe
        ref={iframeRef}
        src={iframeViewerUrl ?? undefined}
        className="w-full h-full"
        allow="cross-origin-isolated; fullscreen; autoplay; clipboard-read; clipboard-write"
        title="Sudarad Diagnostic Viewer"
        sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals"
      />
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
        <Button
          variant="ghost"
          size="xs"
          onClick={() => window.open(viewerUrl ?? undefined, '_blank', 'noopener')}
          className="gap-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white"
          title="Open in new tab for 3D MPR"
        >
          <ExternalLink size={14} />
          3D Viewer
        </Button>
        <Button
          variant="ghost"
          onClick={toggleFullscreen}
          className="w-9 h-9 p-0 rounded-lg bg-black/60 hover:bg-black/80 text-white"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </Button>
      </div>
    </div>
  );
};

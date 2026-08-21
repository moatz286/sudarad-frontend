import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, ExternalLink } from 'lucide-react';
import axios from 'axios';
import { getStudyDicomToken } from '../../api/studies';

interface OHIFViewerProps {
  studyId: string;
  onError?: (error: string) => void;
}

export const OHIFViewer: React.FC<OHIFViewerProps> = ({ studyId, onError }) => {
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef    = useRef<HTMLDivElement>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // onError is typically passed as an inline, unmemoized arrow function by
  // callers — putting it directly in an effect's deps would re-run that
  // effect (and re-fetch the viewer URL) on every parent render. Keeping the
  // latest callback in a ref instead lets the effect read it without
  // depending on its identity.
  const onErrorRef = useRef(onError);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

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
        // Get a fresh viewerUrl — backend embeds a new user JWT + configUrl each call
        const { viewerUrl: freshUrl } = await getStudyDicomToken(studyId);
        setViewerUrl(freshUrl);
        scheduleRefresh();
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setError('This study is no longer available.');
        } else {
          console.error('Failed to refresh viewer token:', err);
        }
      }
    }, 55 * 60 * 1000); // refresh 5 min before the 1-hour JWT expires
  }, [studyId]);

  useEffect(() => {
    async function fetchViewerUrl() {
      try {
        setLoading(true);
        // viewerUrl contains: ?StudyInstanceUIDs=...&configUrl=...&token=userJwt
        // OHIF reads ?token= to authenticate against our /api/v1/dicom/wado proxy
        const { viewerUrl: url } = await getStudyDicomToken(studyId);
        setViewerUrl(url);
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
      <div className="flex items-center justify-center h-150 bg-slate-900 rounded-xl">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
          <p className="text-slate-300">Loading DICOM Viewer from Cloud Run...</p>
          <p className="text-slate-500 text-sm">This may take a few seconds</p>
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
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg text-red-400 transition-colors"
          >
            Retry
          </button>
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
        src={viewerUrl ?? undefined}
        className="w-full h-full"
        allow="cross-origin-isolated; fullscreen; autoplay; clipboard-read; clipboard-write"
        title="Sudarad Diagnostic Viewer"
        sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals"
      />
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
        <button
          onClick={() => window.open(viewerUrl ?? undefined, '_blank', 'noopener')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white text-xs font-medium transition-colors"
          title="Open in new tab for 3D MPR"
        >
          <ExternalLink size={14} />
          3D Viewer
        </button>
        <button
          onClick={toggleFullscreen}
          className="flex items-center justify-center w-9 h-9 rounded-lg bg-black/60 hover:bg-black/80 text-white transition-colors"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      </div>
    </div>
  );
};

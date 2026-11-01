// components/common/UploadTray.tsx
// A Gmail-style persistent tray that shows background DICOM upload progress.
// Lives in the Layout so it's visible on every page.
//
// It is designed to stay out of the way:
//  - starts as a compact pill (click to expand)
//  - publishes its height as the CSS variable `--upload-tray-h`, which the
//    Layout uses as bottom padding so page content (submit buttons, etc.)
//    can always be scrolled above the tray
//  - auto-expands only when something fails
//  - auto-dismisses a few seconds after everything finished successfully
//  - uses logical (start/end) positioning so it also works in RTL

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  X,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUpload, type UploadItem } from '../../hooks/useUpload';
import Button from './Button';

/** How long the tray lingers after all uploads succeed before clearing itself. */
const AUTO_DISMISS_MS = 8000;
/** Space kept between the tray and page content (tray bottom offset + gap), in px. */
const TRAY_CLEARANCE_PX = 40;

/** Icon for an upload tray item's current status. */
const statusIcon = (item: UploadItem) => {
  switch (item.status) {
    case 'queued':
      return <Loader2 size={14} className="text-slate-400 animate-spin" />;
    case 'uploading':
    case 'processing':
      return <Loader2 size={14} className="text-blue-500 animate-spin" />;
    case 'done':
      return <CheckCircle2 size={14} className="text-green-500" />;
    case 'error':
      return <XCircle size={14} className="text-red-500" />;
  }
};

const statusLabel = (item: UploadItem) => {
  switch (item.status) {
    case 'queued':     return 'Queued';
    case 'uploading':  return `${item.progress}%`;
    case 'processing': return 'Processing…';
    case 'done':       return 'Complete';
    case 'error':      return item.error || 'Failed';
  }
};

/**
 * Gmail-style persistent tray (rendered once, inside `Layout`, so it's
 * visible across page navigation) showing the background upload queue from
 * `useUpload`: per-item progress, retry-on-error, dismiss, and a
 * clear-completed action. Purely a view over the `UploadContext` state —
 * the actual upload logic lives in `UploadContext`/`api/studies.ts`.
 */
const UploadTray: React.FC = () => {
  const { uploads, retryUpload, dismissUpload, clearCompleted } = useUpload();
  // Start compact so the tray never covers page content unless the user opens it.
  const [minimized, setMinimized] = useState(true);
  const trayRef = useRef<HTMLDivElement>(null);

  const visible = uploads.length > 0;
  const pendingCount = uploads.filter(
    (u) => u.status === 'queued' || u.status === 'uploading' || u.status === 'processing'
  ).length;
  const isPending  = pendingCount > 0;
  const doneCount  = uploads.filter((u) => u.status === 'done').length;
  const errorCount = uploads.filter((u) => u.status === 'error').length;

  // Overall progress across the whole queue (for the compact pill).
  const overallProgress = visible
    ? Math.round(
        uploads.reduce((sum, u) => {
          if (u.status === 'done' || u.status === 'processing') return sum + 100;
          if (u.status === 'uploading') return sum + u.progress;
          return sum;
        }, 0) / uploads.length
      )
    : 0;

  // 1) Publish the tray's height so the Layout can reserve space for it.
  useEffect(() => {
    const root = document.documentElement;
    const el = trayRef.current;
    if (!visible || !el) {
      root.style.removeProperty('--upload-tray-h');
      return;
    }
    const update = () =>
      root.style.setProperty('--upload-tray-h', `${el.offsetHeight + TRAY_CLEARANCE_PX}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--upload-tray-h');
    };
  }, [visible]);

  // 2) Pop open when a *new* failure appears so errors aren't missed.
  // (React's "adjust state while rendering" pattern — no effect, no extra render pass.)
  const [seenErrorCount, setSeenErrorCount] = useState(0);
  if (errorCount !== seenErrorCount) {
    setSeenErrorCount(errorCount);
    if (errorCount > seenErrorCount) setMinimized(false);
  }

  // 3) Everything succeeded → clear the tray automatically after a short delay.
  useEffect(() => {
    if (isPending || errorCount > 0 || doneCount === 0) return;
    // `clearCompleted` is a stable callback (useCallback with no deps in
    // UploadContext), so listing it here doesn't restart the timer.
    const timer = setTimeout(clearCompleted, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [isPending, errorCount, doneCount, clearCompleted]);

  // 4) Whenever the tray empties (auto-clear, trash button, dismissing items),
  //    go back to compact so the *next* upload doesn't reappear fully open.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) setMinimized(true);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="upload-tray"
          ref={trayRef}
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
          className={cn(
            'fixed z-30 rounded-2xl bg-slate-100 shadow-2xl border border-slate-200 overflow-hidden',
            'transition-[width] duration-200',
            'inset-e-4 sm:inset-e-20 md:inset-e-24 lg:inset-e-28',
            minimized ? 'w-60' : 'w-[min(20rem,calc(100vw-2rem))]'
          )}
        >
          {/* Header */}
          <div
            className={cn(
              'relative flex items-center justify-between gap-2 px-3 py-2 cursor-pointer select-none',
              isPending
                ? 'bg-blue-600 text-white'
                : errorCount > 0
                ? 'bg-red-600 text-white'
                : 'bg-green-600 text-white'
            )}
            onClick={() => setMinimized((m) => !m)}
          >
            <div className="flex min-w-0 items-center gap-2">
              {isPending ? (
                <Loader2 size={16} className="shrink-0 animate-spin" />
              ) : (
                <Upload size={16} className="shrink-0" />
              )}
              <span className="truncate text-sm font-semibold">
                {isPending
                  ? `Uploading ${pendingCount} file${pendingCount !== 1 ? 's' : ''}…${
                      minimized ? ` ${overallProgress}%` : ''
                    }`
                  : errorCount > 0
                  ? `${errorCount} upload${errorCount !== 1 ? 's' : ''} failed`
                  : `${doneCount} upload${doneCount !== 1 ? 's' : ''} complete`}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!isPending && (
                <Button
                  variant="ghost"
                  icon
                  size="xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearCompleted();
                  }}
                  className="rounded text-white hover:bg-white/20"
                  title="Clear completed"
                >
                  <Trash2 size={14} />
                </Button>
              )}
              <Button
                variant="ghost"
                icon
                size="xs"
                className="rounded text-white hover:bg-white/20"
                title={minimized ? 'Expand' : 'Minimize'}
              >
                {minimized ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </Button>
            </div>

            {/* Thin overall progress line, visible while compact */}
            {minimized && isPending && (
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/25">
                <div
                  className="h-full bg-white transition-[width] duration-300"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            )}
          </div>

          {/* Upload list */}
          <AnimatePresence initial={false}>
            {!minimized && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden"
              >
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {uploads.map((item) => (
                    <div key={item.id} className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 shrink-0">{statusIcon(item)}</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">
                            {item.fileName}
                          </p>
                          <p
                            className={cn(
                              'text-xs mt-0.5',
                              item.status === 'error'
                                ? 'text-red-500'
                                : item.status === 'done'
                                ? 'text-green-600'
                                : 'text-slate-500'
                            )}
                          >
                            {statusLabel(item)}
                          </p>
                          {/* Progress bar */}
                          {(item.status === 'uploading' || item.status === 'processing') && (
                            <div className="mt-1.5 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                className="h-full bg-blue-500 rounded-full"
                                initial={{ width: 0 }}
                                animate={{
                                  width:
                                    item.status === 'processing'
                                      ? '100%'
                                      : `${item.progress}%`,
                                }}
                                transition={{ duration: 0.3 }}
                              />
                            </div>
                          )}
                        </div>
                        <div className="shrink-0 flex items-center gap-0.5">
                          {item.status === 'error' && (
                            <Button
                              variant="ghost"
                              icon
                              size="xs"
                              onClick={() => retryUpload(item.id)}
                              className="rounded hover:bg-slate-100 text-blue-500"
                              title="Retry upload"
                            >
                              <RotateCcw size={14} />
                            </Button>
                          )}
                          {(item.status === 'done' || item.status === 'error') && (
                            <Button
                              variant="ghost"
                              icon
                              size="xs"
                              onClick={() => dismissUpload(item.id)}
                              className="rounded hover:bg-slate-100 text-slate-400"
                              title="Dismiss"
                            >
                              <X size={14} />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default UploadTray;
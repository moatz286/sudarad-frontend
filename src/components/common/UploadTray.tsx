// components/common/UploadTray.tsx
// A Gmail-style persistent tray that shows background DICOM upload progress.
// Lives in the Layout so it's visible on every page.

import React, { useState } from 'react';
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
  const { uploads, retryUpload, dismissUpload, clearCompleted, hasPendingUploads } = useUpload();
  const [minimized, setMinimized] = useState(false);

  if (uploads.length === 0) return null;

  const pendingCount = uploads.filter(
    (u) => u.status === 'queued' || u.status === 'uploading' || u.status === 'processing'
  ).length;
  const doneCount    = uploads.filter((u) => u.status === 'done').length;
  const errorCount   = uploads.filter((u) => u.status === 'error').length;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className="fixed bottom-6 right-4 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl bg-slate-100 shadow-2xl border border-slate-200 overflow-hidden sm:right-20 md:right-24 lg:right-28"
    >
      {/* Header */}
      <div
        className={cn(
          'flex items-center justify-between px-4 py-3 cursor-pointer select-none',
          hasPendingUploads
            ? 'bg-blue-600 text-white'
            : errorCount > 0
            ? 'bg-red-600 text-white'
            : 'bg-green-600 text-white'
        )}
        onClick={() => setMinimized((m) => !m)}
      >
        <div className="flex items-center gap-2">
          {hasPendingUploads ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Upload size={16} />
          )}
          <span className="text-sm font-semibold">
            {hasPendingUploads
              ? `Uploading ${pendingCount} file${pendingCount !== 1 ? 's' : ''}…`
              : errorCount > 0
              ? `${errorCount} upload${errorCount !== 1 ? 's' : ''} failed`
              : `${doneCount} upload${doneCount !== 1 ? 's' : ''} complete`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {!hasPendingUploads && (
            <Button
              variant="ghost"
              icon
              size="xs"
              onClick={(e) => {
                e.stopPropagation();
                clearCompleted();
              }}
              className="rounded hover:bg-white/20"
              title="Clear completed"
            >
              <Trash2 size={14} />
            </Button>
          )}
          <Button variant="ghost" icon size="xs" className="rounded hover:bg-white/20">
            {minimized ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </Button>
        </div>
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
  );
};

export default UploadTray;
// contexts/UploadContext.tsx
// Provides a global upload queue so DICOM uploads continue in the background
// while the user navigates away from the upload page.

import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

export type UploadStatus = 'queued' | 'uploading' | 'processing' | 'done' | 'error';

export interface UploadItem {
  id: string;
  fileName: string;
  /** 0–100 */
  progress: number;
  status: UploadStatus;
  error?: string;
  /** study id returned by the server once complete */
  studyId?: string;
}

type UploadFn = (onProgress: (pct: number) => void) => Promise<{ studyId: string }>;

interface UploadContextValue {
  uploads: UploadItem[];
  /** Call this from the upload page to hand off a study upload to the background tray */
  enqueueUpload: (displayName: string, uploadFn: UploadFn) => void;
  retryUpload: (id: string) => void;
  dismissUpload: (id: string) => void;
  clearCompleted: () => void;
  hasPendingUploads: boolean;
}

const UploadContext = createContext<UploadContextValue | null>(null);

export const UploadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const idCounter = useRef(0);
  // Store upload functions outside React state — functions can't be serialised.
  const uploadFnsRef = useRef<Map<string, UploadFn>>(new Map());

  const updateItem = useCallback((id: string, patch: Partial<UploadItem>) => {
    setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }, []);

  const runUpload = useCallback((id: string, uploadFn: UploadFn) => {
    updateItem(id, { status: 'uploading', progress: 0, error: undefined });
    uploadFn((pct) => {
      updateItem(id, { progress: pct, status: 'uploading' });
    })
      .then(({ studyId }) => {
        updateItem(id, { status: 'processing', progress: 100 });
        setTimeout(() => {
          updateItem(id, { status: 'done', studyId });
        }, 1500);
      })
      .catch((err) => {
        updateItem(id, {
          status: 'error',
          error: err instanceof Error ? err.message : 'Upload failed',
        });
      });
  }, [updateItem]);

  const enqueueUpload = useCallback(
    (displayName: string, uploadFn: UploadFn) => {
      const id = `upload-${++idCounter.current}-${Date.now()}`;
      uploadFnsRef.current.set(id, uploadFn);
      setUploads((prev) => [
        ...prev,
        { id, fileName: displayName, progress: 0, status: 'queued' },
      ]);
      runUpload(id, uploadFn);
    },
    [runUpload]
  );

  const retryUpload = useCallback((id: string) => {
    const fn = uploadFnsRef.current.get(id);
    if (!fn) return;
    runUpload(id, fn);
  }, [runUpload]);

  const dismissUpload = useCallback((id: string) => {
    uploadFnsRef.current.delete(id);
    setUploads((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const clearCompleted = useCallback(() => {
    setUploads((prev) => prev.filter((u) => u.status !== 'done' && u.status !== 'error'));
  }, []);

  const hasPendingUploads = uploads.some(
    (u) => u.status === 'queued' || u.status === 'uploading' || u.status === 'processing'
  );

  return (
    <UploadContext.Provider
      value={{ uploads, enqueueUpload, retryUpload, dismissUpload, clearCompleted, hasPendingUploads }}
    >
      {children}
    </UploadContext.Provider>
  );
};

export const useUpload = (): UploadContextValue => {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error('useUpload must be used inside <UploadProvider>');
  return ctx;
};
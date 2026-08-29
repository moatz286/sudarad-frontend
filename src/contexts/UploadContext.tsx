// contexts/UploadContext.tsx
// Provides a global upload queue so DICOM uploads continue in the background
// while the user navigates away from the upload page.

import React, { useCallback, useRef, useState } from 'react';
import { UploadContext, type UploadFn, type UploadItem } from '../hooks/useUpload';

/**
 * Provides the `UploadContext` value backing the global background-upload
 * tray. Each queued item's actual upload function is kept in a `Map` ref
 * (not React state) since functions can't be serialized/diffed the way state
 * is meant to be — only the serializable progress/status metadata lives in
 * `uploads` state, which is what drives re-renders.
 *
 * `runUpload` drives one item through `queued → uploading → processing →
 * done`/`error`; the `processing` step holds for 1.5s after upload completes
 * purely as a UX pause before flipping to `done` (the backend has already
 * finished by then), and `retryUpload` re-invokes the same stored upload
 * function for a failed item.
 */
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
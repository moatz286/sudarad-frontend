// contexts/UploadContext.tsx
// Provides a global upload queue so DICOM uploads continue in the background
// while the user navigates away from the upload page, and persist across a
// page reload — see uploadQueueDb.ts for why IndexedDB (not localStorage) is
// needed to survive a reload mid-upload.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { UploadContext, type StudyUploadInput, type UploadItem } from '../hooks/useUpload';
import { initChunkedUpload, uploadChunk, completeChunkedUpload } from '../api/studies';
import { ensureFreshToken } from '../api/axios';
import {
  type PersistedUpload,
  putUploadRecord,
  updateUploadRecord,
  deleteUploadRecord,
  getAllUploadRecords,
} from '../lib/uploadQueueDb';
import { buildChunkPlan } from '../lib/chunkPlan';

// Only used to size the `totalChunks` estimate `initChunkedUpload` wants up
// front — matches the server's own default. The server's returned
// `chunkSize` (not this constant) drives the actual slicing below.
const INIT_CHUNK_SIZE_ESTIMATE = 1 * 1024 * 1024;

export const UploadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const idCounter = useRef(0);
  // Mirrors IndexedDB in memory so the hot chunk-upload loop below doesn't
  // need a DB round-trip per chunk just to read back its own record.
  const recordsRef = useRef<Map<string, PersistedUpload>>(new Map());

  const updateItem = useCallback((id: string, patch: Partial<UploadItem>) => {
    setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }, []);

  const runChunkedUpload = useCallback((id: string) => {
    const record = recordsRef.current.get(id);
    if (!record) return;

    updateItem(id, { status: 'uploading', error: undefined });

    (async () => {
      await ensureFreshToken();

      let { uploadId, chunkSize } = record;
      if (!uploadId || !chunkSize) {
        let totalChunksCount = 0;
        let totalSize = 0;
        record.files.forEach((f) => {
          totalChunksCount += Math.ceil(f.size / INIT_CHUNK_SIZE_ESTIMATE) || 1;
          totalSize += f.size;
        });

        const initResponse = await initChunkedUpload({
          studyInstanceUID: record.studyInstanceUID,
          totalChunks: totalChunksCount,
          totalSize,
          fileNames: record.fileNames,
          metadata: record.metadata,
        });
        if (!initResponse?.uploadId) {
          throw new Error('Backend did not return a valid upload session ID.');
        }
        uploadId = initResponse.uploadId;
        chunkSize = initResponse.chunkSize;
        record.uploadId = uploadId;
        record.chunkSize = chunkSize;
        await putUploadRecord(record);
      }

      const plan = buildChunkPlan(record.files, chunkSize);
      for (let i = record.completedChunks; i < plan.length; i++) {
        const { fileIndex, chunkIndex, totalChunksForFile } = plan[i];
        const file = record.files[fileIndex];
        const blob = file.slice(chunkIndex * chunkSize, Math.min((chunkIndex + 1) * chunkSize, file.size));

        await uploadChunk(uploadId, chunkIndex, file.name, totalChunksForFile, blob);

        record.completedChunks = i + 1;
        await updateUploadRecord(id, { completedChunks: record.completedChunks });
        updateItem(id, { progress: Math.min(Math.round((record.completedChunks / plan.length) * 98), 98) });
      }

      const study = await completeChunkedUpload(uploadId);
      recordsRef.current.delete(id);
      await deleteUploadRecord(id);
      updateItem(id, { status: 'processing', progress: 100 });
      setTimeout(() => {
        updateItem(id, { status: 'done', studyId: study.id });
      }, 1500);
    })().catch((err) => {
      updateItem(id, {
        status: 'error',
        error: err instanceof Error ? err.message : 'Upload failed',
      });
    });
  }, [updateItem]);

  // Resume any upload left mid-flight by a reload/crash — restores the tray
  // item and continues from the last confirmed chunk.
  useEffect(() => {
    getAllUploadRecords()
      .then((records) => {
        if (records.length === 0) return;
        setUploads((prev) => [
          ...prev,
          ...records.map((r) => ({
            id: r.id,
            fileName: r.displayName,
            progress: r.chunkSize
              ? Math.min(Math.round((r.completedChunks / buildChunkPlan(r.files, r.chunkSize).length) * 98), 98)
              : 0,
            status: 'uploading' as const,
          })),
        ]);
        records.forEach((r) => {
          recordsRef.current.set(r.id, r);
          runChunkedUpload(r.id);
        });
      })
      .catch(() => { /* IndexedDB unavailable (e.g. private browsing) — nothing to resume */ });
    // Intentionally runs once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enqueueStudyUpload = useCallback(
    (displayName: string, input: StudyUploadInput) => {
      const id = `upload-${++idCounter.current}-${Date.now()}`;
      const record: PersistedUpload = {
        id,
        displayName,
        files: input.files,
        fileNames: input.fileNames,
        studyInstanceUID: input.studyInstanceUID,
        metadata: input.metadata,
        completedChunks: 0,
        createdAt: Date.now(),
      };
      recordsRef.current.set(id, record);
      setUploads((prev) => [...prev, { id, fileName: displayName, progress: 0, status: 'queued' }]);

      // Best-effort persistence — an upload still proceeds this session even
      // if IndexedDB is unavailable, it just won't survive a reload.
      putUploadRecord(record).catch(() => {});

      runChunkedUpload(id);
    },
    [runChunkedUpload]
  );

  const retryUpload = useCallback((id: string) => {
    if (!recordsRef.current.has(id)) return;
    runChunkedUpload(id);
  }, [runChunkedUpload]);

  const dismissUpload = useCallback((id: string) => {
    recordsRef.current.delete(id);
    deleteUploadRecord(id).catch(() => {});
    setUploads((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const uploadsRef = useRef(uploads);
uploadsRef.current = uploads;

const clearCompleted = useCallback(() => {
  // Failed items also need their saved record removed, or they resurrect on reload.
  uploadsRef.current
    .filter((u) => u.status === 'error')
    .forEach((u) => {
      recordsRef.current.delete(u.id);
      deleteUploadRecord(u.id).catch(() => {});
    });
  setUploads((prev) => prev.filter((u) => u.status !== 'done' && u.status !== 'error'));
}, []);

  const hasPendingUploads = uploads.some(
    (u) => u.status === 'queued' || u.status === 'uploading' || u.status === 'processing'
  );

  return (
    <UploadContext.Provider
      value={{ uploads, enqueueStudyUpload, retryUpload, dismissUpload, clearCompleted, hasPendingUploads }}
    >
      {children}
    </UploadContext.Provider>
  );
};

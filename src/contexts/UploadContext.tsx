// contexts/UploadContext.tsx
// Provides a global upload queue so DICOM uploads continue in the background
// while the user navigates away from the upload page, and persist across a
// page reload — see uploadQueueDb.ts for why IndexedDB (not localStorage) is
// needed to survive a reload mid-upload.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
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
import { createLimiter } from '../lib/concurrency';

// Only used to size the `totalChunks` estimate `initChunkedUpload` wants up
// front — matches the server's own default. The server's returned
// `chunkSize` (not this constant) drives the actual slicing below.
const INIT_CHUNK_SIZE_ESTIMATE = 1 * 1024 * 1024;

/**
 * Chunk requests in flight at once, across ALL queued uploads. A CT study is
 * hundreds of small files and every file costs at least one request, so
 * sending them strictly one after another made the upload latency-bound (each
 * request's round trip + server time, hundreds of times in a row). The backend
 * already accepts chunks in any order.
 */
const MAX_CONCURRENT_CHUNKS = 6;
/** The resume point is saved at most this often; a crash then re-sends a few chunks, which is harmless (chunk writes are idempotent). */
const PERSIST_INTERVAL_MS = 1000;
/**
 * Studies uploading at once. Every study used to start the moment it was
 * queued, so a batch of 10+ meant dozens of init/complete calls and hundreds
 * of chunk workers fighting over the same connections — the older uploads
 * then timed out ("Network Error"). The rest now wait as "Queued" and start
 * as soon as a slot frees up.
 */
const MAX_CONCURRENT_STUDIES = 3;
/** How long a finished upload stays in the tray before it removes itself. */
const DONE_LINGER_MS = 4000;

/** Prefers the server's own message (e.g. "Study request already has a study uploaded") over axios' generic "Request failed with status code 400". */
const describeUploadError = (err: unknown): string => {
  if (axios.isAxiosError(err)) {
    const serverMessage = err.response?.data?.message;
    if (typeof serverMessage === 'string' && serverMessage) return serverMessage;
    if (Array.isArray(serverMessage) && serverMessage.length) return serverMessage.join(', ');
  }
  return err instanceof Error ? err.message : 'Upload failed';
};

export const UploadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const idCounter = useRef(0);
  // Mirrors IndexedDB in memory so the hot chunk-upload loop below doesn't
  // need a DB round-trip per chunk just to read back its own record.
  const recordsRef = useRef<Map<string, PersistedUpload>>(new Map());
  // One limiter per provider (not module-level) so a stuck request in one
  // provider instance can never starve another.
  const chunkLimiter = useRef(createLimiter(MAX_CONCURRENT_CHUNKS));
  // Caps how many whole studies upload at once; the rest stay "queued".
  const studyLimiter = useRef(createLimiter(MAX_CONCURRENT_STUDIES));

  const updateItem = useCallback((id: string, patch: Partial<UploadItem>) => {
    setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }, []);

  const runChunkedUpload = useCallback((id: string) => {
    const record = recordsRef.current.get(id);
    if (!record) return;

    updateItem(id, { status: 'queued', error: undefined });

    studyLimiter.current(async () => {
      updateItem(id, { status: 'uploading' });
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
      const total = plan.length;

      // Chunks finish out of order, but the persisted resume point must be a
      // CONTIGUOUS prefix ("everything before this index is uploaded"), so it
      // advances only across an unbroken run of completed chunks.
      const done = new Uint8Array(total).fill(1, 0, record.completedChunks);
      let doneCount = record.completedChunks;
      let prefix = record.completedChunks;
      let nextIndex = record.completedChunks;
      let failure: unknown = null;
      let lastPersistAt = 0;
      let persistChain: Promise<void> = Promise.resolve();

      const persistPrefix = (force: boolean) => {
        if (prefix === record.completedChunks) return;
        if (!force && Date.now() - lastPersistAt < PERSIST_INTERVAL_MS) return;
        lastPersistAt = Date.now();
        record.completedChunks = prefix;
        const saved = prefix;
        // Serialized so an older value can never overwrite a newer one.
        persistChain = persistChain
          .then(() => updateUploadRecord(id, { completedChunks: saved }))
          .catch(() => {
            /* best-effort: a missed save only means re-sending a few chunks on resume */
          });
      };

      const sendChunk = async (index: number) => {
        const { fileIndex, chunkIndex, totalChunksForFile } = plan[index];
        const file = record.files[fileIndex];
        const blob = file.slice(chunkIndex * chunkSize, Math.min((chunkIndex + 1) * chunkSize, file.size));
        await uploadChunk(uploadId, chunkIndex, file.name, totalChunksForFile, blob);
      };

      const worker = async () => {
        while (failure === null) {
          const index = nextIndex++;
          if (index >= total) return;
          try {
            await chunkLimiter.current(() => sendChunk(index));
          } catch (err) {
            failure ??= err; // stop every worker from taking more chunks
            return;
          }
          done[index] = 1;
          doneCount++;
          while (prefix < total && done[prefix]) prefix++;
          updateItem(id, { progress: Math.min(Math.round((doneCount / total) * 98), 98) });
          persistPrefix(false);
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(MAX_CONCURRENT_CHUNKS, total - record.completedChunks) }, worker),
      );
      // Save the resume point even on failure, so "retry" continues from it.
      persistPrefix(true);
      await persistChain;
      if (failure !== null) throw failure;

      const study = await completeChunkedUpload(uploadId);
      recordsRef.current.delete(id);
      await deleteUploadRecord(id);
      updateItem(id, { status: 'processing', progress: 100 });
      setTimeout(() => {
        updateItem(id, { status: 'done', studyId: study.id });
        // Finished cases leave the tray on their own — the tray should only
        // ever show what is still uploading or needs attention (failed).
        setTimeout(() => {
          setUploads((prev) => prev.filter((u) => !(u.id === id && u.status === 'done')));
        }, DONE_LINGER_MS);
      }, 1500);
    }).catch((err) => {
      updateItem(id, {
        status: 'error',
        error: describeUploadError(err),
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
            status: 'queued' as const,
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

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { UploadProvider } from './UploadContext';
import { useUpload } from '../hooks/useUpload';
import * as studiesApi from '../api/studies';
import * as uploadQueueDb from '../lib/uploadQueueDb';
import { getAllUploadRecords, type PersistedUpload } from '../lib/uploadQueueDb';
import type { Study } from '../types';

vi.mock('../api/studies', async () => {
  const actual = await vi.importActual<typeof import('../api/studies')>('../api/studies');
  return {
    ...actual,
    initChunkedUpload: vi.fn(),
    uploadChunk: vi.fn(),
    completeChunkedUpload: vi.fn(),
  };
});
vi.mock('../api/axios', async () => {
  const actual = await vi.importActual<typeof import('../api/axios')>('../api/axios');
  return { ...actual, ensureFreshToken: vi.fn().mockResolvedValue(undefined) };
});

function renderUpload() {
  return renderHook(() => useUpload(), { wrapper: UploadProvider });
}

// 1.5 MB and 2.5 MB files with a 1 MB server chunk size -> 2 + 3 = 5 total chunks.
const fileA = new File([new Uint8Array(1.5 * 1024 * 1024)], 'a.dcm');
const fileB = new File([new Uint8Array(2.5 * 1024 * 1024)], 'b.dcm');
const CHUNK_SIZE = 1024 * 1024;

describe('UploadProvider', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    vi.mocked(studiesApi.initChunkedUpload).mockReset();
    vi.mocked(studiesApi.uploadChunk).mockReset();
    vi.mocked(studiesApi.completeChunkedUpload).mockReset();
  });

  it('runs a fresh upload end to end and removes its persisted record on completion', async () => {
    vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
    vi.mocked(studiesApi.uploadChunk).mockResolvedValue({ progress: 0 });
    vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);

    const { result } = renderUpload();

    act(() => {
      result.current.enqueueStudyUpload('Patient X — CT (2 files)', {
        files: [fileA, fileB],
        fileNames: ['a.dcm', 'b.dcm'],
        studyInstanceUID: '1.2.3',
        metadata: { modality: 'CT' },
      });
    });

    await waitFor(() => expect(result.current.uploads[0]?.status).toBe('processing'));

    // 2 chunks for the 1.5MB file + 3 chunks for the 2.5MB file
    expect(studiesApi.uploadChunk).toHaveBeenCalledTimes(5);
    expect(studiesApi.completeChunkedUpload).toHaveBeenCalledWith('srv-1');
    await expect(getAllUploadRecords()).resolves.toEqual([]);

    // The processing -> done transition has a deliberate 1.5s UX pause (see
    // UploadContext.tsx) — give waitFor enough headroom to see it settle.
    await waitFor(() => expect(result.current.uploads[0]?.status).toBe('done'), { timeout: 3000 });
    expect(result.current.uploads[0].studyId).toBe('study-1');
  });

  it('resumes an interrupted upload on mount without re-running init', async () => {
    // getAllUploadRecords is stubbed directly (rather than going through a
    // real put/get IndexedDB round trip) because fake-indexeddb's
    // structured-clone doesn't preserve File/Blob byte size under jsdom —
    // this test is about UploadProvider's resume *wiring*, not that
    // unrelated environment limitation. The exact "skip already-completed
    // chunks" arithmetic is verified precisely, against real File objects,
    // in chunkPlan.test.ts.
    const record: PersistedUpload = {
      id: 'upload-resume',
      displayName: 'Resumed study',
      files: [fileA, fileB],
      fileNames: ['a.dcm', 'b.dcm'],
      studyInstanceUID: '1.2.3',
      metadata: { modality: 'CT' },
      uploadId: 'srv-1',
      chunkSize: CHUNK_SIZE,
      completedChunks: 2, // both chunks of fileA already confirmed
      createdAt: Date.now(),
    };
    vi.spyOn(uploadQueueDb, 'getAllUploadRecords').mockResolvedValueOnce([record]);

    vi.mocked(studiesApi.uploadChunk).mockResolvedValue({ progress: 0 });
    vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);

    const { result } = renderUpload();

    await waitFor(() => expect(result.current.uploads).toHaveLength(1));
    await waitFor(() => expect(result.current.uploads[0].status).toBe('processing'));

    // Only fileB's 3 remaining chunks should be uploaded — not fileA's 2 again.
    expect(studiesApi.initChunkedUpload).not.toHaveBeenCalled();
    expect(studiesApi.uploadChunk).toHaveBeenCalledTimes(3);
    expect(studiesApi.uploadChunk).toHaveBeenCalledWith('srv-1', 0, 'b.dcm', 3, expect.any(Blob));

    vi.mocked(uploadQueueDb.getAllUploadRecords).mockRestore();
  });

  it('marks the item as errored and keeps its record for a retry when a chunk upload fails', async () => {
    vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
    vi.mocked(studiesApi.uploadChunk).mockRejectedValue(new Error('network down'));

    const { result } = renderUpload();

    act(() => {
      result.current.enqueueStudyUpload('Patient X — CT (1 file)', {
        files: [fileA],
        fileNames: ['a.dcm'],
        studyInstanceUID: '1.2.3',
        metadata: { modality: 'CT' },
      });
    });

    await waitFor(() => expect(result.current.uploads[0]?.status).toBe('error'));
    expect(result.current.uploads[0].error).toBe('network down');

    const persisted = await getAllUploadRecords();
    expect(persisted).toHaveLength(1);
    expect(persisted[0].completedChunks).toBe(0);
  });

  it('retryUpload continues the same record instead of restarting init', async () => {
    vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
    vi.mocked(studiesApi.uploadChunk)
      .mockResolvedValueOnce({ progress: 0 })
      .mockRejectedValueOnce(new Error('timeout'));

    const { result } = renderUpload();

    act(() => {
      result.current.enqueueStudyUpload('Patient X — CT (1 file)', {
        files: [fileA],
        fileNames: ['a.dcm'],
        studyInstanceUID: '1.2.3',
        metadata: { modality: 'CT' },
      });
    });

    await waitFor(() => expect(result.current.uploads[0]?.status).toBe('error'));
    expect(studiesApi.uploadChunk).toHaveBeenCalledTimes(2);

    vi.mocked(studiesApi.uploadChunk).mockReset().mockResolvedValue({ progress: 0 });
    vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);

    act(() => {
      result.current.retryUpload(result.current.uploads[0].id);
    });

    await waitFor(() => expect(result.current.uploads[0]?.status).toBe('processing'));

    // Only the second (previously-failed) chunk should be re-sent, not the first again.
    expect(studiesApi.uploadChunk).toHaveBeenCalledTimes(1);
    expect(studiesApi.initChunkedUpload).toHaveBeenCalledTimes(1);
  });

  describe('parallel chunk upload', () => {
    // 20 MB with a 1 MB chunk size -> 20 chunks (stand-in for a study of many files).
    const bigFile = new File([new Uint8Array(20 * 1024 * 1024)], 'big.dcm');

    const trackConcurrency = () => {
      const stats = { active: 0, peak: 0 };
      vi.mocked(studiesApi.uploadChunk).mockImplementation(async () => {
        stats.active++;
        stats.peak = Math.max(stats.peak, stats.active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        stats.active--;
        return { progress: 0 };
      });
      return stats;
    };

    it('sends several chunks at once, up to the limit of 6', async () => {
      vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
      vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);
      const stats = trackConcurrency();

      const { result } = renderUpload();
      act(() => {
        result.current.enqueueStudyUpload('Big', {
          files: [bigFile],
          fileNames: ['big.dcm'],
          studyInstanceUID: '1.2.3',
          metadata: {},
        });
      });
      await waitFor(() => expect(result.current.uploads[0]?.status).toBe('processing'));

      expect(studiesApi.uploadChunk).toHaveBeenCalledTimes(20);
      expect(stats.peak).toBeGreaterThan(1);
      expect(stats.peak).toBeLessThanOrEqual(6);
    });

    it('caps the chunks in flight across several queued uploads, not per upload', async () => {
      vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
      vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);
      const stats = trackConcurrency();

      const { result } = renderUpload();
      act(() => {
        for (const name of ['one', 'two', 'three']) {
          result.current.enqueueStudyUpload(name, {
            files: [bigFile],
            fileNames: ['big.dcm'],
            studyInstanceUID: `1.2.${name}`,
            metadata: {},
          });
        }
      });
      await waitFor(
        () => expect(result.current.uploads.every((u) => u.status === 'processing' || u.status === 'done')).toBe(true),
        { timeout: 5000 },
      );

      expect(studiesApi.uploadChunk).toHaveBeenCalledTimes(60);
      expect(stats.peak).toBeLessThanOrEqual(6);
    });

    it('keeps the resume point at the last CONTIGUOUS chunk when a later one finished but an earlier one failed', async () => {
      const fourChunkFile = new File([new Uint8Array(3.5 * 1024 * 1024)], 'f.dcm');
      vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
      // chunk 0 ok, chunk 1 FAILS, chunks 2 and 3 ok
      vi.mocked(studiesApi.uploadChunk).mockImplementation(async (_id, chunkIndex) => {
        if (chunkIndex === 1) throw new Error('chunk 1 lost');
        return { progress: 0 };
      });

      const { result } = renderUpload();
      act(() => {
        result.current.enqueueStudyUpload('Gap', {
          files: [fourChunkFile],
          fileNames: ['f.dcm'],
          studyInstanceUID: '1.2.3',
          metadata: {},
        });
      });
      await waitFor(() => expect(result.current.uploads[0]?.status).toBe('error'));

      // Chunks 2 and 3 are on the server, but the saved resume point must be 1
      // (everything BEFORE index 1 is done), never 4.
      const [record] = await getAllUploadRecords();
      expect(record.completedChunks).toBe(1);

      // Retrying re-sends 1, 2 and 3 — not 0 — and finishes.
      vi.mocked(studiesApi.uploadChunk).mockReset().mockResolvedValue({ progress: 0 });
      vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);
      act(() => {
        result.current.retryUpload(result.current.uploads[0].id);
      });
      await waitFor(() => expect(result.current.uploads[0]?.status).toBe('processing'));
      expect(vi.mocked(studiesApi.uploadChunk).mock.calls.map((call) => call[1]).sort()).toEqual([1, 2, 3]);
    });

    it('stops handing out new chunks after a failure instead of uploading the rest in the background', async () => {
      vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
      vi.mocked(studiesApi.uploadChunk).mockRejectedValue(new Error('network down'));

      const { result } = renderUpload();
      act(() => {
        result.current.enqueueStudyUpload('Big', {
          files: [bigFile],
          fileNames: ['big.dcm'],
          studyInstanceUID: '1.2.3',
          metadata: {},
        });
      });
      await waitFor(() => expect(result.current.uploads[0]?.status).toBe('error'));
      await new Promise((resolve) => setTimeout(resolve, 30));

      // Only the first wave (at most 6) was attempted, not all 20 chunks.
      expect(vi.mocked(studiesApi.uploadChunk).mock.calls.length).toBeLessThanOrEqual(6);
    });

    it('does not rewrite the saved resume point after every chunk', async () => {
      vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
      vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);
      vi.mocked(studiesApi.uploadChunk).mockResolvedValue({ progress: 0 });
      const spy = vi.spyOn(uploadQueueDb, 'updateUploadRecord');

      const { result } = renderUpload();
      act(() => {
        result.current.enqueueStudyUpload('Big', {
          files: [bigFile],
          fileNames: ['big.dcm'],
          studyInstanceUID: '1.2.3',
          metadata: {},
        });
      });
      await waitFor(() => expect(result.current.uploads[0]?.status).toBe('processing'));

      expect(studiesApi.uploadChunk).toHaveBeenCalledTimes(20);
      expect(spy.mock.calls.length).toBeLessThanOrEqual(3);
      spy.mockRestore();
    });
  });

  it('dismissUpload removes the item and its persisted record', async () => {
    vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
    vi.mocked(studiesApi.uploadChunk).mockImplementation(() => new Promise(() => {})); // never resolves

    const { result } = renderUpload();

    act(() => {
      result.current.enqueueStudyUpload('Patient X — CT (1 file)', {
        files: [fileA],
        fileNames: ['a.dcm'],
        studyInstanceUID: '1.2.3',
        metadata: { modality: 'CT' },
      });
    });

    await waitFor(() => expect(result.current.uploads).toHaveLength(1));

    act(() => {
      result.current.dismissUpload(result.current.uploads[0].id);
    });

    expect(result.current.uploads).toHaveLength(0);
    await expect(getAllUploadRecords()).resolves.toEqual([]);
  });
  it('uploads at most 3 studies at once and keeps the rest queued until a slot frees', async () => {
    let seq = 0;
    vi.mocked(studiesApi.initChunkedUpload).mockImplementation(async () => ({ uploadId: `srv-${++seq}`, chunkSize: CHUNK_SIZE }));
    vi.mocked(studiesApi.uploadChunk).mockImplementation(() => new Promise(() => {})); // never resolves

    const { result } = renderUpload();

    act(() => {
      for (let i = 0; i < 5; i++) {
        result.current.enqueueStudyUpload(`Patient ${i} — CT`, {
          files: [fileA],
          fileNames: ['a.dcm'],
          studyInstanceUID: `1.2.${i}`,
          metadata: { modality: 'CT' },
        });
      }
    });

    await waitFor(() => expect(studiesApi.initChunkedUpload).toHaveBeenCalledTimes(3));
    // Give any (wrongly) eager 4th/5th upload a chance to start.
    await new Promise((r) => setTimeout(r, 50));
    expect(studiesApi.initChunkedUpload).toHaveBeenCalledTimes(3);
    expect(result.current.uploads.filter((u) => u.status === 'uploading')).toHaveLength(3);
    expect(result.current.uploads.filter((u) => u.status === 'queued')).toHaveLength(2);
  });

  it('removes a finished upload from the tray on its own', async () => {
    vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
    vi.mocked(studiesApi.uploadChunk).mockResolvedValue({ progress: 0 });
    vi.mocked(studiesApi.completeChunkedUpload).mockResolvedValue({ id: 'study-1' } as unknown as Study);

    const { result } = renderUpload();

    act(() => {
      result.current.enqueueStudyUpload('Patient X — CT (1 file)', {
        files: [fileA],
        fileNames: ['a.dcm'],
        studyInstanceUID: '1.2.3',
        metadata: { modality: 'CT' },
      });
    });

    await waitFor(() => expect(result.current.uploads[0]?.status).toBe('done'), { timeout: 3000 });
    await waitFor(() => expect(result.current.uploads).toHaveLength(0), { timeout: 6000 });
  }, 12000);

  it('shows the server message, not the generic axios text, when an upload fails', async () => {
    vi.mocked(studiesApi.initChunkedUpload).mockResolvedValue({ uploadId: 'srv-1', chunkSize: CHUNK_SIZE });
    vi.mocked(studiesApi.uploadChunk).mockResolvedValue({ progress: 0 });
    const err = Object.assign(new Error('Request failed with status code 400'), {
      isAxiosError: true,
      response: { status: 400, data: { message: 'Study request already has a study uploaded' } },
    });
    vi.mocked(studiesApi.completeChunkedUpload).mockRejectedValue(err);

    const { result } = renderUpload();

    act(() => {
      result.current.enqueueStudyUpload('Patient X — CT (1 file)', {
        files: [fileA],
        fileNames: ['a.dcm'],
        studyInstanceUID: '1.2.3',
        metadata: { modality: 'CT' },
      });
    });

    await waitFor(() => expect(result.current.uploads[0]?.status).toBe('error'));
    expect(result.current.uploads[0].error).toBe('Study request already has a study uploaded');
  });
});

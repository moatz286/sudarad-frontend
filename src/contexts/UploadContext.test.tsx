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
});

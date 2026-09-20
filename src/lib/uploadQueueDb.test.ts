import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  type PersistedUpload,
  putUploadRecord,
  getAllUploadRecords,
  updateUploadRecord,
  deleteUploadRecord,
} from './uploadQueueDb';

function makeRecord(overrides: Partial<PersistedUpload> = {}): PersistedUpload {
  return {
    id: 'upload-1',
    displayName: 'Patient X — CT (2 files)',
    files: [new File(['a'], 'a.dcm'), new File(['b'], 'b.dcm')],
    fileNames: ['a.dcm', 'b.dcm'],
    studyInstanceUID: '1.2.3',
    metadata: { modality: 'CT' },
    completedChunks: 0,
    createdAt: Date.now(),
    ...overrides,
  };
}

describe('uploadQueueDb', () => {
  beforeEach(() => {
    // Fresh database per test — otherwise records leak across tests since
    // the fake IndexedDB instance persists for the process lifetime.
    vi.stubGlobal('indexedDB', new IDBFactory());
  });

  it('returns an empty array when nothing has been persisted', async () => {
    await expect(getAllUploadRecords()).resolves.toEqual([]);
  });

  it('round-trips a record through put and getAll', async () => {
    const record = makeRecord();

    await putUploadRecord(record);
    const all = await getAllUploadRecords();

    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      id: 'upload-1',
      displayName: record.displayName,
      studyInstanceUID: '1.2.3',
      completedChunks: 0,
    });
    expect(all[0].files).toHaveLength(2);
  });

  it('updateUploadRecord merges a patch into the existing record', async () => {
    await putUploadRecord(makeRecord());

    await updateUploadRecord('upload-1', { completedChunks: 3, uploadId: 'srv-upload-1', chunkSize: 65536 });

    const [record] = await getAllUploadRecords();
    expect(record).toMatchObject({
      completedChunks: 3,
      uploadId: 'srv-upload-1',
      chunkSize: 65536,
      // Untouched fields survive the merge
      displayName: 'Patient X — CT (2 files)',
    });
  });

  it('updateUploadRecord is a no-op when the record was already deleted', async () => {
    await putUploadRecord(makeRecord());
    await deleteUploadRecord('upload-1');

    await expect(updateUploadRecord('upload-1', { completedChunks: 1 })).resolves.toBeUndefined();
    await expect(getAllUploadRecords()).resolves.toEqual([]);
  });

  it('deleteUploadRecord removes only the targeted record', async () => {
    await putUploadRecord(makeRecord({ id: 'upload-1' }));
    await putUploadRecord(makeRecord({ id: 'upload-2' }));

    await deleteUploadRecord('upload-1');

    const all = await getAllUploadRecords();
    expect(all.map((r) => r.id)).toEqual(['upload-2']);
  });
});

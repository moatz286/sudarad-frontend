// lib/uploadQueueDb.ts
// Persists the chunked-upload queue to IndexedDB (not localStorage — the
// actual File/Blob objects need to survive, which localStorage can't hold)
// so a page reload mid-upload can resume from the last completed chunk
// instead of losing the whole upload and forcing the user to reselect files
// and start over. UploadContext is the only consumer.

const DB_NAME = 'sudarad-upload-queue';
const DB_VERSION = 1;
const STORE_NAME = 'pendingUploads';

export interface PersistedUpload {
  id: string;
  displayName: string;
  files: File[];
  fileNames: string[];
  studyInstanceUID: string;
  metadata: Record<string, unknown>;
  /** Set once `initChunkedUpload` succeeds — absent means the upload never got past init and must restart there on resume. */
  uploadId?: string;
  chunkSize?: number;
  totalChunksCount?: number;
  /** How many chunks (in the deterministic file/chunk-index order) have been confirmed uploaded — resume continues from this count. */
  completedChunks: number;
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const request = fn(tx.objectStore(STORE_NAME));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
  });
}

export const putUploadRecord = (record: PersistedUpload): Promise<void> =>
  withStore('readwrite', (store) => store.put(record)).then(() => undefined);

export const getAllUploadRecords = (): Promise<PersistedUpload[]> =>
  withStore('readonly', (store) => store.getAll());

export const deleteUploadRecord = (id: string): Promise<void> =>
  withStore('readwrite', (store) => store.delete(id)).then(() => undefined);

/** Merges `patch` into the stored record for `id` — a no-op if the record was already removed (e.g. dismissed mid-write). */
export async function updateUploadRecord(
  id: string,
  patch: Partial<PersistedUpload>,
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getRequest = store.get(id);
    getRequest.onsuccess = () => {
      const existing = getRequest.result as PersistedUpload | undefined;
      if (existing) {
        store.put({ ...existing, ...patch });
      }
    };
    getRequest.onerror = () => reject(getRequest.error);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

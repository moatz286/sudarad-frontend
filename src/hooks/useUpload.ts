import { createContext, useContext } from 'react';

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

/** Everything `UploadContext` needs to drive (and, if interrupted, resume) a study's chunked upload — the raw files rather than a pre-built request, since the context itself now owns the init/chunk/complete sequence so it can persist progress between chunks. */
export interface StudyUploadInput {
  files: File[];
  fileNames: string[];
  studyInstanceUID: string;
  metadata: Record<string, unknown>;
}

export interface UploadContextValue {
  uploads: UploadItem[];
  /** Call this from the upload page to hand off a study upload to the background tray. Persisted to IndexedDB so it survives a reload — see `lib/uploadQueueDb.ts`. */
  enqueueStudyUpload: (displayName: string, input: StudyUploadInput) => void;
  retryUpload: (id: string) => void;
  dismissUpload: (id: string) => void;
  clearCompleted: () => void;
  hasPendingUploads: boolean;
}

export const UploadContext = createContext<UploadContextValue | null>(null);

/**
 * Accesses the background upload tray (queue of in-flight/completed study
 * uploads that persists across route navigation). Must be used within an
 * `<UploadProvider>` — throws otherwise, which usually means the provider is
 * missing from the component tree rather than a real runtime condition to
 * handle.
 */
export const useUpload = (): UploadContextValue => {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error('useUpload must be used inside <UploadProvider>');
  return ctx;
};

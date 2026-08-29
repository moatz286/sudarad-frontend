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

/** A function that performs the actual upload, reporting progress via `onProgress`, and resolves with the created study's id. */
export type UploadFn = (onProgress: (pct: number) => void) => Promise<{ studyId: string }>;

export interface UploadContextValue {
  uploads: UploadItem[];
  /** Call this from the upload page to hand off a study upload to the background tray */
  enqueueUpload: (displayName: string, uploadFn: UploadFn) => void;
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

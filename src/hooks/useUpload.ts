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

export const useUpload = (): UploadContextValue => {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error('useUpload must be used inside <UploadProvider>');
  return ctx;
};

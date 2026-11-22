/**
 * Client for studies: the chunked DICOM upload pipeline (`init`/`uploadChunk`/
 * `complete`), study listing/lookup, the claim/start workflow a radiologist
 * uses to pick up work, and fetching the short-lived tokens/URLs needed to
 * open a study in the DICOM viewer.
 */
import axios from 'axios';
import api, { ensureFreshToken } from './axios';
import type { PendingReleaseItem, ReleaseStatusInfo, Study } from '../types';

export interface StudyFilters {
  status?: string;
  modality?: string;
  isUrgent?: boolean;
  startDate?: string;
  endDate?: string;
  /** Single search box: Study Instance UID substring OR exact patient ID
   *  match — patientId is encrypted at rest server-side, so a partial name/ID
   *  search isn't possible (see FindStudiesQueryDto on the backend). */
  search?: string;
  page?: number;
  limit?: number;
  [key: string]: string | number | boolean | undefined;
}

export interface StudyListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }
  return payload as T;
};


/** Starts a chunked upload session for a study, returning the `uploadId` to pass to `uploadChunk`/`completeChunkedUpload` and the server-assigned `chunkSize` to split the files into. */
export const initChunkedUpload = async (data: {
  studyInstanceUID: string;
  totalChunks: number;
  totalSize: number;
  fileNames: string[];
  metadata: Record<string, unknown>;
}): Promise<{ uploadId: string; chunkSize: number }> => {
  const response = await api.post('/studies/chunk/init', data, {
    timeout: 30000,
  });
  return extractData(response);
};

/**
 * Tells the backend all chunks have been uploaded so it can assemble them
 * into the final study. Retries on the specific 400 "Incomplete upload"
 * error (with a linearly increasing delay) because GCS's object listing is
 * eventually consistent — right after the last chunk lands, a listing call
 * can momentarily still show it missing.
 */
export const completeChunkedUpload = async (uploadId: string, maxRetries = 3): Promise<Study> => {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await api.post('/studies/chunk/complete', { uploadId }, {
        timeout: 120000,
      });
      return extractData(response);
    } catch (err) {
      lastError = err;
      // Backend returns 400 "Incomplete upload" when GCS listing hasn't caught up yet.
      // Retry a few times with increasing delay before giving up.
      const message = axios.isAxiosError(err) ? err.response?.data?.message : undefined;
      const isIncomplete =
        axios.isAxiosError(err) &&
        err.response?.status === 400 &&
        typeof message === 'string' &&
        message.includes('Incomplete upload');

      if (isIncomplete && attempt < maxRetries) {
        await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
};

/**
 * Uploads a single chunk of a study file. Before each attempt it:
 * 1. Calls {@link ensureFreshToken} so a long upload doesn't hit a 401 mid-chunk.
 * 2. Gzip-compresses the chunk client-side via the streaming `CompressionStream`
 *    API to cut bandwidth for large DICOM files.
 * 3. Sends it as multipart form data alongside the upload/chunk metadata.
 *
 * On failure it retries up to `maxRetries` times: immediately (after a fresh
 * token) on a 401, or with exponential backoff on aborted/network/timeout
 * errors. Non-retryable errors (e.g. 4xx validation failures) are thrown
 * immediately.
 *
 * @returns The server's running progress percentage for this upload.
 */
export const uploadChunk = async (
  uploadId: string,
  chunkIndex: number,
  fileName: string,
  totalChunks: number,
  chunk: Blob,
  maxRetries = 3
): Promise<{ progress: number }> => {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      await ensureFreshToken();

      const compressed = await new Promise<Blob>((resolve, reject) => {
        const stream = new CompressionStream('gzip');
        const writer = stream.writable.getWriter();
        const reader = stream.readable.getReader();
        const chunks: BlobPart[] = [];
        reader.read().then(function pump({ done, value }): Promise<void> {
          if (done) { resolve(new Blob(chunks)); return Promise.resolve(); }
          chunks.push(value as Uint8Array<ArrayBuffer>);
          return reader.read().then(pump);
        }).catch(reject);
        chunk.arrayBuffer()
          .then((buf) => writer.write(new Uint8Array(buf)))
          .then(() => writer.close())
          .catch(reject);
      });

      const formData = new FormData();
      formData.append('chunk', compressed, fileName);
      formData.append('uploadId', uploadId);
      formData.append('chunkIndex', chunkIndex.toString());
      formData.append('fileName', fileName);
      formData.append('totalChunks', totalChunks.toString());

      const response = await api.post('/studies/chunk/upload', formData, { timeout: 90000 });

      return extractData(response);
    } catch (err) {
      lastError = err;

      if (axios.isAxiosError(err) && err.response?.status === 401 && attempt < maxRetries) {
        await ensureFreshToken();
        continue;
      }

      const isRetryable =
        axios.isAxiosError(err) &&
        (err.message === 'Request aborted' ||
          err.code === 'ECONNABORTED' ||
          err.code === 'ERR_NETWORK' ||
          (!err.response && attempt < maxRetries));

      if (isRetryable && attempt < maxRetries) {
        await new Promise((res) => setTimeout(res, 1000 * Math.pow(2, attempt)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
};



export const getStudies = async (filters?: StudyFilters): Promise<{ data: Study[]; meta: StudyListMeta }> => {
  const response = await api.get('/studies', { params: filters });
  const data = Array.isArray(response.data?.data) ? response.data.data : [];
  const meta: StudyListMeta = response.data?.meta ?? { total: data.length, page: 1, limit: data.length || 20, totalPages: 1 };
  return { data, meta };
};

export const getCenterStudies = async (centerId: string, filters?: StudyFilters): Promise<{ data: Study[]; meta: StudyListMeta }> => {
  const response = await api.get(`/studies/center/${centerId}`, { params: filters });
  const data = Array.isArray(response.data?.data) ? response.data.data : [];
  const meta: StudyListMeta = response.data?.meta ?? { total: data.length, page: 1, limit: data.length || 20, totalPages: 1 };
  return { data, meta };
};

export const getStudyById = async (id: string): Promise<Study> => {
  const response = await api.get(`/studies/${id}`);
  return extractData<Study>(response);
};

/** Radiologist claims an available study, assigning it to themself. */
export const claimStudy = async (studyId: string): Promise<Study> => {
  const response = await api.post(`/studies/${studyId}/claim`);
  return extractData(response);
};

/** Marks a claimed study as actively being read/reported on. */
export const startStudy = async (studyId: string): Promise<Study> => {
  const response = await api.post(`/studies/${studyId}/start`);
  return extractData(response);
};

export const deleteStudy = async (studyId: string): Promise<void> => {
  await api.delete(`/studies/${studyId}`);
};

/** Soft-cancels a study (sets status to CANCELLED, keeps the record for audit) — unlike {@link deleteStudy}, which permanently destroys it and every dependent record. Requires a reason. */
export const cancelStudy = async (studyId: string, reason: string): Promise<Study> => {
  const response = await api.post(`/studies/${studyId}/cancel`, { reason });
  return extractData(response);
};

export const updateStudy = async (studyId: string, data: Partial<Study>): Promise<Study> => {
  const response = await api.patch(`/studies/${studyId}`, data, { timeout: 30000 });

  return extractData(response);
};

/** Fetches a short-lived DICOM access token plus the viewer/DICOMweb endpoints needed to open a study in the OHIF-based viewer. `iframeViewerUrl`/`viewerToken` are for the embedded-iframe (postMessage) auth path; `viewerUrl`/`configUrl` are the self-contained, token-in-URL variant for contexts with no postMessage channel back to us (opening in a new tab, QR-code scans). */
export const getStudyDicomToken = async (studyId: string): Promise<{
  studyInstanceUID: string;
  viewerUrl: string;
  configUrl: string;
  iframeViewerUrl: string;
  viewerToken: string;
  dicomWebRoot?: string;
  wadoUriRoot?: string;
  qidoRoot?: string;
  wadoRoot?: string;
}> => {
  const response = await api.get(`/dicom/token/study/${studyId}`);
  return extractData(response);
};

export interface WeasisLaunchLink {
  launchUrl: string;
  expiresAt: string;
}

/** Requests a one-time native Weasis launch URI for an authorized study. */
export const getWeasisLaunchLink = async (
  studyInstanceUID: string,
): Promise<WeasisLaunchLink> => {
  const response = await api.get('/dicom/weasis/launch-link', {
    params: { studyInstanceUid: studyInstanceUID },
  });
  return extractData<WeasisLaunchLink>(response);
};

/** Fetches a URL (encoded as a QR code by the caller) that opens the study's viewer on another device — used to hand off viewing to e.g. a tablet at bedside. */
export const getViewerQrUrl = async (studyId: string): Promise<string> => {
  const response = await api.get(`/studies/${studyId}/viewer-qr`);
  const data = extractData<{ url: string }>(response);
  return data.url;
};

/**
 * Downloads a study as a ZIP of raw .dcm files and saves it via the browser's
 * normal download flow, for opening in a desktop viewer (e.g. RadiAnt) that
 * has no WADO-RS support. There's no way to auto-launch the desktop app
 * pointed at the saved file — browsers don't expose the download's local
 * path to JS — so this is "download, then open manually" rather than a true
 * one-click handoff.
 */
export const downloadStudyForDesktopViewer = async (
  studyId: string,
  studyInstanceUID: string,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
): Promise<void> => {
  // The download response streams a ZIP whose final size isn't known until
  // it finishes, so it can't carry a real Content-Length for onDownloadProgress
  // to compute a percentage against. download-info's estimate (first
  // instance's size × instance count) stands in for that — close enough in
  // practice since instances within one study are near-identical in size —
  // and progress is capped below 100% until the request actually completes,
  // since the estimate can run a little ahead or behind the real total.
  let estimatedTotalBytes: number | null = null;
  try {
    const infoResponse = await api.get(`/dicom/${studyId}/download-info`, { signal });
    estimatedTotalBytes = extractData<{ estimatedTotalBytes: number | null }>(infoResponse).estimatedTotalBytes;
  } catch (err) {
    if (axios.isCancel(err)) throw err;
    // No estimate — progress just won't be reported until completion.
  }

  const response = await api.get(`/dicom/${studyId}/download`, {
    responseType: 'blob',
    timeout: 300000,
    signal,
    onDownloadProgress: estimatedTotalBytes
      ? (event) => {
          const percent = Math.min(99, Math.round((event.loaded / estimatedTotalBytes!) * 100));
          onProgress?.(percent);
        }
      : undefined,
  });
  onProgress?.(100);

  const url = URL.createObjectURL(response.data as Blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${studyInstanceUID}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/** Studies in the caller's own center with a finalized report awaiting release to the patient. */
export const getPendingRelease = async (page = 1, limit = 20): Promise<{ data: PendingReleaseItem[]; meta: StudyListMeta }> => {
  const response = await api.get('/studies/pending-release', { params: { page, limit } });
  const data = extractData<PendingReleaseItem[]>(response);
  const meta: StudyListMeta = response.data?.meta ?? { total: data.length, page, limit, totalPages: 1 };
  return { data, meta };
};

export const getReleaseStatus = async (studyId: string): Promise<ReleaseStatusInfo> => {
  const response = await api.get(`/studies/${studyId}/release`);
  return extractData(response);
};

/** Records patient consent ahead of release — required before a study can auto-release under the center's AUTO_ON_FINALIZE policy. */
export const captureConsent = async (studyId: string): Promise<ReleaseStatusInfo> => {
  const response = await api.post(`/studies/${studyId}/consent`);
  return extractData(response);
};

export const releaseStudy = async (studyId: string, consentConfirmed: boolean): Promise<ReleaseStatusInfo> => {
  const response = await api.post(`/studies/${studyId}/release`, { consentConfirmed });
  return extractData(response);
};

export const bulkReleaseStudies = async (
  studyIds: string[],
  consentConfirmed: boolean,
): Promise<Array<{ id: string; success: boolean; error?: string }>> => {
  const response = await api.post('/studies/release/bulk', { studyIds, consentConfirmed });
  return extractData(response);
};

export const revokeRelease = async (studyId: string, reason: string): Promise<ReleaseStatusInfo> => {
  const response = await api.post(`/studies/${studyId}/revoke`, { reason });
  return extractData(response);
};


/** Summary of an open study a follow-up scan can be attached to. */
export interface FollowUpCandidate {
  id: string;
  studyInstanceUID: string;
  modality: string;
  modalitySubtype?: string;
  description?: string;
  status: string;
  createdAt: string;
}

/**
 * Lists the center's open studies for a given patient that a new scan could
 * follow up (e.g. the same exam repeated with contrast). Pass the chosen
 * study's id as `followUpOfStudyId` when creating the study request.
 */
export const getFollowUpCandidates = async (
  patientId: string,
): Promise<FollowUpCandidate[]> => {
  const res = await api.get<{ data?: FollowUpCandidate[] } | FollowUpCandidate[]>(
    '/studies/follow-up-candidates',
    { params: { patientId } },
  );
  const body = res.data;
  if (body && typeof body === 'object' && 'data' in body && Array.isArray(body.data))
    return body.data;
  return Array.isArray(body) ? body : [];
};

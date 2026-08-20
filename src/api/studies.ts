import axios from 'axios';
import api, { ensureFreshToken } from './axios';
import type { Study } from '../types';

export interface StudyFilters {
  status?: string;
  modality?: string;
  [key: string]: string | undefined;
}

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }
  return payload as T;
};


export const uploadStudyStream = async (
  files: File[],
  metadata: {
    studyInstanceUID: string;
    patientId: string;
    patientName: string;
    patientAge?: number;
    patientGender?: string;
    modality: string;
    description?: string;
    isTumorCase: boolean;
    centerId: string;
  },
  onProgress?: (progress: number) => void
): Promise<Study> => {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('metadata', JSON.stringify(metadata));
    formData.append('studyInstanceUID', metadata.studyInstanceUID);
    formData.append('patientId', metadata.patientId);
    formData.append('patientName', metadata.patientName);
    if (metadata.patientAge) formData.append('patientAge', metadata.patientAge.toString());
    if (metadata.patientGender) formData.append('patientGender', metadata.patientGender);
    formData.append('modality', metadata.modality);
    if (metadata.description) formData.append('description', metadata.description);
    formData.append('isTumorCase', metadata.isTumorCase.toString());
    formData.append('centerId', metadata.centerId);

    files.forEach(file => {
      formData.append('dicomFiles', file);
    });

    const apiBase = import.meta.env.VITE_API_URL || 'https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1';
    const url = `${apiBase}/studies/stream`;

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);

    const token = localStorage.getItem('accessToken');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.timeout = 30 * 60 * 1000;

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const percentComplete = Math.round((event.loaded / event.total) * 100);
        onProgress(percentComplete);
      }
    });

    xhr.onload = () => {
      if (xhr.status === 201 || xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText);
          resolve(extractData(response));
        } catch {
          reject(new Error('Invalid response from server'));
        }
      } else {
        let errorMessage = `Upload failed with status ${xhr.status}`;
        try {
          const errorResponse = JSON.parse(xhr.responseText);
          errorMessage = errorResponse.message || errorMessage;
        } catch {
          // xhr.responseText wasn't valid JSON — keep the generic errorMessage
        }
        reject(new Error(errorMessage));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during upload'));
    };

    xhr.send(formData);
  });
};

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



export const getUploadStatus = async (uploadId: string) => {
  const response = await api.get(`/studies/chunk/status/${uploadId}`, {
    timeout: 10000,
  });
  return extractData(response);
};

export const getStudies = async (filters?: StudyFilters): Promise<Study[]> => {
  const response = await api.get('/studies', { params: filters });
  return extractData<Study[]>(response);
};

export const getCenterStudies = async (centerId: string, filters?: StudyFilters): Promise<Study[]> => {
  const response = await api.get(`/studies/center/${centerId}`, { params: filters });
  return extractData<Study[]>(response);
};

export const getRadiologistStudies = async (radiologistId: string, filters?: StudyFilters): Promise<Study[]> => {
  const response = await api.get(`/studies/radiologist/${radiologistId}`, { params: filters });
  return extractData<Study[]>(response);
};

export const getStudyById = async (id: string): Promise<Study> => {
  const response = await api.get(`/studies/${id}`);
  return extractData<Study>(response);
};

export const claimStudy = async (studyId: string): Promise<Study> => {
  const response = await api.post(`/studies/${studyId}/claim`);
  return extractData(response);
};

export const cancelClaim = async (studyId: string, reason?: string): Promise<Study> => {
  const response = await api.post(`/studies/${studyId}/cancel-claim`, { reason });
  return extractData(response);
};

export const startStudy = async (studyId: string): Promise<Study> => {
  const response = await api.post(`/studies/${studyId}/start`);
  return extractData(response);
};

export const completeStudy = async (studyId: string): Promise<Study> => {
  const response = await api.post(`/studies/${studyId}/complete`);
  return extractData(response);
};

export const deleteStudy = async (studyId: string): Promise<void> => {
  await api.delete(`/studies/${studyId}`);
};

export const updateStudy = async (studyId: string, data: Partial<Study>): Promise<Study> => {
  const response = await api.patch(`/studies/${studyId}`, data, { timeout: 30000 });

  return extractData(response);
};

export const getGoogleDicomToken = async (): Promise<{
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}> => {
  const response = await api.get('/dicom/token');
  return extractData(response);
};

export const getStudyDicomToken = async (studyId: string): Promise<{
  accessToken: string;
  studyInstanceUID: string;
  viewerUrl: string;
  configUrl: string;
  dicomWebRoot?: string;
  wadoUriRoot?: string;
  qidoRoot?: string;
  wadoRoot?: string;
}> => {
  const response = await api.get(`/dicom/token/study/${studyId}`);
  return extractData(response);
};

export const getOhifViewerUrl = async (studyId: string): Promise<{
  viewerUrl: string;
  studyInstanceUID: string;
  tokenExpiry: number;
}> => {
  const response = await api.get(`/dicom/viewer-url/${studyId}`);
  return extractData(response);
};

export const getViewerQrUrl = async (studyId: string): Promise<string> => {
  const response = await api.get(`/studies/${studyId}/viewer-qr`);
  const data = extractData<{ url: string }>(response);
  return data.url;
};

export const getDirectDicomToken = async (): Promise<{
  accessToken: string;
  ohifViewerUrl: string;
}> => {
  const response = await api.get('/dicom/token');
  return extractData(response);
};



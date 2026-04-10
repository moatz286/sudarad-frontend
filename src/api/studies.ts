// src/api/studies.ts
import api from './axios';
import type { Study } from '../types';

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }
  return payload as T;
};

// src/api/studies.ts - Add this function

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
    
    // Add metadata as JSON string
    formData.append('metadata', JSON.stringify(metadata));
    
    // Add individual fields (alternative approach)
    formData.append('studyInstanceUID', metadata.studyInstanceUID);
    formData.append('patientId', metadata.patientId);
    formData.append('patientName', metadata.patientName);
    if (metadata.patientAge) formData.append('patientAge', metadata.patientAge.toString());
    if (metadata.patientGender) formData.append('patientGender', metadata.patientGender);
    formData.append('modality', metadata.modality);
    if (metadata.description) formData.append('description', metadata.description);
    formData.append('isTumorCase', metadata.isTumorCase.toString());
    formData.append('centerId', metadata.centerId);
    
    // Add all files
    files.forEach(file => {
      formData.append('dicomFiles', file);
    });
    
    // Use the full URL with the API base
    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';
    const url = `${apiBase}/studies/stream`;
    
    console.log('Uploading to URL:', url);
    
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    
    // Set auth token
    const token = localStorage.getItem('accessToken');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    
    // Track progress
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const percentComplete = Math.round((event.loaded / event.total) * 100);
        onProgress(percentComplete);
      }
    });
    
    xhr.onload = () => {
      console.log('Upload response status:', xhr.status);
      console.log('Upload response:', xhr.responseText);
      
      if (xhr.status === 201 || xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText);
          resolve(extractData(response));
        } catch (e) {
          reject(new Error('Invalid response from server'));
        }
      } else {
        let errorMessage = `Upload failed with status ${xhr.status}`;
        try {
          const errorResponse = JSON.parse(xhr.responseText);
          errorMessage = errorResponse.message || errorMessage;
        } catch (e) {}
        reject(new Error(errorMessage));
      }
    };
    
    xhr.onerror = () => {
      reject(new Error('Network error during upload'));
    };
    
    xhr.send(formData);
  });
};

// Chunked upload functions (RECOMMENDED for large studies)
export const initChunkedUpload = async (data: {
  studyInstanceUID: string;
  totalChunks: number;
  totalSize: number;
  fileNames: string[];
  metadata: any;
}): Promise<{ uploadId: string; chunkSize: number }> => {
  const response = await api.post('/studies/chunk/init', data, {
    timeout: 30000, // 30 seconds for initialization
  });
  return extractData(response);
};

export const uploadChunk = async (
  uploadId: string,
  chunkIndex: number,
  fileName: string,
  totalChunks: number,
  chunk: Blob
): Promise<{ progress: number }> => {
  const formData = new FormData();
  formData.append('chunk', chunk);
  formData.append('uploadId', uploadId);
  formData.append('chunkIndex', chunkIndex.toString());
  formData.append('fileName', fileName);
  formData.append('totalChunks', totalChunks.toString());
  
  const response = await api.post('/studies/chunk/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000, // 60 seconds per chunk
  });
  return extractData(response);
};

export const completeChunkedUpload = async (uploadId: string): Promise<Study> => {
  const response = await api.post('/studies/chunk/complete', { uploadId }, {
    timeout: 120000, // 2 minutes for completion
  });
  return extractData(response);
};

export const getUploadStatus = async (uploadId: string) => {
  const response = await api.get(`/studies/chunk/status/${uploadId}`, {
    timeout: 10000,
  });
  return extractData(response);
};

// Batch upload (for smaller studies)
export const uploadStudyBatch = async (formData: FormData, onProgress?: (progress: number) => void): Promise<Study> => {
  const response = await api.post('/studies/batch', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 300000, // 5 minutes timeout
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percentCompleted = Math.round(
          (progressEvent.loaded * 100) / progressEvent.total
        );
        onProgress(percentCompleted);
      }
    },
  });
  return extractData<Study>(response);
};

// Legacy functions
export const getStudies = async (filters?: any): Promise<Study[]> => {
  const response = await api.get('/studies', { params: filters });
  return extractData<Study[]>(response);
};

export const getCenterStudies = async (centerId: string, filters?: any): Promise<Study[]> => {
  const response = await api.get(`/studies/center/${centerId}`, { params: filters });
  return extractData<Study[]>(response);
};

export const getRadiologistStudies = async (radiologistId: string, filters?: any): Promise<Study[]> => {
  const response = await api.get(`/studies/radiologist/${radiologistId}`, { params: filters });
  return extractData<Study[]>(response);
};

export const getStudyById = async (id: string): Promise<Study> => {
  const response = await api.get(`/studies/${id}`);
  return extractData<Study>(response);
};

export const claimStudy = async (studyId: string): Promise<any> => {
  const response = await api.post(`/studies/${studyId}/claim`);
  return extractData(response);
};

export const startStudy = async (studyId: string): Promise<any> => {
  const response = await api.post(`/studies/${studyId}/start`);
  return extractData(response);
};

export const completeStudy = async (studyId: string): Promise<any> => {
  const response = await api.post(`/studies/${studyId}/complete`);
  return extractData(response);
};

export const uploadStudy = async (formData: FormData): Promise<Study> => {
  const response = await api.post('/studies', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return extractData<Study>(response);
};

// Add to src/api/studies.ts

export const deleteStudy = async (studyId: string): Promise<void> => {
  await api.delete(`/studies/${studyId}`);
};

export const updateStudy = async (studyId: string, data: Partial<Study>): Promise<Study> => {
  const response = await api.patch(`/studies/${studyId}`, data);
  return extractData(response);
};

export const getDicomUrls = async (studyId: string): Promise<string[]> => {
  const response = await api.get(`/studies/${studyId}/dicom-urls`);
  const data = extractData<{ urls: string[] }>(response);
  return data.urls;
};
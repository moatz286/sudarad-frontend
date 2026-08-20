import api from './axios';
import type { StudyRequest, StudyRequestStatus } from '../types';

const extract = <T>(res: { data: unknown }): T => {
  const d = res.data;
  return (d && typeof d === 'object' && 'data' in d ? (d as { data: T }).data : d) as T;
};

export const createStudyRequest = async (
  data: {
    patientName: string;
    patientId?: string;
    patientAge?: number;
    patientGender?: string;
    modality: string;
    modalitySubtype?: string;
    clinicalData: string;
    clinicalQuestion: string;
    notes?: string;
  },
  imageFile?: File,
  patientDocFile?: File,
): Promise<StudyRequest> => {
  const formData = new FormData();
  Object.entries(data).forEach(([k, v]) => {
    if (v !== undefined && v !== null) formData.append(k, String(v));
  });
  if (imageFile) formData.append('requestImage', imageFile);
  if (patientDocFile) formData.append('patientDoc', patientDocFile);
  const res = await api.post('/study-requests', formData);
  return extract<StudyRequest>(res);
};

export const getStudyRequests = async (status?: StudyRequestStatus): Promise<StudyRequest[]> => {
  const res = await api.get('/study-requests', { params: status ? { status } : undefined });
  return extract<StudyRequest[]>(res);
};

export const getStudyRequestById = async (id: string): Promise<StudyRequest> => {
  const res = await api.get(`/study-requests/${id}`);
  return extract<StudyRequest>(res);
};

export const updateStudyRequest = async (
  id: string,
  data: { clinicalData?: string; clinicalQuestion?: string; notes?: string },
): Promise<StudyRequest> => {
  const res = await api.patch(`/study-requests/${id}`, data);
  return extract<StudyRequest>(res);
};

export const cancelStudyRequest = async (id: string): Promise<StudyRequest> => {
  const res = await api.delete(`/study-requests/${id}`);
  return extract<StudyRequest>(res);
};

export const linkStudyToRequest = async (requestId: string, studyId: string): Promise<StudyRequest> => {
  const res = await api.post(`/study-requests/${requestId}/link-study`, { studyId });
  return extract<StudyRequest>(res);
};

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
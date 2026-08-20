import api from './axios';
import type { Radiologist, RadiologistProfileData, UpdateRadiologistProfilePayload } from '../types';

export interface CreateRadiologistData {
  licenseNumber: string;
  specialization: string[];
  workPreference: 'PER_CASE' | 'CONTRACTED';
  specialInterests: string[];
  bio?: string;
}

export interface PerformanceMetrics {
  totalReports: number;
  completedReports: number;
  completionRate: number;
  averageRating: number;
  totalEarnings: number;
  currentTier: string;
  availableSlots: number;
}

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

export const createProfile = async (data: CreateRadiologistData): Promise<Radiologist> => {
  const response = await api.post('/radiologists', data);
  return extractData<Radiologist>(response);
};

export const getMyProfile = async (): Promise<RadiologistProfileData> => {
  const response = await api.get('/radiologists/my-profile');
  return extractData<RadiologistProfileData>(response);
};

export const updateProfile = async (data: UpdateRadiologistProfilePayload): Promise<RadiologistProfileData> => {
  const response = await api.patch('/radiologists/my-profile', data);
  return extractData<RadiologistProfileData>(response);
};

export const uploadCertificate = async (file: File): Promise<{ url: string }> => {
  const formData = new FormData();
  // Do NOT set Content-Type manually — axios auto-sets multipart/form-data with
  // the correct boundary when passed a FormData object; a manual header omits the
  // boundary and causes multer to crash with 500.
  formData.append('file', file);

  const response = await api.post('/radiologists/upload-certificate', formData);

  return extractData<{ url: string }>(response);
};

export const getAvailableSlots = async (): Promise<Record<string, unknown>> => {
  const response = await api.get('/radiologists/slots');
  return extractData(response);
};

export const getPerformance = async (): Promise<PerformanceMetrics> => {
  const response = await api.get('/radiologists/performance');
  return extractData(response);
};

export const searchRadiologists = async (params: Record<string, string | undefined>): Promise<Radiologist[]> => {
  const response = await api.get('/radiologists/search', { params });
  return extractData<Radiologist[]>(response);
};
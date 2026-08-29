/** Client for a radiologist's own profile: fetching/updating it, uploading verification certificates, and reading performance metrics. */
import api from './axios';
import type { RadiologistProfileData, UpdateRadiologistProfilePayload } from '../types';

export interface PerformanceMetrics {
  totalReports: number;
  completedReports: number;
  completionRate: number;
  averageRating: number;
  totalEarnings: number;
  currentTier: string;
  availableSlots: number;
}

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

export const getMyProfile = async (): Promise<RadiologistProfileData> => {
  const response = await api.get('/radiologists/my-profile');
  return extractData<RadiologistProfileData>(response);
};

export const updateProfile = async (data: UpdateRadiologistProfilePayload): Promise<RadiologistProfileData> => {
  const response = await api.patch('/radiologists/my-profile', data);
  return extractData<RadiologistProfileData>(response);
};

/** Uploads a verification certificate (e.g. board certification) as multipart form data and returns its stored URL. */
export const uploadCertificate = async (file: File): Promise<{ url: string }> => {
  const formData = new FormData();
  // Do NOT set Content-Type manually — axios auto-sets multipart/form-data with
  // the correct boundary when passed a FormData object; a manual header omits the
  // boundary and causes multer to crash with 500.
  formData.append('file', file);

  const response = await api.post('/radiologists/upload-certificate', formData);

  return extractData<{ url: string }>(response);
};

/** Fetches the current radiologist's report throughput, completion rate, rating, earnings, tier, and available slot count. */
export const getPerformance = async (): Promise<PerformanceMetrics> => {
  const response = await api.get('/radiologists/performance');
  return extractData(response);
};

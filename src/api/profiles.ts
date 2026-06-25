import api from './axios';
import type {
  CenterAdminProfile,
  ProfileData,
  RadiologistProfileData,
  SystemAdminProfile,
  UpdateCenterAdminProfilePayload,
  UpdateRadiologistProfilePayload,
  UpdateSystemAdminProfilePayload,
  UserRole,
} from '../types';

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

export const getMyProfile = async (): Promise<ProfileData> => {
  const response = await api.get('/profiles/me');
  return extractData<ProfileData>(response);
};

export const getSystemAdminProfile = async (): Promise<SystemAdminProfile> => {
  const response = await api.get('/users');
  return extractData<SystemAdminProfile>(response);
};

export const updateSystemAdminProfile = async (
  payload: UpdateSystemAdminProfilePayload
): Promise<SystemAdminProfile> => {
  const response = await api.patch('/system-admin/profile', payload);
  return extractData<SystemAdminProfile>(response);
};

export const getCenterAdminProfile = async (): Promise<CenterAdminProfile> => {
  const response = await api.get('/center-admin/profile');
  return extractData<CenterAdminProfile>(response);
};

export const updateCenterAdminProfile = async (
  payload: UpdateCenterAdminProfilePayload
): Promise<CenterAdminProfile> => {
  const response = await api.patch('/center-admin/profile', payload);
  return extractData<CenterAdminProfile>(response);
};

export const getRadiologistProfile = async (): Promise<RadiologistProfileData> => {
  const response = await api.get('/radiologists/my-profile');
  return extractData<RadiologistProfileData>(response);
};

export const updateRadiologistProfile = async (
  payload: UpdateRadiologistProfilePayload
): Promise<RadiologistProfileData> => {
  const response = await api.patch('/radiologists/my-profile', payload);
  return extractData<RadiologistProfileData>(response);
};

export const requestAccountDeletion = async (): Promise<{ success: boolean; message: string }> => {
  const response = await api.post('/users/me/deletion-request');
  return extractData<{ success: boolean; message: string }>(response);
};

export const getProfileByRole = async (role: UserRole): Promise<ProfileData> => {
  switch (role) {
    case 'SYSTEM_ADMIN':
      return getSystemAdminProfile();
    case 'MEDICAL_CENTER_ADMIN':
      return getCenterAdminProfile();
    case 'RADIOLOGIST':
      return getRadiologistProfile();
    default:
      return getMyProfile();
  }
};
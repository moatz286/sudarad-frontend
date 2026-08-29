/** Client for the system admin's own profile and account-deletion requests. (Center/radiologist profile equivalents live in `centers.ts`/`radiologists.ts`.) */
import api from './axios';
import type { SystemAdminProfile, UpdateSystemAdminProfilePayload } from '../types';

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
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

/** Files a request to delete the current user's account (self-service deletion, likely requires backend/manual follow-up rather than deleting immediately). */
export const requestAccountDeletion = async (): Promise<{ success: boolean; message: string }> => {
  const response = await api.post('/users/me/deletion-request');
  return extractData<{ success: boolean; message: string }>(response);
};

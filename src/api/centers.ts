// src/api/centers.ts
import api from './axios';
import type { MedicalCenter, CenterPricing } from '../types';

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is (some endpoints respond with the bare resource). */
const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

/** Fetches the medical center record owned by the currently logged-in center admin. */
export const getMyCenter = async (): Promise<MedicalCenter> => {
  const response = await api.get('/centers/my-center');
  return extractData<MedicalCenter>(response);
};

/** Lists the per-modality pricing rows a center has configured. */
export const getCenterPricing = async (centerId: string): Promise<CenterPricing[]> => {
  const response = await api.get(`/centers/${centerId}/pricing`);
  return extractData<CenterPricing[]>(response);
};

/** Creates a new pricing row for a (modality, modalitySubtype) pair on a center. Subject to system-admin approval before it takes effect — see `approvePricing` in `admin.ts`. */
export const addCenterPricing = async (centerId: string, modality: string, modalitySubtype: string, price: number): Promise<CenterPricing> => {
  const response = await api.post(`/centers/${centerId}/pricing`, { modality, modalitySubtype, price });
  return extractData<CenterPricing>(response);
};

/** Updates an existing pricing row by its own id (not the center id). */
export const updateCenterPricing = async (pricingId: string, modality: string, modalitySubtype: string, price: number): Promise<CenterPricing> => {
  const response = await api.patch(`/centers/pricing/${pricingId}`, { modality, modalitySubtype, price });
  return extractData<CenterPricing>(response);
};

/** Checks whether a center has an upload-agent API key configured, without exposing the key itself. */
export const getAgentKeyStatus = async (centerId: string): Promise<{ configured: boolean }> => {
  const response = await api.get(`/centers/${centerId}/agent-key/status`);
  return extractData<{ configured: boolean }>(response);
};

/** Sets (or rotates) the API key the center's on-site upload agent uses to authenticate chunked DICOM uploads. */
export const setAgentKey = async (centerId: string, agentKey: string): Promise<{ configured: boolean }> => {
  const response = await api.put(`/centers/${centerId}/agent-key`, { agentKey });
  return extractData<{ configured: boolean }>(response);
};

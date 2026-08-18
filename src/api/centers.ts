// src/api/centers.ts
import api from './axios';
import type { MedicalCenter, CenterPricing } from '../types';

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

export const getMyCenter = async (): Promise<MedicalCenter> => {
  const response = await api.get('/centers/my-center');
  return extractData<MedicalCenter>(response);
};

export const getCenterPricing = async (centerId: string): Promise<CenterPricing[]> => {
  const response = await api.get(`/centers/${centerId}/pricing`);
  return extractData<CenterPricing[]>(response);
};

export const addCenterPricing = async (centerId: string, modality: string, modalitySubtype: string, price: number): Promise<CenterPricing> => {
  const response = await api.post(`/centers/${centerId}/pricing`, { modality, modalitySubtype, price });
  return extractData<CenterPricing>(response);
};

export const updateCenterPricing = async (pricingId: string, modality: string, modalitySubtype: string, price: number): Promise<CenterPricing> => {
  const response = await api.patch(`/centers/pricing/${pricingId}`, { modality, modalitySubtype, price });
  return extractData<CenterPricing>(response);
};

export const updateCenter = async (centerId: string, data: Partial<MedicalCenter>): Promise<MedicalCenter> => {
  const response = await api.patch(`/centers/${centerId}`, data);
  return extractData<MedicalCenter>(response);
};

export const getAgentKeyStatus = async (centerId: string): Promise<{ configured: boolean }> => {
  const response = await api.get(`/centers/${centerId}/agent-key/status`);
  return extractData<{ configured: boolean }>(response);
};

export const setAgentKey = async (centerId: string, agentKey: string): Promise<{ configured: boolean }> => {
  const response = await api.put(`/centers/${centerId}/agent-key`, { agentKey });
  return extractData<{ configured: boolean }>(response);
};
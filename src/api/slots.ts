// src/api/slots.ts
import api from './axios';
import type { Study } from '../types';

export interface ActiveClaim {
  id: string;
  studyId: string;
  study?: Pick<Study, 'patientName' | 'modality' | 'deadline'>;
}

export interface SlotUtilization {
  totalSlots: number;
  usedSlots: number;
  availableSlots: number;
  utilizationRate: number;
  activeStudies: ActiveClaim[];
  completedToday: number;
  tier: string;
}

export interface AvailableStudiesResponse {
  contracted?: { studies: Study[] };
  public?: { studies: Study[] };
  studies?: Study[];
  totalAvailableSlots?: number;
}

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

export const getAvailableStudies = async (): Promise<AvailableStudiesResponse> => {
  const response = await api.get('/slots/available');
  return extractData(response);
};

export const getSlotUtilization = async (): Promise<SlotUtilization> => {
  const response = await api.get('/slots/utilization');
  return extractData(response);
};

export const getSlotHistory = async (days?: number): Promise<Record<string, unknown>> => {
  const response = await api.get('/slots/history', { params: { days } });
  return extractData(response);
};

export const getMarketplaceOverview = async (): Promise<Record<string, unknown>> => {
  const response = await api.get('/slots/marketplace-overview');
  return extractData(response);
};

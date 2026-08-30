// src/api/slots.ts
/** Client for a radiologist's tier-based capacity ("slots") — how many studies they can have active at once, and which studies are available to claim. */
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

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

/** Fetches studies a radiologist can currently claim, split into `contracted` (center has a direct contract with them) and `public` (open marketplace) buckets. */
export const getAvailableStudies = async (): Promise<AvailableStudiesResponse> => {
  const response = await api.get('/slots/available');
  return extractData(response);
};

/** Fetches the current radiologist's capacity usage: tier, total/used/available slots, and their currently active claims. */
export const getSlotUtilization = async (): Promise<SlotUtilization> => {
  const response = await api.get('/slots/utilization');
  return extractData(response);
};

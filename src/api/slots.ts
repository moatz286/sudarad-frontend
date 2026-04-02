// src/api/slots.ts
import api from './axios';

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }

  return payload as T;
};

export const getAvailableStudies = async (): Promise<any> => {
  const response = await api.get('/slots/available');
  return extractData(response);
};

export const getSlotUtilization = async (): Promise<any> => {
  const response = await api.get('/slots/utilization');
  return extractData(response);
};

export const getSlotHistory = async (days?: number): Promise<any> => {
  const response = await api.get('/slots/history', { params: { days } });
  return extractData(response);
};

export const getMarketplaceOverview = async (): Promise<any> => {
  const response = await api.get('/slots/marketplace-overview');
  return extractData(response);
};
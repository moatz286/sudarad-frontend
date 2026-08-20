import api from './axios';
import type { Radiologist } from '../types';

interface ConsultationParty {
  id: string;
  specialization?: string[];
  user?: { id?: string; email?: string; firstName?: string; lastName?: string };
}

export interface Consultation {
  id: string;
  studyId: string;
  requestingRadiologist?: ConsultationParty;
  consultingRadiologist?: ConsultationParty;
  message?: string;
  response?: string;
  isResolved: boolean;
  consultationRating?: number | null;
  resolvedAt?: string;
  chatMessages?: { text: string; sentAt: string; userId: string }[];
  createdAt: string;
  [key: string]: unknown;
}

const extract = <T>(res: { data: unknown }): T => {
  const d = res.data;
  return (d && typeof d === 'object' && 'data' in d ? (d as { data: T }).data : d) as T;
};

export const getStudyConsultations = (studyId: string): Promise<Consultation[]> =>
  api.get(`/collaboration/consultations/study/${studyId}`).then(extract<Consultation[]>);

export const getAvailableConsultants = (): Promise<Radiologist[]> =>
  api.get('/collaboration/consultants/available').then(extract<Radiologist[]>);

export const requestConsultation = (data: {
  studyId: string;
  consultingRadiologistId: string;
  message: string;
}): Promise<Consultation> =>
  api.post('/collaboration/consultations', data).then(extract<Consultation>);

export const respondToConsultation = (
  consultationId: string,
  data: { response: string; isResolved?: boolean },
): Promise<Consultation> =>
  api.patch(`/collaboration/consultations/${consultationId}/respond`, data).then(extract<Consultation>);

export const getMyConsultations = (params?: { as?: 'requester' | 'consultant' }): Promise<Consultation[]> =>
  api.get('/collaboration/consultations', { params }).then(extract<Consultation[]>);

export const resolveConsultation = (consultationId: string): Promise<Consultation> =>
  api.patch(`/collaboration/consultations/${consultationId}/resolve`).then(extract<Consultation>);

export const rateConsultation = (consultationId: string, rating: number): Promise<Consultation> =>
  api.patch(`/collaboration/consultations/${consultationId}/rate`, { rating }).then(extract<Consultation>);

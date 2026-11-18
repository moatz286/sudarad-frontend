/**
 * REST client for radiologist-to-radiologist consultations (asking a peer for
 * input on a study). Pairs with the `useCollaboration` hook, which handles
 * the live chat socket for an open consultation — this module covers the
 * request/response/rating lifecycle and history fetches.
 */
import api from './axios';
import type { Radiologist } from '../types';

interface ConsultationParty {
  id: string;
  specialization?: string[];
  user?: { id?: string; email?: string; firstName?: string; lastName?: string };
}

/** The case a consultation is about, as the API returns it to a radiologist: patient identity masked, no price. */
export interface ConsultationStudy {
  id: string;
  modality?: string;
  modalitySubtype?: string | null;
  description?: string | null;
  isUrgent?: boolean;
  isTumorCase?: boolean;
  patientAge?: number | null;
  patientGender?: string | null;
  createdAt?: string;
  center?: { id?: string; name?: string } | null;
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
  chatMessages?: { text: string; sentAt: string; userId: string; radiologistId?: string }[];
  study?: ConsultationStudy;
  createdAt: string;
  [key: string]: unknown;
}

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extract = <T>(res: { data: unknown }): T => {
  const d = res.data;
  return (d && typeof d === 'object' && 'data' in d ? (d as { data: T }).data : d) as T;
};

/** Full details of one consultation (masked study + both parties). 403 unless the caller is a party to it. */
export const getConsultation = (consultationId: string): Promise<Consultation> =>
  api.get(`/collaboration/consultations/${consultationId}`).then(extract<Consultation>);

export const getStudyConsultations = (studyId: string): Promise<Consultation[]> =>
  api.get(`/collaboration/consultations/study/${studyId}`).then(extract<Consultation[]>);

/** Lists radiologists currently eligible to be asked for a consultation (online/available, per backend rules). */
export const getAvailableConsultants = (): Promise<Radiologist[]> =>
  api.get('/collaboration/consultants/available').then(extract<Radiologist[]>);

/** Opens a new consultation request on a study, asking a specific radiologist for their input. */
export const requestConsultation = (data: {
  studyId: string;
  consultingRadiologistId: string;
  message: string;
}): Promise<Consultation> =>
  api.post('/collaboration/consultations', data).then(extract<Consultation>);

/** The consulted radiologist replies with their input; optionally marks the consultation resolved in the same call. */
export const respondToConsultation = (
  consultationId: string,
  data: { response: string; isResolved?: boolean },
): Promise<Consultation> =>
  api.patch(`/collaboration/consultations/${consultationId}/respond`, data).then(extract<Consultation>);

/** Lists consultations involving the current user, filterable to just the ones they requested or just the ones they were asked to consult on. */
export const getMyConsultations = (params?: { as?: 'requester' | 'consultant' }): Promise<Consultation[]> =>
  api.get('/collaboration/consultations', { params }).then(extract<Consultation[]>);

/** Marks a consultation resolved without adding a new response (e.g. the requester is satisfied with the existing reply). */
export const resolveConsultation = (consultationId: string): Promise<Consultation> =>
  api.patch(`/collaboration/consultations/${consultationId}/resolve`).then(extract<Consultation>);

/** Lets the requester rate the consulting radiologist's help (1-5) after resolution. */
export const rateConsultation = (consultationId: string, rating: number): Promise<Consultation> =>
  api.patch(`/collaboration/consultations/${consultationId}/rate`, { rating }).then(extract<Consultation>);

/**
 * Client for "study requests" — a medical center asking a radiologist/center
 * to perform an imaging study (as opposed to uploading an already-acquired
 * study). Distinct from `studies.ts`, which handles the DICOM upload/claim
 * workflow for studies that already exist.
 */
import api from './axios';
import type { StudyRequest, StudyRequestStatus } from '../types';

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extract = <T>(res: { data: unknown }): T => {
  const d = res.data;
  return (d && typeof d === 'object' && 'data' in d ? (d as { data: T }).data : d) as T;
};

/**
 * Submits a new study request as multipart form data, since it can carry up
 * to two optional file attachments alongside the plain fields: a reference
 * `requestImage` and a `patientDoc` (e.g. referral letter). Fields with
 * `undefined`/`null` values are omitted rather than sent as the string
 * `"undefined"`.
 */
export const createStudyRequest = async (
  data: {
    patientName: string;
    patientId?: string;
    patientAge?: number;
    patientGender?: string;
    modality: string;
    modalitySubtype?: string;
    clinicalData: string;
    clinicalQuestion: string;
    notes?: string;
  },
  imageFile?: File,
  patientDocFile?: File,
): Promise<StudyRequest> => {
  const formData = new FormData();
  Object.entries(data).forEach(([k, v]) => {
    if (v !== undefined && v !== null) formData.append(k, String(v));
  });
  if (imageFile) formData.append('requestImage', imageFile);
  if (patientDocFile) formData.append('patientDoc', patientDocFile);
  const res = await api.post('/study-requests', formData);
  return extract<StudyRequest>(res);
};

/** Lists the current user's study requests, optionally filtered to a single status. */
export const getStudyRequests = async (status?: StudyRequestStatus): Promise<StudyRequest[]> => {
  const res = await api.get('/study-requests', { params: status ? { status } : undefined });
  return extract<StudyRequest[]>(res);
};

export const getStudyRequestById = async (id: string): Promise<StudyRequest> => {
  const res = await api.get(`/study-requests/${id}`);
  return extract<StudyRequest>(res);
};

/** Cancels a pending study request (only valid before it's been fulfilled). */
export const cancelStudyRequest = async (id: string): Promise<StudyRequest> => {
  const res = await api.delete(`/study-requests/${id}`);
  return extract<StudyRequest>(res);
};

/**
 * Client for "study requests" — a medical center asking a radiologist/center
 * to perform an imaging study (as opposed to uploading an already-acquired
 * study). Distinct from `studies.ts`, which handles the DICOM upload/claim
 * workflow for studies that already exist.
 */
import api from './axios';
import type { PatientIdType, StudyRequest, StudyRequestStatus } from '../types';

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extract = <T>(res: { data: unknown }): T => {
  const d = res.data;
  return (d && typeof d === 'object' && 'data' in d ? (d as { data: T }).data : d) as T;
};

/** What the backend read off a payment receipt photo (see `scanReceipt`). */
export interface ReceiptScan {
  /** Every date found on the receipt, as YYYY-MM-DD. */
  dates: string[];
  /** The receipt's date if it equals today (Africa/Khartoum), otherwise null. */
  todayMatch: string | null;
  /** Numbers that could be the amount paid, best guess first. */
  amountCandidates: number[];
  suggestedAmount: number | null;
}

/**
 * Has the backend OCR a payment receipt photo without storing it, so the form
 * can pre-fill the amount and warn right away when the receipt is not dated
 * today. `createStudyRequest` re-checks the date server-side.
 */
export const scanReceipt = async (receiptFile: File): Promise<ReceiptScan> => {
  const formData = new FormData();
  formData.append('receipt', receiptFile);
  const res = await api.post('/study-requests/receipt/scan', formData);
  return extract<ReceiptScan>(res);
};

/**
 * Submits a new study request as multipart form data: the plain fields, the
 * required payment `receipt` image (the `price` is the amount on it, and the
 * backend rejects a receipt not dated today), and up to two optional
 * attachments: a reference `requestImage` and a `patientDoc` (e.g. referral
 * letter). Fields with `undefined`/`null` values are omitted rather than sent
 * as the string `"undefined"`.
 */
export const createStudyRequest = async (
  data: {
    patientName: string;
    patientId?: string;
    patientAge?: number;
    patientGender?: string;
    patientIdType?: PatientIdType;
    guardianRelationship?: string;
    modality: string;
    modalitySubtype?: string;
    clinicalData: string;
    clinicalQuestion: string;
    notes?: string;
    price: number;
    /** Id of an open study in the same center that this scan follows up (e.g. same exam repeated with contrast). */
    followUpOfStudyId?: string | null;
  },
  receiptFile: File,
  imageFile?: File,
  patientDocFile?: File,
): Promise<StudyRequest> => {
  const formData = new FormData();
  Object.entries(data).forEach(([k, v]) => {
    if (v !== undefined && v !== null) formData.append(k, String(v));
  });
  formData.append('receipt', receiptFile);
  if (imageFile) formData.append('requestImage', imageFile);
  if (patientDocFile) formData.append('patientDoc', patientDocFile);
  const res = await api.post('/study-requests', formData);
  return extract<StudyRequest>(res);
};

export interface StudyRequestListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Lists the current user's study requests, optionally filtered to a single status. Paginated server-side. */
export const getStudyRequests = async (
  status?: StudyRequestStatus,
  page = 1,
  limit = 20,
): Promise<{ data: StudyRequest[]; meta: StudyRequestListMeta }> => {
  const res = await api.get('/study-requests', { params: { status, page, limit } });
  const data = extract<StudyRequest[]>(res) ?? [];
  const meta: StudyRequestListMeta = (res.data as { meta?: StudyRequestListMeta })?.meta ?? { total: data.length, page: 1, limit: data.length || 20, totalPages: 1 };
  return { data, meta };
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

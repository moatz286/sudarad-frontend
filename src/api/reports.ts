/**
 * Client for radiology reports, second-opinion requests, and a radiologist's
 * saved report templates. Three distinct concerns share this file because
 * they're all "report-adjacent": creating/submitting/approving a report,
 * asking a peer to weigh in on one (paid second opinion), and reusing
 * boilerplate text across reports (templates).
 */
import api from './axios';
import type { Report, ReportQrData } from '../types';

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const unwrapData = <T,>(response: { data: T | { data: T } }): T => {
  if (response.data && typeof response.data === 'object' && 'data' in response.data) {
    return response.data.data as T;
  }

  return response.data as T;
};

export interface CreateReportData {
  studyId: string;
  content: string;
  findings?: Record<string, unknown>;
  impression?: string;
  templateId?: string;
  templateModality?: string;
  qrData?: ReportQrData;
  dicomViewerSnapshotUrl?: string;
}

export interface UpdateReportData extends Partial<CreateReportData> {
  status?: Report['status'];
}

/** Creates a draft report on a study (radiologist flow). */
export const createReport = async (data: CreateReportData): Promise<Report> => {
  const response = await api.post('/reports', data);
  return unwrapData<Report>(response);
};

/** Creates a draft report via the registrar workflow, which routes it for radiologist approval before it's finalized (see `approveReport`). */
export const createRegistrarReport = async (data: CreateReportData): Promise<Report> => {
  const response = await api.post('/reports/registrar', data);
  return unwrapData<Report>(response);
};

export const getStudyReports = async (studyId: string): Promise<Report[]> => {
  const response = await api.get(`/reports/study/${studyId}`);
  return unwrapData<Report[]>(response);
};

export const getReportById = async (id: string): Promise<Report> => {
  const response = await api.get(`/reports/${id}`);
  return unwrapData<Report>(response);
};

export const updateReport = async (id: string, data: UpdateReportData): Promise<Report> => {
  const response = await api.patch(`/reports/${id}`, data);
  return unwrapData<Report>(response);
};

/** Finalizes a draft report, moving it out of editable state. */
export const submitReport = async (id: string): Promise<Report> => {
  const response = await api.post(`/reports/${id}/submit`);
  return unwrapData<Report>(response);
};

/** Fetches the join URL for a live doctor-consult session tied to a report. */
export const getConsultUrl = async (reportId: string): Promise<string> => {
  const response = await api.get(`/doctor-consult/url/${reportId}`);
  const data = unwrapData<{ url: string }>(response);
  return data.url;
};

/** Radiologist approval of a registrar-authored report, finalizing it. */
export const approveReport = async (reportId: string): Promise<Report> => {
  const response = await api.post(`/reports/${reportId}/approve`);
  return unwrapData<Report>(response);
};

export interface RequestSecondOpinionData {
  studyId: string;
  originalReportId?: string;
  reason?: string;
  specificQuestions?: string;
  priority?: 'NORMAL' | 'URGENT';
  offeredPrice?: number;
}

/** Requests a paid second opinion on a study/report from another radiologist. */
export const requestSecondOpinion = async (data: RequestSecondOpinionData): Promise<unknown> => {
  const response = await api.post('/second-opinion/request', data);
  return unwrapData<unknown>(response);
};

/** Lists open second-opinion requests a radiologist can pick up. */
export const getAvailableSecondOpinions = async (): Promise<unknown[]> => {
  const response = await api.get('/second-opinion/available');
  return unwrapData<unknown[]>(response) ?? [];
};

/** Lists second-opinion requests the current radiologist has been asked to weigh in on. */
export const getMySecondOpinions = async (): Promise<unknown[]> => {
  const response = await api.get('/second-opinion/my-opinions');
  return unwrapData<unknown[]>(response) ?? [];
};

/** Lists second-opinion requests raised by the current medical center. */
export const getCenterSecondOpinions = async (): Promise<unknown[]> => {
  const response = await api.get('/second-opinion/center');
  return unwrapData<unknown[]>(response) ?? [];
};

/** Consulted radiologist accepts or declines a second-opinion request, optionally with a counter-offer on price. */
export const respondToSecondOpinion = async (
  id: string,
  data: { accept: boolean; message?: string; counterOffer?: number },
): Promise<unknown> => {
  const response = await api.post(`/second-opinion/${id}/respond`, data);
  return unwrapData<unknown>(response);
};

/** Marks an accepted second opinion as actively being worked on. */
export const startSecondOpinion = async (id: string): Promise<unknown> => {
  const response = await api.patch(`/second-opinion/${id}/start`);
  return unwrapData<unknown>(response);
};

export const submitSecondOpinion = async (
  id: string,
  data: {
    content: string;
    impression?: string;
    agreement?: string;
    confidenceLevel?: number;
    recommendations?: string;
  },
): Promise<unknown> => {
  const response = await api.post(`/second-opinion/${id}/submit`, data);
  return unwrapData<unknown>(response);
};

/** Requester rates the quality of a completed second opinion. */
export const provideSecondOpinionFeedback = async (
  id: string,
  data: { rating: number; feedback?: string },
): Promise<unknown> => {
  const response = await api.post(`/second-opinion/${id}/feedback`, data);
  return unwrapData<unknown>(response);
};

export const cancelSecondOpinion = async (id: string): Promise<unknown> => {
  const response = await api.patch(`/second-opinion/${id}/cancel`);
  return unwrapData<unknown>(response);
};

/* ── Saved Report Templates (backend-persisted) ─────────────────── */

export interface SavedTemplate {
  id: string;
  title: string;
  modality: string;
  modalitySubtype?: string;
  content: string;
  impression?: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedTemplatePayload {
  title: string;
  modality: string;
  modalitySubtype?: string;
  content?: string;
  impression?: string;
  isDefault?: boolean;
}

/** Lists the current radiologist's saved report boilerplate templates (per-user, not shared across radiologists). */
export const listMyTemplates = async (): Promise<SavedTemplate[]> => {
  const response = await api.get('/report-templates');
  return unwrapData<SavedTemplate[]>(response) ?? [];
};

export const createMyTemplate = async (data: SavedTemplatePayload): Promise<SavedTemplate> => {
  const response = await api.post('/report-templates', data);
  return unwrapData<SavedTemplate>(response);
};

export const updateMyTemplate = async (id: string, data: Partial<SavedTemplatePayload>): Promise<SavedTemplate> => {
  const response = await api.patch(`/report-templates/${id}`, data);
  return unwrapData<SavedTemplate>(response);
};

export const deleteMyTemplate = async (id: string): Promise<void> => {
  await api.delete(`/report-templates/${id}`);
};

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
export interface ReportListParams {
  status?: string;
  radiologistId?: string;
  modality?: string;
  startDate?: string;
  endDate?: string;
  archived?: boolean;
  page?: number;
  limit?: number;
}

export interface ReportListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Backs the reports list page for all three roles — `endpoint` is
 *  `/reports`, `/reports/my`, or `/reports/center` depending on who's
 *  asking. Filtering/pagination happen server-side now (see
 *  FindReportsQueryDto on the backend); this just passes params through. */
export const getReports = async (
  endpoint: '/reports' | '/reports/my' | '/reports/center',
  params: ReportListParams,
): Promise<{ data: Report[]; meta: ReportListMeta }> => {
  const response = await api.get(endpoint, {
    params: { ...params, archived: params.archived ? 'true' : undefined },
  });
  const data = Array.isArray(response.data?.data) ? response.data.data : [];
  const meta: ReportListMeta = response.data?.meta ?? { total: data.length, page: 1, limit: data.length || 20, totalPages: 1 };
  return { data, meta };
};

/** Distinct radiologists who've reported for the caller's center — powers the reports-page filter dropdown. */
export const getCenterRadiologistOptions = async (): Promise<{ id: string; name: string }[]> => {
  const response = await api.get('/reports/center/radiologists');
  return unwrapData<{ id: string; name: string }[]>(response);
};

export const approveReport = async (reportId: string): Promise<Report> => {
  const response = await api.post(`/reports/${reportId}/approve`);
  return unwrapData<Report>(response);
};

/** Hides a report from the default reports list without deleting it. */
export const archiveReport = async (reportId: string): Promise<Report> => {
  const response = await api.post(`/reports/${reportId}/archive`);
  return unwrapData<Report>(response);
};

export const unarchiveReport = async (reportId: string): Promise<Report> => {
  const response = await api.post(`/reports/${reportId}/unarchive`);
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

export interface SecondOpinionFilters {
  status?: string;
  radiologistId?: string;
  centerId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

export interface SecondOpinionListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const extractListWithMeta = (
  response: { data: { data?: unknown; meta?: SecondOpinionListMeta } }
): { data: unknown[]; meta: SecondOpinionListMeta } => {
  const data = Array.isArray(response.data?.data) ? response.data.data : [];
  const meta: SecondOpinionListMeta = response.data?.meta ?? { total: data.length, page: 1, limit: data.length || 20, totalPages: 1 };
  return { data, meta };
};

/** Lists second-opinion requests the current radiologist has been asked to weigh in on. */
export const getMySecondOpinions = async (
  filters?: SecondOpinionFilters,
): Promise<{ data: unknown[]; meta: SecondOpinionListMeta }> => {
  const response = await api.get('/second-opinion/my-opinions', { params: filters });
  return extractListWithMeta(response);
};

/** Lists second-opinion requests raised by the current medical center. */
export const getCenterSecondOpinions = async (
  filters?: SecondOpinionFilters,
): Promise<{ data: unknown[]; meta: SecondOpinionListMeta }> => {
  const response = await api.get('/second-opinion/center', { params: filters });
  return extractListWithMeta(response);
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

/** Uploads a PDF/DOCX/TXT file and returns the plain text extracted from it (nothing is stored server-side) so it can pre-fill a report template. */
export const extractTemplateText = async (file: File): Promise<{ text: string; fileName: string }> => {
  const form = new FormData();
  form.append('file', file);
  const response = await api.post('/report-templates/extract-text', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrapData<{ text: string; fileName: string }>(response);
};

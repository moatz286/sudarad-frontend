import api from './axios';
import type { DicomViewerMetadata, Report, ReportQrData, ReportTemplate } from '../types';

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

export interface SaveViewerMetadataPayload extends Partial<DicomViewerMetadata> {
  studyId?: string;
}

export interface SaveReportQrDataPayload extends Partial<ReportQrData> {
  studyId: string;
}

export const createReport = async (data: CreateReportData): Promise<Report> => {
  const response = await api.post('/reports', data);
  return unwrapData<Report>(response);
};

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

export const submitReport = async (id: string): Promise<Report> => {
  const response = await api.post(`/reports/${id}/submit`);
  return unwrapData<Report>(response);
};

export const amendReport = async (id: string, data: UpdateReportData): Promise<Report> => {
  const response = await api.post(`/reports/${id}/amend`, data);
  return unwrapData<Report>(response);
};

export const getReportTemplates = async (modality?: string): Promise<ReportTemplate[]> => {
  const response = await api.get('/reports/templates', {
    params: modality ? { modality } : undefined,
  });

  return unwrapData<ReportTemplate[]>(response);
};

export const getStudyReportTemplates = async (studyId: string): Promise<ReportTemplate[]> => {
  const response = await api.get(`/reports/study/${studyId}/templates`);
  return unwrapData<ReportTemplate[]>(response);
};

export const getStudyViewerMetadata = async (studyId: string): Promise<DicomViewerMetadata | null> => {
  const response = await api.get(`/reports/study/${studyId}/viewer-metadata`);
  return unwrapData<DicomViewerMetadata | null>(response);
};

export const saveStudyViewerMetadata = async (
  studyId: string,
  data: SaveViewerMetadataPayload
): Promise<DicomViewerMetadata> => {
  const response = await api.put(`/reports/study/${studyId}/viewer-metadata`, data);
  return unwrapData<DicomViewerMetadata>(response);
};

export const getStudyQrData = async (studyId: string): Promise<ReportQrData | null> => {
  const response = await api.get(`/reports/study/${studyId}/qr`);
  return unwrapData<ReportQrData | null>(response);
};

export const saveStudyQrData = async (studyId: string, data: SaveReportQrDataPayload): Promise<ReportQrData> => {
  const response = await api.put(`/reports/study/${studyId}/qr`, data);
  return unwrapData<ReportQrData>(response);
};

export const getConsultUrl = async (reportId: string): Promise<string> => {
  const response = await api.get(`/doctor-consult/url/${reportId}`);
  const data = unwrapData<{ url: string }>(response);
  return data.url;
};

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

export const requestSecondOpinion = async (data: RequestSecondOpinionData): Promise<unknown> => {
  const response = await api.post('/second-opinion/request', data);
  return unwrapData<unknown>(response);
};

export const getAvailableSecondOpinions = async (): Promise<unknown[]> => {
  const response = await api.get('/second-opinion/available');
  return unwrapData<unknown[]>(response) ?? [];
};

export const getMySecondOpinions = async (): Promise<unknown[]> => {
  const response = await api.get('/second-opinion/my-opinions');
  return unwrapData<unknown[]>(response) ?? [];
};

export const getCenterSecondOpinions = async (): Promise<unknown[]> => {
  const response = await api.get('/second-opinion/center');
  return unwrapData<unknown[]>(response) ?? [];
};

export const respondToSecondOpinion = async (
  id: string,
  data: { accept: boolean; message?: string; counterOffer?: number },
): Promise<unknown> => {
  const response = await api.post(`/second-opinion/${id}/respond`, data);
  return unwrapData<unknown>(response);
};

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

/* ── Doctor Consult File Upload ─────────────────────────────────── */

export const uploadConsultFile = async (
  sessionId: string,
  file: File,
  role: 'doctor' | 'radiologist' = 'doctor',
): Promise<{ fileUrl: string; fileName: string; fileMimeType: string }> => {
  const form = new FormData();
  form.append('file', file);
  const endpoint = role === 'radiologist'
    ? `/doctor-consult/session/${sessionId}/upload-reply`
    : `/doctor-consult/session/${sessionId}/upload`;
  const response = await api.post(endpoint, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return unwrapData<{ fileUrl: string; fileName: string; fileMimeType: string }>(response);
};
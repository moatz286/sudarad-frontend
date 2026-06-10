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
  findings?: any;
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
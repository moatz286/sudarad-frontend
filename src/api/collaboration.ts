import api from './axios';

const extract = <T>(res: any): T => {
  const d = res.data;
  return (d && typeof d === 'object' && 'data' in d ? d.data : d) as T;
};

export const getStudyConsultations = (studyId: string): Promise<any[]> =>
  api.get(`/collaboration/consultations/study/${studyId}`).then(extract<any[]>);

export const getAvailableConsultants = (): Promise<any[]> =>
  api.get('/collaboration/consultants/available').then(extract<any[]>);

export const requestConsultation = (data: {
  studyId: string;
  consultingRadiologistId: string;
  message: string;
}): Promise<any> =>
  api.post('/collaboration/consultations', data).then(extract<any>);

export const respondToConsultation = (
  consultationId: string,
  data: { response: string; isResolved?: boolean },
): Promise<any> =>
  api.patch(`/collaboration/consultations/${consultationId}/respond`, data).then(extract<any>);

export const getMyConsultations = (params?: { as?: 'requester' | 'consultant' }): Promise<any[]> =>
  api.get('/collaboration/consultations', { params }).then(extract<any[]>);

export const resolveConsultation = (consultationId: string): Promise<any> =>
  api.patch(`/collaboration/consultations/${consultationId}/resolve`).then(extract<any>);

export const rateConsultation = (consultationId: string, rating: number): Promise<any> =>
  api.patch(`/collaboration/consultations/${consultationId}/rate`, { rating }).then(extract<any>);

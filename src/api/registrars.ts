import api from './axios';

export interface RegistrarProfile {
  id: string;
  userId: string;
  institution?: string;
  graduationYear?: number;
  specialization: string[];
  phone?: string;
  user: { firstName: string; lastName: string; email: string };
}

export interface SpecialistRegistrar {
  id: string;
  registrarUserId: string;
  revenueSharePercent?: number;
  isActive: boolean;
  registrar: RegistrarProfile;
}

export interface RegistrarCase {
  id: string;
  studyId: string;
  registrarId: string;
  specialistId: string;
  study: {
    id: string;
    patientName: string;
    modality: string;
    status: string;
    createdAt: string;
    center?: { name: string };
  };
}

export const registrarApi = {
  // Registrar's own
  getMyProfile: () => api.get<RegistrarProfile>('/registrars/me').then(r => r.data),
  updateMyProfile: (dto: { phone?: string; institution?: string; graduationYear?: number; specialization?: string[] }) =>
    api.patch<RegistrarProfile>('/registrars/me', dto).then(r => r.data),
  getMyCases: () => api.get<RegistrarCase[]>('/registrars/me/cases').then(r => r.data),

  // Specialist teaching
  getMyRegistrars: () => api.get<SpecialistRegistrar[]>('/registrars/teaching/my-registrars').then(r => r.data),
  addRegistrar: (registrarUserId: string, revenueSharePercent?: number) =>
    api.post('/registrars/teaching/add', { registrarUserId, revenueSharePercent }).then(r => r.data),
  updateRevenue: (registrarUserId: string, revenueSharePercent: number | null) =>
    api.patch('/registrars/teaching/revenue', { registrarUserId, revenueSharePercent }).then(r => r.data),
  removeRegistrar: (registrarUserId: string) =>
    api.delete(`/registrars/teaching/${registrarUserId}`).then(r => r.data),
  assignCase: (studyId: string, registrarUserId: string) =>
    api.post('/registrars/teaching/assign-case', { studyId, registrarUserId }).then(r => r.data),
  unassignCase: (caseId: string) =>
    api.delete(`/registrars/teaching/case/${caseId}`).then(r => r.data),
  getSpecialistCases: (registrarUserId?: string) =>
    api.get<RegistrarCase[]>('/registrars/teaching/cases', { params: { registrarUserId } }).then(r => r.data),
  getPendingApprovals: () => api.get('/registrars/teaching/pending-approvals').then(r => r.data),
  approveReport: (reportId: string, approve: boolean, note?: string) =>
    api.post(`/registrars/teaching/approve/${reportId}`, { approve, note }).then(r => r.data),
  searchRegistrars: (q: string) => api.get<RegistrarProfile[]>('/registrars/search', { params: { q } }).then(r => r.data),
};

import api from './axios';

const unwrap = <T,>(r: { data: unknown }): T => {
  const d = r.data;
  return (d && typeof d === 'object' && 'data' in d ? (d as { data: T }).data : d) as T;
};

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

export interface PendingApprovalReport {
  id: string;
  content?: string;
  study?: { patientName: string; modality: string };
  registrar?: { user?: { firstName: string; lastName: string } };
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
  getMyProfile: () => api.get('/registrars/me').then(r => unwrap<RegistrarProfile>(r)),
  updateMyProfile: (dto: { phone?: string; institution?: string; graduationYear?: number; specialization?: string[] }) =>
    api.patch('/registrars/me', dto).then(r => unwrap<RegistrarProfile>(r)),
  getMyCases: () => api.get('/registrars/me/cases').then(r => unwrap<RegistrarCase[]>(r) ?? []),

  // Specialist teaching
  getMyRegistrars: () => api.get('/registrars/teaching/my-registrars').then(r => unwrap<SpecialistRegistrar[]>(r) ?? []),
  addRegistrar: (registrarUserId: string, revenueSharePercent?: number) =>
    api.post('/registrars/teaching/add', { registrarUserId, revenueSharePercent }).then(r => unwrap(r)),
  updateRevenue: (registrarUserId: string, revenueSharePercent: number | null) =>
    api.patch('/registrars/teaching/revenue', { registrarUserId, revenueSharePercent }).then(r => unwrap(r)),
  removeRegistrar: (registrarUserId: string) =>
    api.delete(`/registrars/teaching/${registrarUserId}`).then(r => unwrap(r)),
  assignCase: (studyId: string, registrarUserId: string) =>
    api.post('/registrars/teaching/assign-case', { studyId, registrarUserId }).then(r => unwrap(r)),
  unassignCase: (caseId: string) =>
    api.delete(`/registrars/teaching/case/${caseId}`).then(r => unwrap(r)),
  getSpecialistCases: (registrarUserId?: string) =>
    api.get('/registrars/teaching/cases', { params: { registrarUserId } }).then(r => unwrap<RegistrarCase[]>(r) ?? []),
  getPendingApprovals: () => api.get('/registrars/teaching/pending-approvals').then(r => unwrap<PendingApprovalReport[]>(r) ?? []),
  approveReport: (reportId: string, approve: boolean, note?: string) =>
    api.post(`/registrars/teaching/approve/${reportId}`, { approve, note }).then(r => unwrap(r)),
  searchRegistrars: (q: string) => api.get('/registrars/search', { params: { q } }).then(r => unwrap<RegistrarProfile[]>(r) ?? []),
};

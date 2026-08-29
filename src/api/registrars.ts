/**
 * Client for the registrar teaching program: registrars (trainees) draft
 * reports under the supervision of a specialist radiologist, who assigns
 * them cases, sets a revenue share, and approves their reports before they're
 * finalized (see `approveReport` in `reports.ts`).
 */
import api from './axios';

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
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
  /** Studies assigned to the current registrar by their supervising specialist. */
  getMyCases: () => api.get('/registrars/me/cases').then(r => unwrap<RegistrarCase[]>(r) ?? []),

  // Specialist teaching
  /** Registrars currently under this specialist's supervision, with their revenue share. */
  getMyRegistrars: () => api.get('/registrars/teaching/my-registrars').then(r => unwrap<SpecialistRegistrar[]>(r) ?? []),
  /** Takes on a registrar as a trainee, optionally setting the percentage of report revenue they'll earn. */
  addRegistrar: (registrarUserId: string, revenueSharePercent?: number) =>
    api.post('/registrars/teaching/add', { registrarUserId, revenueSharePercent }).then(r => unwrap(r)),
  /** Changes a registrar's revenue share; pass `null` to clear it. */
  updateRevenue: (registrarUserId: string, revenueSharePercent: number | null) =>
    api.patch('/registrars/teaching/revenue', { registrarUserId, revenueSharePercent }).then(r => unwrap(r)),
  removeRegistrar: (registrarUserId: string) =>
    api.delete(`/registrars/teaching/${registrarUserId}`).then(r => unwrap(r)),
  /** Hands a study off to a registrar to draft the initial report for. */
  assignCase: (studyId: string, registrarUserId: string) =>
    api.post('/registrars/teaching/assign-case', { studyId, registrarUserId }).then(r => unwrap(r)),
  unassignCase: (caseId: string) =>
    api.delete(`/registrars/teaching/case/${caseId}`).then(r => unwrap(r)),
  /** Cases across all (or one) of this specialist's registrars. */
  getSpecialistCases: (registrarUserId?: string) =>
    api.get('/registrars/teaching/cases', { params: { registrarUserId } }).then(r => unwrap<RegistrarCase[]>(r) ?? []),
  /** Registrar-drafted reports waiting on this specialist's approval before they can be finalized. */
  getPendingApprovals: () => api.get('/registrars/teaching/pending-approvals').then(r => unwrap<PendingApprovalReport[]>(r) ?? []),
  /** Approves or rejects a registrar's draft report, with an optional note (e.g. feedback on a rejection). */
  approveReport: (reportId: string, approve: boolean, note?: string) =>
    api.post(`/registrars/teaching/approve/${reportId}`, { approve, note }).then(r => unwrap(r)),
  /** Looks up registrars by name/email for a specialist to add as a trainee. */
  searchRegistrars: (q: string) => api.get('/registrars/search', { params: { q } }).then(r => unwrap<RegistrarProfile[]>(r) ?? []),
};

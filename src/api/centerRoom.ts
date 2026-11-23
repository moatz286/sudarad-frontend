/**
 * Client for a center's "room" (backend `src/modules/center-room`): the
 * center's contracted radiologist team plus any temporary covering members,
 * a shared daily claim quota, and a lead radiologist who manages coverage.
 * Room membership itself (the contracts) is managed via `centers.ts`'s
 * contract endpoints, not here.
 */
import api from './axios';

export interface RoomRadiologist {
  id: string;
  user: { firstName: string; lastName: string; email: string };
}

export interface RoomContract {
  id: string;
  centerId: string;
  radiologistId: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  status: 'ACCEPTED';
  terms: string | null;
  createdAt: string;
  radiologist: RoomRadiologist;
}

export interface RoomCoverage {
  id: string;
  centerId: string;
  radiologistId: string;
  addedById: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  isActive: boolean;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
  radiologist: RoomRadiologist;
}

export interface CoverageInvitation extends RoomCoverage {
  center: { id: string; name: string; address: string; city: string | null };
  addedBy: {
    user: { firstName: string; lastName: string };
  };
}

export type ShiftModality = 'ALL' | 'CT' | 'MRI' | 'XRAY' | 'FLUOROSCOPY';
export const SHIFT_MODALITIES: ShiftModality[] = ['ALL', 'CT', 'MRI', 'XRAY', 'FLUOROSCOPY'];

export interface RoomWeekdayAssignment {
  radiologistId: string;
  /** Scan type this schedule covers; 'ALL' = any scan. */
  modality?: ShiftModality;
  weekdays: number[];
  durationHours: 8 | 12 | 24;
  /** Khartoum hour (0-23) the shift starts; it runs durationHours from there. */
  startHour?: number;
}

/** One weekday of the room's schedule: members on shift in each of its 24 hours. */
export interface DayCoverage {
  weekday: number;
  hours: number[];
  uncoveredHours: number;
  overlapHours: number;
}

export type SavedWeekdayAssignment = RoomWeekdayAssignment & {
  coverage?: DayCoverage[];
  coverageByModality?: Record<string, DayCoverage[]>;
};

export interface RoomLeadCenter {
  id: string;
  name: string;
  roomLeadRadiologistId: string;
  contractedDailyQuota: number | null;
}

export interface CoverageCandidate {
  id: string;
  user: { firstName: string; lastName: string; email: string };
}

export interface Room {
  roomLeadRadiologistId: string | null;
  contracts: RoomContract[];
  coverages: RoomCoverage[];
  weekdayAssignments: RoomWeekdayAssignment[];
  coverage?: DayCoverage[];
  /** Coverage per scan type ('ALL' when the room has no scan-type shifts). */
  coverageByModality?: Record<string, DayCoverage[]>;
}

const unwrap = <T,>(r: { data: unknown }): T => {
  const d = r.data as { data?: unknown };
  return (d && typeof d === 'object' && 'data' in d ? d.data : r.data) as T;
};

export const centerRoomApi = {
  getRoom: (centerId: string): Promise<Room> =>
    api.get(`/centers/${centerId}/room`).then(unwrap<Room>),

  getMyLeadRooms: (): Promise<RoomLeadCenter[]> =>
    api.get('/center-room/my-room-leads').then(unwrap<RoomLeadCenter[]>),

  searchCoverageCandidates: (centerId: string, search: string): Promise<CoverageCandidate[]> =>
    api.get('/center-room/coverage-candidates', { params: { centerId, search } }).then(unwrap<CoverageCandidate[]>),

  getMyCoverageInvitations: (): Promise<CoverageInvitation[]> =>
    api.get('/center-room/my-coverage-invitations').then(unwrap<CoverageInvitation[]>),

  acceptCoverageInvitation: (coverageId: string): Promise<RoomCoverage> =>
    api.patch(`/center-room/coverage/${coverageId}/accept`).then(unwrap<RoomCoverage>),

  rejectCoverageInvitation: (coverageId: string): Promise<RoomCoverage> =>
    api.patch(`/center-room/coverage/${coverageId}/reject`).then(unwrap<RoomCoverage>),

  /** Room-lead-only. Rejects a radiologist who's already a member. */
  addCoverage: (centerId: string, radiologistId: string): Promise<RoomCoverage> =>
    api.post(`/centers/${centerId}/room/coverage`, { radiologistId }).then(unwrap<RoomCoverage>),

  /** Room-lead-only. */
  removeCoverage: (centerId: string, coverageId: string): Promise<RoomCoverage> =>
    api.delete(`/centers/${centerId}/room/coverage/${coverageId}`).then(unwrap<RoomCoverage>),

  /** Room-lead-only. Empty weekdays clears the member's recurring assignment. */
  setWeekdayAssignment: (centerId: string, radiologistId: string, weekdays: number[], durationHours: 8 | 12 | 24 = 8, startHour = 8, modality: ShiftModality = 'ALL'): Promise<SavedWeekdayAssignment> =>
    api.patch(`/centers/${centerId}/room/schedule/${radiologistId}`, { weekdays, durationHours, startHour, modality }).then(unwrap<SavedWeekdayAssignment>),

  /** Center admin (own center) or SYSTEM_ADMIN only. The radiologist must already be an active room member. */
  setLead: (centerId: string, radiologistId: string): Promise<{ id: string; roomLeadRadiologistId: string | null }> =>
    api.patch(`/centers/${centerId}/room/lead`, { radiologistId }).then(unwrap<{ id: string; roomLeadRadiologistId: string | null }>),

  /** Center admin (own center) or SYSTEM_ADMIN only. Pass null to remove the cap. */
  setQuota: (centerId: string, quota: number | null): Promise<{ id: string; contractedDailyQuota: number | null }> =>
    api.patch(`/centers/${centerId}/room/quota`, { quota }).then(unwrap<{ id: string; contractedDailyQuota: number | null }>),
};

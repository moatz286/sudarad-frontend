// src/api/appointments.ts
/** Center-admin side of patient appointment requests (see backend /appointments). */
import api from './axios';

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';
export type AppointmentWindow = 'MORNING' | 'AFTERNOON' | 'EVENING';

export interface CenterAppointment {
  id: string;
  scanType: string;
  /** Calendar day, ISO string (midnight UTC). */
  preferredDate: string;
  preferredWindow: AppointmentWindow;
  notes: string | null;
  status: AppointmentStatus;
  confirmedFor: string | null;
  centerNote: string | null;
  createdAt: string;
  patient: { phone: string; user: { firstName: string; lastName: string } };
}

const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }
  return payload as T;
};

/** Requests made to the logged-in center admin's center, optionally filtered by status. */
export const getCenterAppointments = async (status?: AppointmentStatus): Promise<CenterAppointment[]> => {
  const response = await api.get('/appointments/center', { params: status ? { status } : undefined });
  return extractData<CenterAppointment[]>(response);
};

/** Confirms a request for an exact time (ISO 8601, must be in the future). */
export const confirmAppointment = async (id: string, confirmedFor: string, centerNote?: string): Promise<void> => {
  await api.post(`/appointments/${id}/confirm`, { confirmedFor, ...(centerNote ? { centerNote } : {}) });
};

/** Declines a request, optionally with a note the patient will see. */
export const declineAppointment = async (id: string, centerNote?: string): Promise<void> => {
  await api.post(`/appointments/${id}/decline`, centerNote ? { centerNote } : {});
};

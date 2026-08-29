/**
 * Client for system-admin reporting: platform-wide stats and per-center
 * breakdowns for the admin analytics dashboard. (User/center/radiologist
 * approval CRUD used to live here too but was removed as dead code — see
 * git history — since those flows now go through `accountant.ts`/other
 * role-specific clients.)
 */
import axios from './axios';

export interface AppStats {
  studies: { total: number; completed: number; pending: number };
  radiologists: { total: number; verified: number };
  centers: { total: number };
  revenue: { total: number };
  studiesByModality: { modality: string; count: number }[];
}

export interface CenterStat {
  id: string;
  name: string;
  totalStudies: number;
  completedStudies: number;
  pendingStudies: number;
  totalRevenue?: number;
}

/** Fetches platform-wide totals (studies, radiologists, centers, revenue) optionally scoped to a date range, for the admin dashboard. */
export const getAppStats = async (fromDate?: string, toDate?: string): Promise<AppStats> => {
    const params = new URLSearchParams();
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    const response = await axios.get(`/admin/reports/app-stats?${params}`);
    return response.data?.data ?? response.data;
};

/** Fetches per-center study/revenue breakdowns for the admin centers report. */
export const getCentersReport = async (): Promise<CenterStat[] | { centers: CenterStat[] }> => {
    const response = await axios.get('/admin/reports/centers');
    return response.data?.data ?? response.data;
};

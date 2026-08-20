import axios from './axios';
import { type AuditLog, type MedicalCenter, type Radiologist, type SystemMetrics, type User, type CenterPricing } from '../types';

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

export const getAdminDashboard = async (): Promise<User> => {
    const response = await axios.get('/admin/dashboard');
    return response.data;
};

export const getUsers = async (): Promise<User[]> => {
    const response = await axios.get('/admin/users');
    return response.data;
};

export const createUser = async (userData: Partial<User>): Promise<User> => {
    const response = await axios.post('/admin/users', userData);
    return response.data;
};

export const updateUser = async (id: string, userData: Partial<User>): Promise<User> => {
    const response = await axios.put(`/admin/users/${id}`, userData);
    return response.data;
};

export const deleteUser = async (id: string): Promise<void> => {
    await axios.delete(`/admin/users/${id}`);
};

export const getRadiologists = async (): Promise<Radiologist[]> => {
    const response = await axios.get('/admin/radiologists');
    return response.data;
};

export const approveRadiologist = async (id: string): Promise<Radiologist> => {
    const response = await axios.put(`/admin/radiologists/${id}/approve`);
    return response.data;
};

export const getCenters = async (): Promise<MedicalCenter[]> => {
    const response = await axios.get('/admin/centers');
    return response.data;
};

export const approveCenter = async (id: string): Promise<MedicalCenter> => {
    const response = await axios.put(`/admin/centers/${id}/approve`);
    return response.data;
};

export const getAuditLogs = async (): Promise<AuditLog[]> => {
    const response = await axios.get('/admin/audit-logs');
    return response.data;
};

export const getSystemMetrics = async (): Promise<SystemMetrics> => {
    const response = await axios.get('/admin/system-metrics');
    return response.data;
};

export const approvePricing = async (centerId: string, pricingData: Partial<CenterPricing>): Promise<CenterPricing> => {
    const response = await axios.put(`/admin/centers/${centerId}/pricing/approve`, pricingData);
    return response.data;
};

export const getAppStats = async (fromDate?: string, toDate?: string): Promise<AppStats> => {
    const params = new URLSearchParams();
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    const response = await axios.get(`/admin/reports/app-stats?${params}`);
    return response.data?.data ?? response.data;
};

export const getCentersReport = async (): Promise<CenterStat[] | { centers: CenterStat[] }> => {
    const response = await axios.get('/admin/reports/centers');
    return response.data?.data ?? response.data;
};
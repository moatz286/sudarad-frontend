// api/auth.ts
import api from './axios';
import type { LoginCredentials, RegisterData, AuthResponse } from '../types';

export const login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  try {
    const response = await api.post('/auth/login', credentials);

    let authData;
    if (response.data?.data) {
      authData = response.data.data;
    } else if (response.data?.accessToken) {
      authData = response.data;
    } else {
      throw new Error('Invalid response format from server');
    }

    if (!authData.user) {
      throw new Error('Invalid user data received');
    }

    return authData;
  } catch (error: any) {
    throw error;
  }
};

export const register = async (data: RegisterData): Promise<AuthResponse> => {
  try {
    const response = await api.post('/auth/register', data);
    const authData = response.data?.data || response.data;
    return authData;
  } catch (error: any) {
    throw error;
  }
};

export const verifyEmail = async (token: string): Promise<{ message: string }> => {
  const response = await api.get('/auth/verify-email', { params: { token } });
  return response.data?.data || response.data;
};

export const resendVerification = async (): Promise<{ message: string }> => {
  const response = await api.post('/auth/resend-verification');
  return response.data?.data || response.data;
};

export const refreshToken = async (refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> => {
  const response = await api.post('/auth/refresh', { refreshToken });
  return response.data?.data || response.data;
};

export const logout = async (userId: string): Promise<void> => {
  await api.post('/auth/logout', { userId });
};

export const getCurrentUser = async (): Promise<any> => {
  const response = await api.get('/auth/me');
  return response.data?.data || response.data;
};

export const forgotPassword = (email: string) =>
  api.post('/auth/forgot-password', { email });

export const resetPassword = (token: string, newPassword: string) =>
  api.post('/auth/reset-password', { token, newPassword });

// api/auth.ts
import api from './axios';
import type { LoginCredentials, RegisterData, AuthResponse } from '../types';

export const login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  try {
    // The backend expects a specific format - check if it needs nested data
    const response = await api.post('/auth/login', credentials);
    console.log('Raw login response:', response);
    console.log('Login response data:', response.data);
    
    // Handle different response structures
    let authData;
    if (response.data?.data) {
      // Format: { statusCode, message, data: { accessToken, refreshToken, user } }
      authData = response.data.data;
    } else if (response.data?.accessToken) {
      // Format: { accessToken, refreshToken, user }
      authData = response.data;
    } else {
      // Unexpected format
      console.error('Unexpected response format:', response.data);
      throw new Error('Invalid response format from server');
    }
    
    console.log('Extracted auth data:', authData);
    
    // Ensure the user object has the expected structure
    if (!authData.user) {
      console.error('No user object in response:', authData);
      throw new Error('Invalid user data received');
    }
    
    return authData;
  } catch (error: any) {
    console.error('Login API error:', error);
    // Log more details about the error response
    if (error.response) {
      console.error('Error response data:', error.response.data);
      console.error('Error response status:', error.response.status);
    }
    throw error;
  }
};

export const register = async (data: RegisterData): Promise<AuthResponse> => {
  try {
    const response = await api.post('/auth/register', data);
    console.log('Raw register response:', response);
    
    // Extract nested data
    const authData = response.data?.data || response.data;
    console.log('Extracted auth data:', authData);
    
    return authData;
  } catch (error: any) {
    console.error('Register API error:', error);
    throw error;
  }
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
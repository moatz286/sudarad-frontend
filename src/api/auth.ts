import api from './axios';
import type { LoginCredentials, RegisterData, AuthResponse } from '../types';

export const login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  try {
    const response = await api.post('/auth/login', credentials);
    console.log('Raw login response:', response);
    console.log('Login response data:', response.data);
    
    // The actual auth data is nested in response.data.data
    // response.data = { statusCode, message, data: { accessToken, refreshToken, expiresIn, user }, timestamp, path }
    const authData = response.data.data;
    console.log('Extracted auth data:', authData);
    
    return authData;
  } catch (error) {
    console.error('Login API error:', error);
    throw error;
  }
};

export const register = async (data: RegisterData): Promise<AuthResponse> => {
  try {
    const response = await api.post('/auth/register', data);
    console.log('Raw register response:', response);
    
    // Extract nested data
    const authData = response.data.data;
    console.log('Extracted auth data:', authData);
    
    return authData;
  } catch (error) {
    console.error('Register API error:', error);
    throw error;
  }
};

export const refreshToken = async (refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> => {
  const response = await api.post('/auth/refresh', { refreshToken });
  return response.data.data; // Extract nested data
};

export const logout = async (userId: string): Promise<void> => {
  await api.post('/auth/logout', { userId });
};

export const getCurrentUser = async (): Promise<any> => {
  const response = await api.get('/auth/me');
  return response.data.data; // Extract nested data
};
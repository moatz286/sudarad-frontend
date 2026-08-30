// api/auth.ts
/** Client for authentication: login/register/refresh/logout and the password-reset and email-verification flows. `AuthContext` is the primary consumer. */
import api from './axios';
import type { LoginCredentials, RegisterData, AuthResponse, User } from '../types';

/**
 * Logs in with email/password. Handles both response shapes the backend has
 * used (`{ data: { user, accessToken, ... } }` or the auth payload at the top
 * level) and throws a descriptive error if neither shape nor a `user` field
 * is present, rather than returning malformed data to the caller.
 */
export const login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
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
};

export const register = async (data: RegisterData): Promise<AuthResponse> => {
  const response = await api.post('/auth/register', data);
  return response.data?.data || response.data;
};

/** Confirms a user's email using the token from the verification link. */
export const verifyEmail = async (token: string): Promise<{ message: string }> => {
  const response = await api.get('/auth/verify-email', { params: { token } });
  return response.data?.data || response.data;
};

/** Re-sends the verification email to the currently logged-in (but unverified) user. */
export const resendVerification = async (): Promise<{ message: string }> => {
  const response = await api.post('/auth/resend-verification');
  return response.data?.data || response.data;
};

/**
 * Exchanges a refresh token for a new access/refresh token pair. Exposed
 * separately from the axios interceptor's own refresh call so other code
 * (e.g. `ensureFreshToken`) doesn't have to duplicate the request shape —
 * though note `axios.ts` currently calls the endpoint directly rather than
 * importing this to avoid interceptor re-entrancy.
 */
export const refreshToken = async (refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> => {
  const response = await api.post('/auth/refresh', { refreshToken });
  return response.data?.data || response.data;
};

export const logout = async (userId: string): Promise<void> => {
  await api.post('/auth/logout', { userId });
};

/** Fetches the profile of whoever the current access token belongs to — used on app load to restore a session. */
export const getCurrentUser = async (): Promise<{ data: User } | User> => {
  const response = await api.get('/auth/me');
  return response.data?.data || response.data;
};

export const forgotPassword = (email: string) =>
  api.post('/auth/forgot-password', { email });

export const resetPassword = (token: string, newPassword: string) =>
  api.post('/auth/reset-password', { token, newPassword });

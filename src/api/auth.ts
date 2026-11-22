// api/auth.ts
/** Client for authentication: login/register/refresh/logout and the password-reset and email-verification flows. `AuthContext` is the primary consumer. */
import api from './axios';
import type { LoginCredentials, RegisterData, AuthResponse, User } from '../types';
import type { components } from '../types/api-schema.generated';

// Request bodies checked against the backend's real DTOs (generated from its
// live OpenAPI spec — see `npm run generate:api-types`), not just our own
// hand-written types: `LoginCredentials`/`RegisterData` must stay assignable
// to `LoginDto`/`RegisterDto`, so a real backend contract change (a renamed
// or newly-required field) becomes a compile error here instead of a
// runtime 400 discovered later. This caught RegisterDto.contractType/
// credentialBoard being required for RADIOLOGIST — fields Register.tsx never
// collected, silently breaking radiologist self-registration end to end
// (fixed alongside this change). Response bodies aren't checked the same way
// — the backend's OpenAPI spec currently documents almost no response
// schemas (verified: 1 of 313 operations), so generated response types would
// just be `unknown` everywhere; not worth wiring up until that's addressed
// backend-side.
type LoginDto = components['schemas']['LoginDto'];
type RegisterDto = components['schemas']['RegisterDto'];

/**
 * Logs in with email/password. Handles both response shapes the backend has
 * used (`{ data: { user, accessToken, ... } }` or the auth payload at the top
 * level) and throws a descriptive error if neither shape nor a `user` field
 * is present, rather than returning malformed data to the caller.
 */
export const login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  const body: LoginDto = credentials;
  const response = await api.post('/auth/login', body);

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
  const body: RegisterDto = data;
  const response = await api.post('/auth/register', body);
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
 * Exchanges the httpOnly `refreshToken` cookie for a new access token (the
 * backend also rotates and re-sets the cookie). Exposed separately from the
 * axios interceptor's own refresh call so other code doesn't have to
 * duplicate the request shape — though note `axios.ts` currently calls the
 * endpoint directly (via plain axios, not this `api` instance) to avoid
 * interceptor re-entrancy.
 */
export const refreshToken = async (): Promise<{ accessToken: string; refreshToken: string }> => {
  const response = await api.post('/auth/refresh', {});
  return response.data?.data || response.data;
};

/**
 * Creates credentials for the center's DICOM upload agent: a separate session
 * (its own access + refresh token), so the agent refreshing its token never
 * signs this admin out of the web app. Center admins only.
 */
export const createAgentCredentials = async (): Promise<{ accessToken: string; refreshToken: string }> => {
  const response = await api.post('/auth/agent-credentials');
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

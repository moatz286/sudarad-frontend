// src/api/axios.ts
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _networkRetry?: boolean;
}

/** Base API URL, falling back to the staging Cloud Run backend when `VITE_API_URL` isn't set at build time. */
export const ENV_API_URL = import.meta.env.VITE_API_URL || 'https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1';

/**
 * The access token lives only in memory — never localStorage — so an XSS
 * payload can't read it out of storage after the fact; it only exists for as
 * long as this tab's JS runtime does. A page reload clears it, which is why
 * `AuthContext` calls `/auth/refresh` (backed by the httpOnly `refreshToken`
 * cookie the backend sets at login) on every app boot to get a fresh one.
 */
let accessToken: string | null = null;
export const getAccessToken = (): string | null => accessToken;
export const setAccessToken = (token: string | null): void => {
  accessToken = token;
};

/**
 * Shared axios instance used by every module in `src/api/**`. Configured with
 * a 120s timeout (long enough for large DICOM chunk uploads), `withCredentials`
 * so the httpOnly `refreshToken` cookie is sent/received on auth requests, and
 * deliberately no default `Content-Type`: axios sets `application/json`
 * automatically for plain objects, but for `FormData` bodies (chunked
 * uploads) it must be free to compute `multipart/form-data` with the correct
 * boundary itself — a hardcoded JSON default would break multer on the backend.
 *
 * Two interceptors are attached below:
 * - Request: attaches `Authorization: Bearer <accessToken>` (from the
 *   in-memory token above) to every request except the public auth endpoints
 *   (`isPublicEndpoint`).
 * - Response: retries once on bare network errors for safe (GET/HEAD/OPTIONS)
 *   methods, and transparently refreshes the access token on a 401 before
 *   retrying the original request (queuing concurrent 401s behind a single
 *   in-flight refresh). See the interceptor below for details.
 */
const api = axios.create({
  baseURL: ENV_API_URL,
  // Do NOT set a default Content-Type here.
  // For JSON requests axios sets it automatically.
  // For FormData (uploadChunk), axios must be free to set
  // multipart/form-data with the correct boundary — a hardcoded
  // 'application/json' default overrides that and breaks multer.
  timeout: 120000,
  withCredentials: true,
});


/** True for endpoints that must NOT get an Authorization header (login/register/refresh/health) — sending a stale/absent token there is harmless for the backend but pointless, and refresh must not depend on a bearer token that may itself be what's expired. */
const isPublicEndpoint = (url: string = '') => {
  const publicEndpoints = ['/auth/login', '/auth/register', '/auth/refresh', '/health'];
  return publicEndpoints.some(endpoint => url.includes(endpoint));
};

api.interceptors.request.use(
  (config) => {
    if (accessToken && !isPublicEndpoint(config.url || '')) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);
// src/api/axios.ts
let isRefreshing = false;
let failedQueue: { resolve: (token: string) => void; reject: (err: unknown) => void }[] = [];

/**
 * Settles every request that queued up behind an in-flight token refresh:
 * on success, resolves each with the new token so the caller can retry with
 * it attached; on failure, rejects all of them with the same error so they
 * fail together rather than each racing its own retry.
 */
const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token as string);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig;

    // Retry once on pure network errors (CORS null-status, connection reset during
    // Cloud Run instance replacement, etc.) for safe methods only.
    const isNetworkError = !error.response && !originalRequest._networkRetry;
    const isSafeMethod = ['get', 'head', 'options'].includes((originalRequest.method || '').toLowerCase());
    if (isNetworkError && isSafeMethod) {
      originalRequest._networkRetry = true;
      await new Promise((r) => setTimeout(r, 800));
      return api(originalRequest);
    }

    // Guard to ensure we only retry 401s and avoid looping public paths.
    // Skip auth endpoints — a 401 on /auth/login means wrong credentials, not an expired session.
    const isAuthEndpoint = originalRequest.url?.includes('/auth/');
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {

      // If a refresh operation is already running, push this request to wait
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              originalRequest.headers['Authorization'] = `Bearer ${token}`;
              resolve(api(originalRequest));
            },
            reject: (err: unknown) => {
              reject(err);
            }
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Use standard axios (not the `api` instance) to avoid re-triggering
        // this interceptor. No body needed — the httpOnly refreshToken cookie
        // (sent via withCredentials) is what the backend actually reads.
        const response = await axios.post(
          `${ENV_API_URL}/auth/refresh`,
          {},
          { withCredentials: true },
        );
        const authData = response.data?.data || response.data;
        const newAccessToken: string = authData.accessToken;

        setAccessToken(newAccessToken);
        api.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;

        // Release all pending chunks with the brand new token!
        processQueue(null, newAccessToken);

        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        setAccessToken(null);
        delete api.defaults.headers.common['Authorization'];
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Proactively refreshes the access token if it's already expired or expires
 * within the next 60 seconds, by decoding the JWT payload locally (base64
 * decode of the middle segment, no signature verification needed client-side)
 * and comparing `exp` to now. Intended to be awaited once before starting a
 * long multi-request operation (e.g. a chunked DICOM upload) so the token
 * doesn't expire mid-flight and trigger a 401-refresh-retry cycle on every
 * chunk. Silently no-ops if there's no token, no refresh token, or the
 * refresh request itself fails — the response interceptor's per-request 401
 * handling remains the fallback in that case.
 */
export const ensureFreshToken = async (): Promise<void> => {
  const token = accessToken;
  if (!token) return;

  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const expiresInMs = payload.exp * 1000 - Date.now();

    // If token is already expired or expires within 60 seconds, refresh now
    if (expiresInMs < 60_000) {
      const response = await axios.post(
        `${ENV_API_URL}/auth/refresh`,
        {},
        { withCredentials: true },
      );
      const authData = response.data?.data || response.data;

      if (authData?.accessToken) {
        setAccessToken(authData.accessToken);
        api.defaults.headers.common['Authorization'] = `Bearer ${authData.accessToken}`;
      }
    }
  } catch {
    // If proactive refresh fails, let the interceptor handle it per-request
  }
};

export default api;
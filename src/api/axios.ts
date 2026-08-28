// src/api/axios.ts
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _networkRetry?: boolean;
}

export const ENV_API_URL = import.meta.env.VITE_API_URL || 'https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1';

const api = axios.create({
  baseURL: ENV_API_URL,
  // Do NOT set a default Content-Type here.
  // For JSON requests axios sets it automatically.
  // For FormData (uploadChunk), axios must be free to set
  // multipart/form-data with the correct boundary — a hardcoded
  // 'application/json' default overrides that and breaks multer.
  timeout: 120000,
});


// Clean, predictive matching for un-authenticated paths
const isPublicEndpoint = (url: string = '') => {
  const publicEndpoints = ['/auth/login', '/auth/register', '/auth/refresh', '/health'];
  return publicEndpoints.some(endpoint => url.includes(endpoint));
};

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token && !isPublicEndpoint(config.url || '')) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);
// src/api/axios.ts
let isRefreshing = false;
let failedQueue: { resolve: (token: string) => void; reject: (err: unknown) => void }[] = [];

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

      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      try {
        // Use standard axios to avoid trigger cycles on interceptors
        const response = await axios.post(`${ENV_API_URL}/auth/refresh`, { refreshToken });
        const authData = response.data?.data || response.data;
        const { accessToken, refreshToken: newRefreshToken } = authData;

        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', newRefreshToken);

        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        originalRequest.headers['Authorization'] = `Bearer ${accessToken}`;

        // Release all pending chunks with the brand new token!
        processQueue(null, accessToken);

        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// Proactively refresh the access token if it expires within the next 60 seconds.
// Call this once before starting a long operation (e.g. chunked upload) so the
// token stays valid for the entire operation without mid-flight 401s.
export const ensureFreshToken = async (): Promise<void> => {
  const token = localStorage.getItem('accessToken');
  if (!token) return;

  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const expiresInMs = payload.exp * 1000 - Date.now();

    // If token is already expired or expires within 60 seconds, refresh now
    if (expiresInMs < 60_000) {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) return;

      const response = await axios.post(`${ENV_API_URL}/auth/refresh`, { refreshToken });
      const authData = response.data?.data || response.data;

      if (authData?.accessToken) {
        localStorage.setItem('accessToken', authData.accessToken);
        localStorage.setItem('refreshToken', authData.refreshToken);
        api.defaults.headers.common['Authorization'] = `Bearer ${authData.accessToken}`;
      }
    }
  } catch {
    // If proactive refresh fails, let the interceptor handle it per-request
  }
};

export default api;
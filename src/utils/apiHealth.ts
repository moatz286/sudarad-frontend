// utils/apiHealth.ts
import { ENV_API_URL } from '../api/axios';

/** Pings the backend's `/health` endpoint directly via `fetch` (bypassing the shared axios instance/interceptors) to check basic reachability; returns `false` rather than throwing on any network error or non-2xx response. */
export const checkApiHealth = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${ENV_API_URL}/health`);
    return response.ok;
  } catch (error) {
    console.error('API health check failed:', error);
    return false;
  }
};
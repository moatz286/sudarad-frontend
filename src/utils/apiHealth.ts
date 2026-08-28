// utils/apiHealth.ts
import { ENV_API_URL } from '../api/axios';

export const checkApiHealth = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${ENV_API_URL}/health`);
    return response.ok;
  } catch (error) {
    console.error('API health check failed:', error);
    return false;
  }
};
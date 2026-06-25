// utils/apiHealth.ts
export const checkApiHealth = async (): Promise<boolean> => {
  try {
    const apiUrl = import.meta.env.VITE_API_URL || 'https://sudarad-api-prod-157257014255.me-central1.run.app/api/v1';
    const response = await fetch(`${apiUrl}/health`);
    return response.ok;
  } catch (error) {
    console.error('API health check failed:', error);
    return false;
  }
};
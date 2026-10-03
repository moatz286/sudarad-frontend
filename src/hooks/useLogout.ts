import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './useAuth';

/**
 * Returns a handler that signs the user out and then goes to `/login`.
 *
 * It must wait for `logout()` before navigating: the session is only cleared
 * once the logout request finishes, and the login page redirects a still
 * signed-in user straight back to their dashboard. Navigating first made the
 * screen bounce login → dashboard → login (the page seemed to load twice).
 */
export const useLogout = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return useCallback(async () => {
    await logout();
    navigate('/login');
  }, [logout, navigate]);
};

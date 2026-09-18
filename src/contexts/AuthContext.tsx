// contexts/AuthContext.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as authApi from '../api/auth';
import api, { setAccessToken } from '../api/axios';
import type { User, RegisterData } from '../types';
import { AuthContext } from '../hooks/useAuth';

// Auto-logout after this long without any user activity.
const INACTIVITY_MS = 30 * 60 * 1000;

/**
 * Provides the `AuthContext` value for the whole app: the current user,
 * login/register/logout actions, and session restoration on load.
 *
 * The access token lives only in memory (see `api/axios.ts`), never
 * persisted storage, so it doesn't survive a reload — on mount, session
 * restoration instead exchanges the httpOnly `refreshToken` cookie (set by
 * the backend at login) for a fresh access token via `POST /auth/refresh`,
 * then fetches the full profile from `/auth/me`. If there's no valid
 * refresh cookie (never logged in, or it expired), refresh 401s and the user
 * is simply left logged out — no separate token-decode fallback is needed
 * since `/auth/me` is a normal, reliable endpoint.
 *
 * `login`/`register` keep the returned access token in memory and set the
 * axios default header immediately so subsequent requests are authenticated
 * without waiting for a re-render; the backend sets the refresh cookie on
 * the same response. `logout` best-effort notifies the backend (which clears
 * the cookie, ignoring failures here) but always clears local session state
 * regardless.
 *
 * While a user is present, an inactivity timer (`INACTIVITY_MS` = 30 min)
 * resets on mouse/keyboard/touch/scroll activity and calls `logout()` if it
 * ever fires — this duplicates `useInactivityLogout`'s behavior inline rather
 * than using that hook.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);

  // Check for existing session on mount by trading the httpOnly refresh
  // cookie for a fresh access token, then loading the profile.
  useEffect(() => {
    const initAuth = async () => {
      try {
        const { accessToken } = await authApi.refreshToken();
        setAccessToken(accessToken);
        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;

        const userData = await authApi.getCurrentUser();
        setUser('data' in userData ? userData.data : userData);
      } catch {
        // No valid refresh cookie, or /auth/me failed — not logged in.
        setAccessToken(null);
        delete api.defaults.headers.common['Authorization'];
      } finally {
        setLoading(false);
        setIsInitializing(false);
      }
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await authApi.login({ email, password });

      // Access token in memory only; the refresh token is set as an
      // httpOnly cookie by the backend response — nothing to store here.
      setAccessToken(response.accessToken);
      api.defaults.headers.common['Authorization'] = `Bearer ${response.accessToken}`;

      setUser(response.user);
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const register = async (data: RegisterData) => {
    try {
      const response = await authApi.register(data);

      if (response.accessToken) {
        setAccessToken(response.accessToken);
        api.defaults.headers.common['Authorization'] = `Bearer ${response.accessToken}`;
        setUser(response.user);
      }
    } catch (error) {
      console.error('Registration failed:', error);
      throw error;
    }
  };

  const logout = useCallback(async () => {
    try {
      if (user?.id) {
        await authApi.logout(user.id);
      }
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      setAccessToken(null);
      delete api.defaults.headers.common['Authorization'];
      setUser(null);
    }
  }, [user]);

  // Auto-logout after 30 minutes of inactivity
  const inactivityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user) return;

    const reset = () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      inactivityTimer.current = setTimeout(() => {
        logout();
      }, INACTIVITY_MS);
    };

    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'click', 'scroll'];
    events.forEach(e => window.addEventListener(e, reset, { passive: true }));
    reset();

    return () => {
      events.forEach(e => window.removeEventListener(e, reset));
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, [user, logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isInitializing,
        isAuthenticated: !!user,
        isLoading: loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
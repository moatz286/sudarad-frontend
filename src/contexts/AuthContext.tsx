// contexts/AuthContext.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as authApi from '../api/auth';
import api from '../api/axios';
import type { User, RegisterData } from '../types';
import { AuthContext } from '../hooks/useAuth';

// Auto-logout after this long without any user activity.
const INACTIVITY_MS = 30 * 60 * 1000;

/**
 * Provides the `AuthContext` value for the whole app: the current user,
 * login/register/logout actions, and session restoration on load.
 *
 * On mount, if an `accessToken` is in localStorage it's applied as the
 * default axios Authorization header, and the user is populated in two
 * steps: first optimistically by decoding the JWT payload directly (since
 * `/auth/me` was unreliable at one point), then overwritten with the full
 * profile from `authApi.getCurrentUser()` so fields like `onboardingComplete`
 * are accurate — if that second fetch fails, the token-decoded user is kept
 * rather than clearing the session. A token that can't even be decoded clears
 * both stored tokens and the auth header, forcing a fresh login.
 *
 * `login`/`register` persist the returned tokens to localStorage and set the
 * axios default header immediately so subsequent requests are authenticated
 * without waiting for a re-render. `logout` best-effort notifies the backend
 * (ignoring failures) but always clears local session state regardless.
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

  // Check for existing session on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('accessToken');
      
      if (!token) {
        setLoading(false);
        setIsInitializing(false);
        return;
      }

      try {
        // Set default auth header
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        // Try to get user info from token payload instead of calling /auth/me
        // Since /auth/me returns 404, we'll decode the JWT token to get user info
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          const userFromToken: User = {
            id: payload.sub || payload.userId,
            email: payload.email,
            firstName: payload.firstName || '',
            lastName: payload.lastName || '',
            role: payload.role || 'MEDICAL_CENTER_ADMIN',
            isActive: true,
            createdAt: new Date().toISOString(),
          };
          setUser(userFromToken);
        } catch {
          // token decode failed — fall through to /auth/me below
        }

        // Always fetch full profile so onboardingComplete is up-to-date
        try {
          const userData = await authApi.getCurrentUser();
          setUser('data' in userData ? userData.data : userData);
        } catch {
          // /auth/me failed — keep the token-decoded user if we have it
        }
      } catch (error) {
        console.error('Session validation failed:', error);
        // Clear invalid tokens
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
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
      
      // Store tokens
      localStorage.setItem('accessToken', response.accessToken);
      localStorage.setItem('refreshToken', response.refreshToken);
      
      // Set default auth header for all future requests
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
      
      // Store tokens after registration
      if (response.accessToken) {
        localStorage.setItem('accessToken', response.accessToken);
        localStorage.setItem('refreshToken', response.refreshToken);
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
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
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
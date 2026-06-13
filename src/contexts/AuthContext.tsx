// contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import * as authApi from '../api/auth';
import api from '../api/axios';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'SYSTEM_ADMIN' | 'MEDICAL_CENTER_ADMIN' | 'RADIOLOGIST' | 'REGISTRAR';
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
  medicalCenter?: {
    id: string;
    name: string;
  };
}

interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: string;
  centerName?: string;
  licenseNumber?: string;
  institution?: string;
  graduationYear?: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isInitializing: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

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
          
          // Extract user info from token payload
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
        } catch (decodeError) {
          console.error('Failed to decode token:', decodeError);
          // If we can't decode token, try the API endpoint as fallback
          try {
            const userData = await authApi.getCurrentUser();
            setUser(userData);
          } catch (apiError) {
            console.error('Failed to get user from API:', apiError);
            throw new Error('Session validation failed');
          }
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

  const logout = async () => {
    try {
      if (user?.id) {
        await authApi.logout(user.id);
      }
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      // Clear storage and state regardless of API success
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      delete api.defaults.headers.common['Authorization'];
      setUser(null);
    }
  };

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
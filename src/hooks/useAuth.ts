import { createContext, useContext } from 'react';
import type { User, RegisterData } from '../types';

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  isInitializing: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Accesses the current authenticated user and auth actions (`login`,
 * `register`, `logout`) provided by `AuthContext`. Must be used within an
 * `<AuthProvider>` — throws otherwise, since a missing provider almost always
 * indicates a tree-composition bug rather than a state to handle gracefully.
 * `isInitializing` distinguishes the initial "checking for an existing
 * session" phase from `loading`, which covers in-flight login/register calls.
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

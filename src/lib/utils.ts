import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import axios from "axios";

/** Merges Tailwind class names, resolving conflicting utility classes (e.g. a later `p-4` overriding an earlier `p-2`) via `tailwind-merge`. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Safely extracts a display string from an API error. The backend
 * sometimes wraps errors as `{ message: { message, error, statusCode } }`
 * instead of a plain string `message` - rendering that object directly
 * as a React child crashes the whole app (React error #31, blank page).
 * This always returns a string.
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: unknown } | undefined;
    const msg = data?.message;
    if (typeof msg === 'string') return msg;
    if (msg && typeof msg === 'object' && 'message' in msg) {
      const nested = (msg as { message?: unknown }).message;
      if (typeof nested === 'string') return nested;
    }
    if (typeof err.message === 'string' && err.message) return err.message;
  }
  return fallback;
}

/** Maps a wide range of status strings (verification, ticket, health, etc.) to one of the app's four semantic colors (success/warning/error/info) for consistent badge/icon styling. */
export const getStatusColor = (status: string) => {
  switch (status) {
    case 'verified':
    case 'approved':
    case 'active':
    case 'healthy':
      return 'success';
    case 'pending':
    case 'warning':
      return 'warning';
    case 'rejected':
    case 'error':
    case 'inactive':
      return 'error';
    default:
      return 'info';
  }
};
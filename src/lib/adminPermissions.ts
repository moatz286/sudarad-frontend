import type { UserRole } from '../types';

// null adminRole = full SYSTEM_ADMIN (no sub-admin record)
export type AdminRole = 'SUPER_ADMIN' | 'RAD_MANAGER' | 'LIBRARY_MANAGER' | 'REPORTS_VIEWER' | null;

export type AdminPage =
  | 'dashboard'
  | 'users'
  | 'centers'
  | 'radiologists'
  | 'pricing'
  | 'library'
  | 'monitor'
  | 'report'
  | 'audit'
  | 'support'
  | 'billing'
  | 'rates';

/** Allow-list of admin pages each sub-admin role can access; `SUPER_ADMIN` gets everything a full `SYSTEM_ADMIN` gets. */
const ROLE_PAGES: Record<string, AdminPage[]> = {
  SUPER_ADMIN:     ['dashboard', 'users', 'centers', 'radiologists', 'pricing', 'library', 'monitor', 'report', 'audit', 'support', 'billing', 'rates'],
  RAD_MANAGER:     ['dashboard', 'users', 'centers', 'radiologists'],
  // Library only: the backend refuses a LIBRARY_MANAGER everything outside the
  // teaching library (RolesGuard admin scope), so the dashboard's stats would 403.
  LIBRARY_MANAGER: ['library'],
  REPORTS_VIEWER:  ['dashboard', 'report', 'audit'],
};

/**
 * Gates admin sidebar/route access. `SUPPORT_AGENT` is a distinct top-level
 * role (not a `SYSTEM_ADMIN` sub-role, so it never has an `adminRole`) with
 * access to the support module only — checked first so its `adminRole` of
 * `null` isn't mistaken for the "full SYSTEM_ADMIN" case below. For a
 * `SYSTEM_ADMIN`, a `null` `adminRole` means no restricted sub-admin record
 * (full access, always passes); otherwise the page must be in that sub-admin
 * role's allow-list.
 */
export function canAccessPage(page: AdminPage, role: UserRole | undefined, adminRole: AdminRole): boolean {
  if (role === 'SUPPORT_AGENT') return page === 'support';
  if (adminRole === null) return true; // full SYSTEM_ADMIN
  return ROLE_PAGES[adminRole]?.includes(page) ?? false;
}

/** True for a full `SYSTEM_ADMIN` (`null` role) or a `SUPER_ADMIN` sub-admin — the two roles with unrestricted access. Always false for `SUPPORT_AGENT`, which is never a full admin regardless of its (always-null) `adminRole`. */
export function isFullAdmin(role: UserRole | undefined, adminRole: AdminRole): boolean {
  if (role === 'SUPPORT_AGENT') return false;
  return adminRole === null || adminRole === 'SUPER_ADMIN';
}

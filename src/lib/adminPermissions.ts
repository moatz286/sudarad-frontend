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
  | 'support';

/** Allow-list of admin pages each sub-admin role can access; `SUPER_ADMIN` gets everything a full `SYSTEM_ADMIN` gets. */
const ROLE_PAGES: Record<string, AdminPage[]> = {
  SUPER_ADMIN:     ['dashboard', 'users', 'centers', 'radiologists', 'pricing', 'library', 'monitor', 'report', 'audit', 'support'],
  RAD_MANAGER:     ['dashboard', 'users', 'centers', 'radiologists'],
  LIBRARY_MANAGER: ['dashboard', 'library'],
  REPORTS_VIEWER:  ['dashboard', 'report', 'audit'],
};

/**
 * Gates admin sidebar/route access by sub-admin role. A `null` `adminRole`
 * means the user is a full `SYSTEM_ADMIN` (no restricted sub-admin record),
 * so it always passes; otherwise the page must be in that role's allow-list.
 */
export function canAccessPage(page: AdminPage, adminRole: AdminRole): boolean {
  if (adminRole === null) return true; // full SYSTEM_ADMIN
  return ROLE_PAGES[adminRole]?.includes(page) ?? false;
}

/** True for a full `SYSTEM_ADMIN` (`null` role) or a `SUPER_ADMIN` sub-admin — the two roles with unrestricted access. */
export function isFullAdmin(adminRole: AdminRole): boolean {
  return adminRole === null || adminRole === 'SUPER_ADMIN';
}

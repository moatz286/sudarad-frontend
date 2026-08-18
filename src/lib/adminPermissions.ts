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

const ROLE_PAGES: Record<string, AdminPage[]> = {
  SUPER_ADMIN:     ['dashboard', 'users', 'centers', 'radiologists', 'pricing', 'library', 'monitor', 'report', 'audit', 'support'],
  RAD_MANAGER:     ['dashboard', 'users', 'centers', 'radiologists'],
  LIBRARY_MANAGER: ['dashboard', 'library'],
  REPORTS_VIEWER:  ['dashboard', 'report', 'audit'],
};

export function canAccessPage(page: AdminPage, adminRole: AdminRole): boolean {
  if (adminRole === null) return true; // full SYSTEM_ADMIN
  return ROLE_PAGES[adminRole]?.includes(page) ?? false;
}

export function isFullAdmin(adminRole: AdminRole): boolean {
  return adminRole === null || adminRole === 'SUPER_ADMIN';
}

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_TITLES: Record<string, string> = {
  '/login': 'Login',
  '/register': 'Register',
  '/forgot-password': 'Forgot Password',
  '/reset-password': 'Reset Password',
  '/doctor-consult': 'Doctor Consult',

  '/center/dashboard': 'Dashboard',
  '/center/upload': 'Upload Study',
  '/center/studies': 'My Studies',
  '/center/reports': 'Reports',
  '/center/pricing': 'Pricing',
  '/center/radiologists': 'Radiologists',
  '/center/settings': 'Settings',
  '/center/study-requests': 'Study Requests',
  '/center/study-requests/new': 'New Study Request',

  '/radiologist/dashboard': 'Dashboard',
  '/radiologist/available': 'Available Studies',
  '/radiologist/my-studies': 'My Studies',
  '/radiologist/reports': 'Reports',
  '/radiologist/teaching': 'Teaching Library',
  '/radiologist/bookmarks': 'Bookmarks',
  '/radiologist/profile': 'Profile',

  '/admin/dashboard': 'Overview',
  '/admin/users': 'User Management',
  '/admin/centers': 'Medical Centers',
  '/admin/radiologists': 'Radiologists',
  '/admin/pricing': 'Pricing Approval',
  '/admin/monitor': 'System Monitor',
  '/admin/audit': 'Audit Logs',
  '/system-admin/profile': 'Profile',
};

const SUFFIX = 'Sudarad Digital Radiology Platform';

function matchTitle(pathname: string): string {
  // Exact match first
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];

  // Segment-based matching for dynamic routes (e.g. /center/studies/:id)
  if (/^\/(center|radiologist)\/studies\/[^/]+\/edit$/.test(pathname)) return 'Edit Study';
  if (/^\/(center|radiologist)\/studies\/[^/]+$/.test(pathname)) return 'Study Details';
  if (/^\/(center|radiologist)\/reports\/[^/]+$/.test(pathname)) return 'Report Details';
  if (/^\/admin\/centers\/[^/]+$/.test(pathname)) return 'Center Details';

  return '';
}

/**
 * Sets `document.title` to a human-readable page name based on the current
 * route, falling back to just the app name for routes not in {@link ROUTE_TITLES}
 * or not matched by the dynamic-route patterns in {@link matchTitle} (e.g.
 * `/center/studies/:id`). Has no return value — it's a side-effect-only hook,
 * meant to be called once near the app root.
 */
export function usePageTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    const page = matchTitle(pathname);
    document.title = page ? `${page} | ${SUFFIX}` : SUFFIX;
  }, [pathname]);
}

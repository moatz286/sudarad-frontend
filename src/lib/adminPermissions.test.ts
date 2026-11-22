import { describe, it, expect } from 'vitest';
import { canAccessPage, isFullAdmin } from './adminPermissions';

describe('canAccessPage', () => {
  it('grants a full SYSTEM_ADMIN (null adminRole) every page', () => {
    expect(canAccessPage('dashboard', 'SYSTEM_ADMIN', null)).toBe(true);
    expect(canAccessPage('users', 'SYSTEM_ADMIN', null)).toBe(true);
    expect(canAccessPage('support', 'SYSTEM_ADMIN', null)).toBe(true);
  });

  it('restricts a sub-admin role to its own allow-list', () => {
    expect(canAccessPage('library', 'SYSTEM_ADMIN', 'LIBRARY_MANAGER')).toBe(true);
    expect(canAccessPage('users', 'SYSTEM_ADMIN', 'LIBRARY_MANAGER')).toBe(false);
    // The dashboard calls admin stats the backend refuses a library manager.
    expect(canAccessPage('dashboard', 'SYSTEM_ADMIN', 'LIBRARY_MANAGER')).toBe(false);

    expect(canAccessPage('report', 'SYSTEM_ADMIN', 'REPORTS_VIEWER')).toBe(true);
    expect(canAccessPage('library', 'SYSTEM_ADMIN', 'REPORTS_VIEWER')).toBe(false);
  });

  it('grants SUPER_ADMIN every page, same as a full SYSTEM_ADMIN', () => {
    expect(canAccessPage('support', 'SYSTEM_ADMIN', 'SUPER_ADMIN')).toBe(true);
    expect(canAccessPage('audit', 'SYSTEM_ADMIN', 'SUPER_ADMIN')).toBe(true);
  });

  it('restricts SUPPORT_AGENT to the support page only, even though its adminRole is always null', () => {
    // A SUPPORT_AGENT is a distinct top-level role, never a SYSTEM_ADMIN
    // sub-role — its adminRole is always null. Regression guard: null must
    // not be read as "full SYSTEM_ADMIN" for this role.
    expect(canAccessPage('support', 'SUPPORT_AGENT', null)).toBe(true);
    expect(canAccessPage('dashboard', 'SUPPORT_AGENT', null)).toBe(false);
    expect(canAccessPage('users', 'SUPPORT_AGENT', null)).toBe(false);
    expect(canAccessPage('audit', 'SUPPORT_AGENT', null)).toBe(false);
  });

  it('treats an undefined role (e.g. auth still loading) the same as a full admin, matching prior behavior', () => {
    expect(canAccessPage('dashboard', undefined, null)).toBe(true);
  });
});

describe('isFullAdmin', () => {
  it('is true for a full SYSTEM_ADMIN and a SUPER_ADMIN sub-admin', () => {
    expect(isFullAdmin('SYSTEM_ADMIN', null)).toBe(true);
    expect(isFullAdmin('SYSTEM_ADMIN', 'SUPER_ADMIN')).toBe(true);
  });

  it('is false for a restricted sub-admin role', () => {
    expect(isFullAdmin('SYSTEM_ADMIN', 'RAD_MANAGER')).toBe(false);
  });

  it('is always false for SUPPORT_AGENT despite its null adminRole', () => {
    expect(isFullAdmin('SUPPORT_AGENT', null)).toBe(false);
  });
});

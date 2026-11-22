import { describe, expect, it } from 'vitest';
import { contractStatus, hasRunningContract } from './contracts';

const NOW = new Date('2026-10-03T10:00:00Z');
const inDays = (n: number) => new Date(NOW.getTime() + n * 86400000).toISOString();

describe('contractStatus', () => {
  it('is terminated when the center ended it, even before the end date', () => {
    expect(contractStatus({ isActive: false, endDate: inDays(200) }, NOW)).toBe('terminated');
  });
  it('is active well before the end date', () => {
    expect(contractStatus({ isActive: true, endDate: inDays(200) }, NOW)).toBe('active');
  });
  it('is expiring within 30 days of the end', () => {
    expect(contractStatus({ isActive: true, endDate: inDays(10) }, NOW)).toBe('expiring');
  });
  it('is expired once the end date has passed', () => {
    expect(contractStatus({ isActive: true, endDate: inDays(-1) }, NOW)).toBe('expired');
  });
  it('treats a row with no dates as active', () => {
    expect(contractStatus({}, NOW)).toBe('active');
  });
  it('keeps a pending invitation distinct from an inactive contract', () => {
    expect(contractStatus({ isActive: false, status: 'PENDING' }, NOW)).toBe('pending');
    expect(contractStatus({ isActive: false, status: 'REJECTED' }, NOW)).toBe('rejected');
  });
});

describe('hasRunningContract', () => {
  it('is false without a contract, or when ended or expired', () => {
    expect(hasRunningContract(null, NOW)).toBe(false);
    expect(hasRunningContract({ isActive: false, endDate: inDays(100) }, NOW)).toBe(false);
    expect(hasRunningContract({ isActive: true, endDate: inDays(-5) }, NOW)).toBe(false);
  });
  it('is true while active or expiring', () => {
    expect(hasRunningContract({ isActive: true, endDate: inDays(100) }, NOW)).toBe(true);
    expect(hasRunningContract({ isActive: true, endDate: inDays(5) }, NOW)).toBe(true);
  });
  it('treats a pending invitation as a running contract until the radiologist responds', () => {
    expect(hasRunningContract({ isActive: false, status: 'PENDING' }, NOW)).toBe(true);
  });
});

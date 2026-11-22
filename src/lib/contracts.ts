export type ContractStatus = 'active' | 'expiring' | 'expired' | 'terminated' | 'pending' | 'rejected';

const EXPIRING_WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

interface ContractDates {
  isActive?: boolean;
  endDate?: string | null;
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

/**
 * Status of a contract row as the API returns it. `isActive: false` means the
 * center ended it; an active row past its end date has simply run out.
 */
export function contractStatus(
  { isActive, endDate, status }: ContractDates,
  now: Date = new Date(),
): ContractStatus {
  if (status === 'PENDING') return 'pending';
  if (status === 'REJECTED') return 'rejected';
  if (isActive === false) return 'terminated';
  if (!endDate) return 'active';
  const remaining = new Date(endDate).getTime() - now.getTime();
  if (remaining <= 0) return 'expired';
  if (remaining <= EXPIRING_WINDOW_DAYS * DAY_MS) return 'expiring';
  return 'active';
}

/** True while the radiologist is bound to a center (the backend refuses a new contract then). */
export function hasRunningContract(
  contract: ContractDates | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!contract) return false;
  const status = contractStatus(contract, now);
  return status === 'active' || status === 'expiring' || status === 'pending';
}

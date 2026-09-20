import { useCallback, useState } from 'react';

/** Shared gating rule for "release requires either server-confirmed consent
 *  or an explicit local confirmation checkbox" — was duplicated between
 *  StudyDetails.tsx (single release) and PendingReleaseList.tsx (bulk
 *  release), each with its own confirmed-state variable and the same
 *  `!hasConsent && !confirmed` disabled check. */
export function useConsentConfirmGate(hasConsent: boolean) {
  const [confirmed, setConfirmed] = useState(false);
  const canProceed = hasConsent || confirmed;
  const reset = useCallback(() => setConfirmed(false), []);
  return { confirmed, setConfirmed, canProceed, reset };
}

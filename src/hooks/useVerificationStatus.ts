// hooks/useVerificationStatus.ts
import { useAuth } from '../hooks/useAuth';
import { useEffect, useState } from 'react';
import api from '../api/axios';

interface VerificationStatus {
  isVerified: boolean;
  isPending: boolean;
  canUpload: boolean;
  canManagePricing: boolean;
  canInviteRadiologists: boolean;
  canViewStudies: boolean;
  canClaimStudies: boolean;
  message: string;
  // The center/radiologist record id, once resolved — several consumers
  // (e.g. StudyList) previously ran their own separate fetch of
  // /centers/my-center just to get this, racing this hook's own fetch of
  // the same endpoint. Exposing it here means there's exactly one fetch.
  centerId: string | null;
  radiologistId: string | null;
}

const DEFAULT_STATUS: VerificationStatus = {
  isVerified: false,
  isPending: true,
  canUpload: false,
  canManagePricing: false,
  canInviteRadiologists: false,
  canViewStudies: true,
  canClaimStudies: false,
  message: 'Checking verification status...',
  centerId: null,
  radiologistId: null,
};

/**
 * Resolves what the current user is allowed to do based on their verification
 * state, since an unverified medical center or radiologist has a read-only view
 * of the platform (can browse but not upload/claim/manage pricing).
 *
 * Behavior differs by role:
 * - `MEDICAL_CENTER_ADMIN`: fetches `/centers/my-center` to check `isVerified`.
 * - `RADIOLOGIST`: fetches `/radiologists/my-profile` to check `isVerified`.
 * - `SYSTEM_ADMIN` (or any other role): treated as always verified, no request made.
 *
 * `centerId`/`radiologistId` are exposed alongside the flags specifically so
 * consumers (e.g. StudyList) don't need to run their own duplicate fetch of the
 * same `/centers/my-center` or `/radiologists/my-profile` endpoint just to get the id —
 * this hook is the single source for both the verification flags and the id.
 * A failed fetch is treated as "not verified" rather than throwing, with an
 * explanatory message set on `status.message`.
 *
 * @returns `status` (verification flags, permissions, and a user-facing message)
 * and `loading` (true until the initial check resolves).
 */
export const useVerificationStatus = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState<VerificationStatus>(DEFAULT_STATUS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const checkVerification = async () => {
      if (!user) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        if (user.role === 'MEDICAL_CENTER_ADMIN') {
          let isVerified = false;
          let centerId: string | null = null;

          try {
            const response = await api.get('/centers/my-center');
            const center = response.data?.data || response.data;
            isVerified = center?.isVerified === true;
            centerId = center?.id ?? null;
          } catch (apiError) {
            console.error('Failed to fetch center verification status:', apiError);
          }

          if (cancelled) return;
          setStatus({
            isVerified,
            isPending: !isVerified,
            canUpload: isVerified,
            canManagePricing: isVerified,
            canInviteRadiologists: isVerified,
            canViewStudies: true,
            canClaimStudies: false,
            message: isVerified
              ? 'Your center is verified. You can upload studies and manage pricing.'
              : 'Your center is pending verification. You cannot upload studies or manage pricing until verified.',
            centerId,
            radiologistId: null,
          });
        } else if (user.role === 'RADIOLOGIST') {
          let isVerified = false;
          let radiologistId: string | null = null;

          try {
            const response = await api.get('/radiologists/my-profile');
            const radiologist = response.data?.data || response.data;
            isVerified = radiologist?.isVerified === true;
            radiologistId = radiologist?.id ?? null;
          } catch (apiError) {
            console.error('Failed to fetch radiologist verification status:', apiError);
          }

          if (cancelled) return;
          setStatus({
            isVerified,
            isPending: !isVerified,
            canUpload: false,
            canManagePricing: false,
            canInviteRadiologists: false,
            canViewStudies: true,
            canClaimStudies: isVerified,
            message: isVerified
              ? 'Your profile is verified. You can claim and report on studies.'
              : 'Your profile is pending verification. You cannot claim studies until verified.',
            centerId: null,
            radiologistId,
          });
        } else {
          // SYSTEM_ADMIN - always verified
          if (cancelled) return;
          setStatus({
            isVerified: true,
            isPending: false,
            canUpload: true,
            canManagePricing: true,
            canInviteRadiologists: true,
            canViewStudies: true,
            canClaimStudies: true,
            message: '',
            centerId: null,
            radiologistId: null,
          });
        }
      } catch (error) {
        console.error('Failed to fetch verification status:', error);
        if (cancelled) return;
        setStatus({
          isVerified: false,
          isPending: true,
          canUpload: false,
          canManagePricing: false,
          canInviteRadiologists: false,
          canViewStudies: true,
          canClaimStudies: false,
          message: 'Unable to verify status. Please contact support.',
          centerId: null,
          radiologistId: null,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    checkVerification();
    return () => {
      cancelled = true;
    };
  }, [user]);

  return { status, loading };
};

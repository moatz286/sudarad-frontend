// hooks/useVerificationStatus.ts
import { useAuth } from '../contexts/AuthContext';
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
}

export const useVerificationStatus = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState<VerificationStatus>({
    isVerified: false,
    isPending: true,
    canUpload: false,
    canManagePricing: false,
    canInviteRadiologists: false,
    canViewStudies: true,
    canClaimStudies: false,
    message: 'Checking verification status...',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkVerification = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        if (user.role === 'MEDICAL_CENTER_ADMIN') {
          let isVerified = false;

          try {
            const response = await api.get('/centers/my-center');
            const center = response.data?.data || response.data;
            isVerified = center?.isVerified === true;
          } catch (apiError: any) {
            console.error('Failed to fetch center verification status:', apiError);
          }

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
          });
        } else if (user.role === 'RADIOLOGIST') {
          let isVerified = false;

          try {
            const response = await api.get('/radiologists/my-profile');
            const radiologist = response.data?.data || response.data;
            isVerified = radiologist?.isVerified === true;
          } catch (apiError: any) {
            console.error('Failed to fetch radiologist verification status:', apiError);
          }
          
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
          });
        } else {
          // SYSTEM_ADMIN - always verified
          setStatus({
            isVerified: true,
            isPending: false,
            canUpload: true,
            canManagePricing: true,
            canInviteRadiologists: true,
            canViewStudies: true,
            canClaimStudies: true,
            message: '',
          });
        }
      } catch (error) {
        console.error('Failed to fetch verification status:', error);
        setStatus({
          isVerified: false,
          isPending: true,
          canUpload: false,
          canManagePricing: false,
          canInviteRadiologists: false,
          canViewStudies: true,
          canClaimStudies: false,
          message: 'Unable to verify status. Please contact support.',
        });
      } finally {
        setLoading(false);
      }
    };

    checkVerification();
  }, [user]);

  return { status, loading };
};
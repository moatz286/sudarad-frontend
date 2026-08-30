// components/common/VerificationGuard.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Shield, AlertTriangle, Clock } from 'lucide-react';
import { cn } from '../../lib/utils';
// ✅ FIX: Use real hook from hooks directory instead of local mock
import { useVerificationStatus } from '../../hooks/useVerificationStatus';

interface VerificationGuardProps {
  children: React.ReactNode;
  action: 'upload' | 'pricing' | 'invite' | 'claim';
  fallback?: React.ReactNode;
}

/**
 * Gates `children` behind the current user's verification status for a given
 * `action` (upload/pricing/invite/claim), showing a "verification required"
 * or "access restricted" panel — worded differently depending on whether
 * verification is merely pending vs. denied — in place of the content when
 * not allowed. Pass `fallback` to render something else instead of the
 * default panel.
 */
const VerificationGuard: React.FC<VerificationGuardProps> = ({
  children,
  action,
  fallback,
}) => {
  const { status, loading } = useVerificationStatus();

  const getIsAllowed = () => {
    switch (action) {
      case 'upload':   return status?.canUpload           ?? false;
      case 'pricing':  return status?.canManagePricing    ?? false;
      case 'invite':   return status?.canInviteRadiologists ?? false;
      case 'claim':    return status?.canViewStudies      ?? false;
      default:         return false;
    }
  };

  const isAllowed = getIsAllowed();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!isAllowed) {
    if (fallback) return <>{fallback}</>;

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          'rounded-2xl p-8 text-center',
          status?.isPending
            ? 'bg-amber-50 border border-amber-200'
            : 'bg-red-50 border border-red-200'
        )}
      >
        <div
          className={cn(
            'w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center',
            status?.isPending ? 'bg-amber-100' : 'bg-red-100'
          )}
        >
          {status?.isPending ? (
            <Clock className="text-amber-600" size={32} />
          ) : (
            <AlertTriangle className="text-red-600" size={32} />
          )}
        </div>
        <h3
          className={cn(
            'text-xl font-semibold mb-2',
            status?.isPending ? 'text-amber-800' : 'text-red-800'
          )}
        >
          {status?.isPending ? 'Verification Required' : 'Access Restricted'}
        </h3>
        <p className={cn('mb-4', status?.isPending ? 'text-amber-600' : 'text-red-600')}>
          {status?.message || 'You do not have permission to perform this action'}
        </p>
        {status?.isPending && (
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl text-sm text-amber-600">
            <Shield size={16} />
            <span>Contact support for verification status</span>
          </div>
        )}
      </motion.div>
    );
  }

  return <>{children}</>;
};

export default VerificationGuard;
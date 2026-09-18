import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import RadiologistProfile from '../radiologists/RadiologistProfile';
import CenterAdminProfile from '../centers/CenterAdminProfile';
import SystemAdminProfile from '../admin/SystemAdminProfile';
import GenericProfile from './GenericProfile';

/**
 * Renders the correct profile page component for the logged-in user's role
 * at a single shared `/profile` route, rather than each role needing its own
 * route/link target. REGISTRAR, ACCOUNTANT, and SUPPORT_AGENT have no
 * dedicated profile page (no editable-profile backend endpoint exists for
 * them yet) and get {@link GenericProfile}'s read-only account overview
 * instead of the redirect-to-`/login` that used to fire here for any role
 * not explicitly listed — that redirect ejected an already-authenticated
 * user from their own session just for opening `/profile`.
 */
const ProfileRoute: React.FC = () => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  switch (user.role) {
    case 'RADIOLOGIST':
      return <RadiologistProfile />;
    case 'MEDICAL_CENTER_ADMIN':
      return <CenterAdminProfile />;
    case 'SYSTEM_ADMIN':
      return <SystemAdminProfile />;
    case 'REGISTRAR':
    case 'ACCOUNTANT':
    case 'SUPPORT_AGENT':
      return <GenericProfile />;
    default:
      return <Navigate to="/login" replace />;
  }
};

export default ProfileRoute;
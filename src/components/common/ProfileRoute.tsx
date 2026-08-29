import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import RadiologistProfile from '../radiologists/RadiologistProfile';
import CenterAdminProfile from '../centers/CenterAdminProfile';
import SystemAdminProfile from '../admin/SystemAdminProfile';

/** Renders the correct profile page component for the logged-in user's role at a single shared `/profile` route, rather than each role needing its own route/link target. */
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
    default:
      return <Navigate to="/login" replace />;
  }
};

export default ProfileRoute;
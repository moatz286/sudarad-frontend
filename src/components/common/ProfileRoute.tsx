import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

import RadiologistProfile from '../radiologists/RadiologistProfile';
import CenterAdminProfile from '../centers/CenterAdminProfile';
import SystemAdminProfile from '../admin/SystemAdminProfile';

const ProfileRoute: React.FC = () => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'RADIOLOGIST') {
    return <Navigate to="/radiologist/profile" replace />;
  }

  if (user.role === 'SYSTEM_ADMIN') {
    return <SystemAdminProfile />;
  }

  return <CenterAdminProfile />;
};

export default ProfileRoute;
import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import AdminLayout from '../admin/AdminLayout';
import Layout from './Layout';

const RoleBasedLayout: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'SYSTEM_ADMIN') return <AdminLayout />;
  return <Layout />;
};

export default RoleBasedLayout;

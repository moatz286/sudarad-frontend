import React from 'react';
import { useAuth } from '../../hooks/useAuth';
import AdminLayout from '../admin/AdminLayout';
import AccountantLayout from '../accountant/AccountantLayout';
import Layout from './Layout';

const RoleBasedLayout: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'SYSTEM_ADMIN') return <AdminLayout />;
  if (user?.role === 'ACCOUNTANT') return <AccountantLayout />;
  return <Layout />;
};

export default RoleBasedLayout;

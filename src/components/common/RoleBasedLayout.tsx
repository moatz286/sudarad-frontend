import React from 'react';
import { useAuth } from '../../hooks/useAuth';
import AdminLayout from '../admin/AdminLayout';
import AccountantLayout from '../accountant/AccountantLayout';
import Layout from './Layout';

/** Picks which shell layout to render based on the current user's role — `AdminLayout` for `SYSTEM_ADMIN` and `SUPPORT_AGENT` (the latter sees only its "Support" nav section, gated by `adminPermissions.canAccessPage`), `AccountantLayout` for `ACCOUNTANT`, and the general {@link Layout} for everyone else (center/radiologist/registrar). */
const RoleBasedLayout: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'SYSTEM_ADMIN' || user?.role === 'SUPPORT_AGENT') return <AdminLayout />;
  if (user?.role === 'ACCOUNTANT') return <AccountantLayout />;
  return <Layout />;
};

export default RoleBasedLayout;

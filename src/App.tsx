import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Box, CircularProgress, Typography, ThemeProvider, createTheme } from '@mui/material';
import { CacheProvider } from '@emotion/react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useTranslation } from 'react-i18next';
import * as authApi from './api/auth';
import { cacheLtr, cacheRtl } from './lib/rtlCache';

import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { useLanguage } from './hooks/useLanguage';
import { usePageTitle } from './hooks/usePageTitle';
import { useFCMToken } from './hooks/useFCMToken';
import { useNotificationPoller } from './hooks/useNotificationPoller';
import { useInactivityLogout } from './hooks/useInactivityLogout';
import { UploadProvider } from './contexts/UploadContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import Layout from './components/common/Layout';
import ProfileRoute from './components/common/ProfileRoute';
import RoleBasedLayout from './components/common/RoleBasedLayout';
import Collaboration from './components/common/Collaboration';
import Button from './components/common/Button';
import AdminLayout from './components/admin/AdminLayout';

import Login from './components/auth/Login';
import Register from './components/auth/Register';
import ForgotPasswordPage from './components/auth/ForgotPasswordPage';
import ResetPasswordPage from './components/auth/ResetPasswordPage';
import VerifyEmailPage from './components/auth/VerifyEmailPage';
import DoctorConsultPage from './pages/DoctorConsultPage';
import PublicViewerPage from './pages/PublicViewerPage';
import CentersMapPage from './pages/CentersMapPage';
import SharedReportPage from './pages/SharedReportPage';
import CenterAppointments from './components/centers/CenterAppointments';
import PrivacyPolicy from './pages/PrivacyPolicy';
import SudaCarePrivacy from './pages/SudaCarePrivacy';
import AccountantLayout from './components/accountant/AccountantLayout';
import AccountantDashboard from './pages/accountant/AccountantDashboard';
import ReceiptsPage from './pages/accountant/ReceiptsPage';
import PayoutsPage from './pages/accountant/PayoutsPage';
import CentersPageAccountant from './pages/accountant/CentersPage';
import AuditLogPage from './pages/accountant/AuditLogPage';
import MessagesPage from './pages/accountant/MessagesPage';

import CenterDashboard from './components/centers/CenterDashboard';
import StudyUpload from './components/studies/StudyUpload';
import StudyList from './components/studies/StudyList';
import StudyDetails from './components/studies/StudyDetails';
import PendingReleaseList from './components/studies/PendingReleaseList';

import RadiologistDashboard from './components/radiologists/RadiologistDashboard';
import RadiologistRoom from './components/radiologists/RadiologistRoom';
import ConsultationPage from './components/radiologists/ConsultationPage';
import AvailableStudies from './components/radiologists/AvailableStudies';
import RadiologistProfile from './components/radiologists/RadiologistProfile';

import AdminDashboard from './components/admin/AdminDashboard';
import CenterManagement from './components/admin/CenterManagement';
import UserManagement from './components/admin/UserManagement';
import AuditLogs from './components/admin/AuditLogs';
import PricingApproval from './components/admin/PricingApproval';
import RadiologistManagement from './components/admin/RadiologistManagement';
import SystemMonitor from './components/admin/SystemMonitor';
import SystemReport from './components/admin/SystemReport';
import CenterDetails from './components/admin/CenterDetails';
import SystemAdminProfile from './components/admin/SystemAdminProfile';
import LibraryManagement from './components/admin/LibraryManagement';
import CenterBillingAdmin from './components/admin/CenterBillingAdmin';
import RadiologistRates from './components/admin/RadiologistRates';
import CenterBilling from './components/centers/CenterBilling';
import ReportsPage from './components/reports/ReportsPage';
import ReportDetails from './components/reports/ReportDetails';
import SecondOpinionsPage from './components/reports/SecondOpinionsPage';
import BookmarkList from './components/radiologists/BookmarkList';
import CenterSettings from './components/centers/CenterSettings';
import CenterRadiologists from './components/centers/CenterRadiologists';
import CenterRoom from './components/centers/CenterRoom';
import CenterPricing from './components/centers/CenterPricing';
import NotificationsPage from './components/common/NotificationsPage';
import EditStudy from './components/centers/EditStudy';
import StudyRequestList from './components/studies/StudyRequestList';
import StudyRequestForm from './components/studies/StudyRequestForm';
import RegistrarDashboard from './components/registrar/RegistrarDashboard';
import RegistrarCases from './components/registrar/RegistrarCases';
import TeachingPanel from './components/registrar/TeachingPanel';
import LibraryPage from './components/radiologists/LibraryPage';
import OnboardingGuard from './components/common/OnboardingGuard';
import SupportDashboard from './components/admin/support/SupportDashboard';
import SupportTicketList from './components/admin/support/SupportTicketList';
import SupportTicketDetail from './components/admin/support/SupportTicketDetail';
import KnowledgeBaseManager from './components/admin/support/KnowledgeBaseManager';
import AgentHealthMonitor from './components/admin/support/AgentHealthMonitor';
import SystemAlerts from './components/admin/support/SystemAlerts';
import SupportContacts from './components/admin/support/SupportContacts';
import CenterTicketList from './components/centers/support/CenterTicketList';
import NewTicketForm from './components/centers/support/NewTicketForm';
import HelpCenterPage from './components/centers/support/HelpCenterPage';
import { useLogout } from './hooks/useLogout';

function PageTitleSync() {
  usePageTitle();
  return null;
}

function FCMTokenSync() {
  const { user, logout } = useAuth();
  const { requestPermission } = useFCMToken(user?.id);
  useNotificationPoller(user?.id); // polls /notifications every 30 s as FCM fallback
  useInactivityLogout(logout, 30 * 60 * 1000, !!user); // auto-logout after 30 min idle
  // Track dismissal separately; compute visibility reactively so it responds
  // when user finishes loading (was null at mount → useState initializer missed it).
  const [dismissed, setDismissed] = React.useState(false);
  const [permState, setPermState] = React.useState<NotificationPermission>('default');

  // Sync permission state once the component mounts and whenever user changes
  React.useEffect(() => {
    if ('Notification' in window) setPermState(Notification.permission);
  }, [user]);

  const showBanner = !!user && 'Notification' in window && permState === 'default' && !dismissed;

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-80 flex items-center gap-3 bg-slate-100 border border-slate-200 shadow-lg rounded-2xl px-5 py-3 text-sm text-slate-700 max-w-sm w-full">
      <span className="text-xl">🔔</span>
      <span className="flex-1">Enable notifications to stay updated on your studies.</span>
      <Button
        variant="primary"
        size="xs"
        onClick={async () => {
          const granted = await requestPermission();
          setPermState(Notification.permission);
          if (granted || Notification.permission !== 'default') setDismissed(true);
        }}
        className="shrink-0 rounded-xl"
      >
        Enable
      </Button>
      <Button
        variant="link"
        onClick={() => setDismissed(true)}
        className="shrink-0 text-slate-400 hover:text-slate-600 text-lg leading-none"
        aria-label="Dismiss"
      >
        ×
      </Button>
    </div>
  );
}

// Published on <html> as --email-verify-banner-h so any sticky page header
// (Layout.tsx, AccountantLayout.tsx) can offset its own `top` by this banner's
// actual rendered height instead of also using `top: 0`, which would make two
// same-offset sticky siblings overlap once scrolled (the banner can wrap to
// multiple lines on narrow viewports, so a fixed guess isn't safe either).
const EMAIL_BANNER_HEIGHT_VAR = '--email-verify-banner-h';

function EmailVerificationBanner() {
  const { t } = useTranslation('common');
  const { user } = useAuth();
  const [dismissed, setDismissed] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const bannerRef = React.useRef<HTMLDivElement>(null);
  const visible = !!user && !user.emailVerified && !dismissed;

  React.useEffect(() => {
    const root = document.documentElement;
    if (!visible) {
      root.style.setProperty(EMAIL_BANNER_HEIGHT_VAR, '0px');
      return;
    }
    const el = bannerRef.current;
    if (!el) return;
    const update = () => root.style.setProperty(EMAIL_BANNER_HEIGHT_VAR, `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.setProperty(EMAIL_BANNER_HEIGHT_VAR, '0px');
    };
  }, [visible]);

  if (!visible) return null;

  const resend = async () => {
    setSending(true);
    try {
      await authApi.resendVerification();
      toast.success(t('emailVerification.sentSuccess'));
    } catch {
      toast.error(t('emailVerification.sentError'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      ref={bannerRef}
      className="sticky top-0 z-70 flex items-center gap-3 bg-amber-50 border-b border-amber-200 px-5 py-2.5 text-sm text-amber-800"
    >
      <span>📧</span>
      <span className="flex-1">{t('emailVerification.message')}</span>
      <Button
        variant="warning"
        size="xs"
        onClick={resend}
        disabled={sending}
        className="shrink-0 py-1"
      >
        {sending ? t('emailVerification.sending') : t('emailVerification.resend')}
      </Button>
      <Button
        variant="link"
        onClick={() => setDismissed(true)}
        className="shrink-0 text-amber-500 hover:text-amber-700 text-lg leading-none"
        aria-label={t('emailVerification.dismiss')}
      >
        ×
      </Button>
    </div>
  );
}

const roleRedirects: Record<string, string> = {
  MEDICAL_CENTER_ADMIN: '/center/dashboard',
  RADIOLOGIST: '/radiologist/dashboard',
  SYSTEM_ADMIN: '/admin/dashboard',
  REGISTRAR: '/registrar/dashboard',
  ACCOUNTANT: '/accountant/dashboard',
  SUPPORT_AGENT: '/admin/support',
};

const LoadingScreen: React.FC = () => (
  <Box
    sx={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      height: '100vh',
      flexDirection: 'column',
      gap: 2,
    }}
  >
    <CircularProgress size={60} />
    <Typography variant="body1" color="textSecondary">
      Loading...
    </Typography>
  </Box>
);

const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();
  const handleLogout = useLogout();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center bg-slate-50">
      <div className="text-5xl select-none">🔒</div>
      <h1 className="text-2xl font-bold text-slate-800">Access denied</h1>
      <p className="text-slate-500 max-w-sm text-sm">You don&apos;t have permission to view this page. Contact your administrator if you think this is a mistake.</p>
      <div className="flex gap-3 mt-2">
        <Button variant="ghost" onClick={() => navigate(-1)}
          className="border border-slate-200 text-sm text-slate-700 hover:bg-slate-100">
          Go back
        </Button>
        <Button variant="ghost" onClick={handleLogout}
          className="bg-red-50 text-sm text-red-600 hover:bg-red-100">
          Log out
        </Button>
      </div>
    </div>
  );
};

// App.tsx - Update the RootRedirect component
const RootRedirect: React.FC = () => {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Safely get the role redirect path
  // A library manager is a SYSTEM_ADMIN sub-role confined to the teaching library.
  const redirectPath =
    user?.role === 'SYSTEM_ADMIN' && user.adminRole === 'LIBRARY_MANAGER'
      ? '/admin/library'
      : user?.role
        ? roleRedirects[user.role]
        : null;
  
  if (!redirectPath) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={redirectPath} replace />;
};

function App() {
  const { isRtl } = useLanguage();
  const muiTheme = React.useMemo(
    () => createTheme({ direction: isRtl ? 'rtl' : 'ltr' }),
    [isRtl]
  );

  return (
    <CacheProvider value={isRtl ? cacheRtl : cacheLtr}>
      <ThemeProvider theme={muiTheme}>
        <Router>
          <PageTitleSync />
          <AuthProvider>
            <FCMTokenSync />
            <EmailVerificationBanner />
            <UploadProvider>
            <ToastContainer position="top-right" autoClose={3000} />
            <OnboardingGuard>
            <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/doctor-consult" element={<DoctorConsultPage />} />
          <Route path="/public/viewer" element={<PublicViewerPage />} />
          <Route path="/map" element={<CentersMapPage />} />
          <Route path="/shared/:token" element={<SharedReportPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/sudacare/privacy" element={<SudaCarePrivacy />} />

          {/* Medical Center Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['MEDICAL_CENTER_ADMIN']} />}>
            <Route element={<Layout />}>
              <Route path="/center/dashboard" element={<CenterDashboard />} />
              <Route path="/center/upload" element={<StudyUpload />} />
              <Route path="/center/studies" element={<StudyList />} />
              <Route path="/center/studies/:id" element={<StudyDetails />} />
              <Route path="/center/reports" element={<ReportsPage />} />
              <Route path="/center/reports/:reportId" element={<ReportDetails />} />
              <Route path="/center/pending-release" element={<PendingReleaseList />} />
              <Route path="/center/second-opinions" element={<SecondOpinionsPage />} />
              <Route path="/center/appointments" element={<CenterAppointments />} />
              <Route path="/center/pricing" element={<CenterPricing />} />
              <Route path="/center/billing" element={<CenterBilling />} />
              <Route path="/center/radiologists" element={<CenterRadiologists />} />
              <Route path="/center/room" element={<CenterRoom />} />
              <Route path="/center/settings" element={<CenterSettings />} />
              <Route path="/center/studies/:id/edit" element={<EditStudy />} />
              <Route path="/center/study-requests" element={<StudyRequestList />} />
              <Route path="/center/study-requests/new" element={<StudyRequestForm />} />
              <Route path="/center/support/tickets" element={<CenterTicketList />} />
              <Route path="/center/support/tickets/:id" element={<CenterTicketList />} />
              <Route path="/center/support/new" element={<NewTicketForm />} />
              <Route path="/center/support/help" element={<HelpCenterPage />} />
            </Route>
          </Route>

          {/* Radiologist Routes */}
          <Route element={<ProtectedRoute allowedRoles={['RADIOLOGIST']} />}>
            <Route element={<Layout />}>
              <Route path="/radiologist/dashboard" element={<RadiologistDashboard />} />
              <Route path="/radiologist/room" element={<RadiologistRoom />} />
              <Route path="/radiologist/available" element={<AvailableStudies />} />
              <Route path="/radiologist/my-studies" element={<StudyList />} />
              <Route path="/radiologist/studies/:id" element={<StudyDetails />} />
              <Route path="/radiologist/consultations/:id" element={<ConsultationPage />} />
              <Route path="/radiologist/reports" element={<ReportsPage />} />
              <Route path="/radiologist/reports/:reportId" element={<ReportDetails />} />
              <Route path="/radiologist/second-opinions" element={<SecondOpinionsPage />} />
              <Route path="/radiologist/teaching" element={<LibraryPage />} />
              <Route path="/radiologist/teaching-panel" element={<TeachingPanel />} />
              <Route path="/radiologist/bookmarks" element={<BookmarkList />} />
              <Route path="/radiologist/profile" element={<RadiologistProfile />} />
            </Route>
          </Route>

          {/* Registrar Routes */}
          <Route element={<ProtectedRoute allowedRoles={['REGISTRAR']} />}>
            <Route element={<Layout />}>
              <Route path="/registrar/dashboard" element={<RegistrarDashboard />} />
              <Route path="/registrar/cases" element={<RegistrarCases />} />
              <Route path="/registrar/cases/:id" element={<StudyDetails />} />
              <Route path="/registrar/library" element={<LibraryPage />} />
            </Route>
          </Route>

          {/* System Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['SYSTEM_ADMIN']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/users" element={<UserManagement />} />
              <Route path="/admin/centers" element={<CenterManagement />} />
              <Route path="/admin/centers/:id" element={<CenterDetails />} />
              <Route path="/admin/radiologists" element={<RadiologistManagement />} />
              <Route path="/admin/pricing" element={<PricingApproval />} />
              <Route path="/admin/billing" element={<CenterBillingAdmin />} />
              <Route path="/admin/radiologist-rates" element={<RadiologistRates />} />
              <Route path="/admin/library" element={<LibraryManagement />} />
              <Route path="/admin/monitor" element={<SystemMonitor />} />
              <Route path="/admin/report" element={<SystemReport />} />
              <Route path="/admin/audit" element={<AuditLogs />} />
            </Route>
          </Route>

          {/* Support Module Routes — SYSTEM_ADMIN has full access; SUPPORT_AGENT
              is scoped to exactly this module (see adminPermissions.ts /
              AdminLayout, which hide every other admin nav item for it). */}
          <Route element={<ProtectedRoute allowedRoles={['SYSTEM_ADMIN', 'SUPPORT_AGENT']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin/support" element={<SupportDashboard />} />
              <Route path="/admin/support/tickets" element={<SupportTicketList />} />
              <Route path="/admin/support/tickets/:id" element={<SupportTicketDetail />} />
              <Route path="/admin/support/kb" element={<KnowledgeBaseManager />} />
              <Route path="/admin/support/agent-health" element={<AgentHealthMonitor />} />
              <Route path="/admin/support/agent-health/:centerId" element={<AgentHealthMonitor />} />
              <Route path="/admin/support/alerts" element={<SystemAlerts />} />
              <Route path="/admin/support/contacts" element={<SupportContacts />} />
              <Route path="/admin/support/stats" element={<SupportDashboard />} />
            </Route>
          </Route>

          {/* System Admin Profile Route (outside AdminLayout for different sidebar) */}
          <Route element={<ProtectedRoute allowedRoles={['SYSTEM_ADMIN']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/system-admin/profile" element={<SystemAdminProfile />} />
            </Route>
          </Route>

          {/* Accountant Routes */}
          <Route element={<ProtectedRoute allowedRoles={['ACCOUNTANT', 'SYSTEM_ADMIN']} />}>
            <Route element={<AccountantLayout />}>
              <Route path="/accountant/dashboard" element={<AccountantDashboard />} />
              <Route path="/accountant/receipts"  element={<ReceiptsPage />} />
              <Route path="/accountant/payouts"   element={<PayoutsPage />} />
              <Route path="/accountant/billing"   element={<CenterBillingAdmin />} />
              <Route path="/accountant/centers"   element={<CentersPageAccountant />} />
              <Route path="/accountant/audit-log" element={<AuditLogPage />} />
              <Route path="/accountant/messages"  element={<MessagesPage />} />
            </Route>
          </Route>

          {/* Notifications Route */}
          <Route element={<ProtectedRoute />}>
            <Route element={<RoleBasedLayout />}>
              <Route path="/notifications" element={<NotificationsPage />} />
            </Route>
          </Route>

          {/* Shared Routes for Center Admin and Radiologist */}
          <Route element={<ProtectedRoute allowedRoles={['MEDICAL_CENTER_ADMIN', 'RADIOLOGIST',]} />}>
            <Route element={<Layout />}>
              <Route path="/collaboration" element={<Collaboration />} />
            </Route>
          </Route>

          {/* Profile Route (handles all roles) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<RoleBasedLayout />}>
              <Route path="/profile" element={<ProfileRoute />} />
            </Route>
          </Route>

    {/* <Route path="/center/studies/:id/edit" element={<EditStudy />} /> */}


          {/* Error Routes */}
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </OnboardingGuard>
            </UploadProvider>
          </AuthProvider>
        </Router>
      </ThemeProvider>
    </CacheProvider>
  );
}

export default App;
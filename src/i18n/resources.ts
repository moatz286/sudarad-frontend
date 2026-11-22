import enCommon from './locales/en/common.json';
import enAuth from './locales/en/auth.json';
import enDashboard from './locales/en/dashboard.json';
import enStudies from './locales/en/studies.json';
import enReports from './locales/en/reports.json';
import enSettings from './locales/en/settings.json';
import enSupport from './locales/en/support.json';
import enRadiologists from './locales/en/radiologists.json';
import enProfile from './locales/en/profile.json';
import enNotifications from './locales/en/notifications.json';
import enPricing from './locales/en/pricing.json';
import enTeaching from './locales/en/teaching.json';
import enAdmin from './locales/en/admin.json';
import enBilling from './locales/en/billing.json';
import enCenterRoom from './locales/en/centerRoom.json';

import arCommon from './locales/ar/common.json';
import arAuth from './locales/ar/auth.json';
import arDashboard from './locales/ar/dashboard.json';
import arStudies from './locales/ar/studies.json';
import arReports from './locales/ar/reports.json';
import arSettings from './locales/ar/settings.json';
import arSupport from './locales/ar/support.json';
import arRadiologists from './locales/ar/radiologists.json';
import arProfile from './locales/ar/profile.json';
import arNotifications from './locales/ar/notifications.json';
import arPricing from './locales/ar/pricing.json';
import arTeaching from './locales/ar/teaching.json';
import arAdmin from './locales/ar/admin.json';
import arBilling from './locales/ar/billing.json';
import arCenterRoom from './locales/ar/centerRoom.json';

export const defaultNS = 'common';

export const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    dashboard: enDashboard,
    studies: enStudies,
    reports: enReports,
    settings: enSettings,
    support: enSupport,
    radiologists: enRadiologists,
    profile: enProfile,
    notifications: enNotifications,
    pricing: enPricing,
    teaching: enTeaching,
    admin: enAdmin,
    billing: enBilling,
    centerRoom: enCenterRoom,
  },
  ar: {
    common: arCommon,
    auth: arAuth,
    dashboard: arDashboard,
    studies: arStudies,
    reports: arReports,
    settings: arSettings,
    support: arSupport,
    radiologists: arRadiologists,
    profile: arProfile,
    notifications: arNotifications,
    pricing: arPricing,
    teaching: arTeaching,
    admin: arAdmin,
    billing: arBilling,
    centerRoom: arCenterRoom,
  },
} as const;

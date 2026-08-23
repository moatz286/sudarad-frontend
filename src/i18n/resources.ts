import enCommon from './locales/en/common.json';
import enAuth from './locales/en/auth.json';
import enDashboard from './locales/en/dashboard.json';
import enStudies from './locales/en/studies.json';
import enReports from './locales/en/reports.json';

import arCommon from './locales/ar/common.json';
import arAuth from './locales/ar/auth.json';
import arDashboard from './locales/ar/dashboard.json';
import arStudies from './locales/ar/studies.json';
import arReports from './locales/ar/reports.json';

export const defaultNS = 'common';

export const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    dashboard: enDashboard,
    studies: enStudies,
    reports: enReports,
  },
  ar: {
    common: arCommon,
    auth: arAuth,
    dashboard: arDashboard,
    studies: arStudies,
    reports: arReports,
  },
} as const;

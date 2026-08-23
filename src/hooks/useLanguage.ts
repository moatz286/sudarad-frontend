import { useCallback, useEffect, useState } from 'react';
import i18n, { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n';

const isSupported = (lng: string): lng is SupportedLanguage =>
  (SUPPORTED_LANGUAGES as readonly string[]).includes(lng);

const applyDocumentDirection = (language: SupportedLanguage) => {
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = language;
  document.documentElement.dir = dir;
};

/**
 * Single source of truth for the app's active UI language. Wraps i18next
 * (which already persists the choice to localStorage via
 * i18next-browser-languagedetector) and keeps <html lang/dir> in sync so
 * Tailwind's logical utilities (ps-, pe-, text-start, text-end) auto-flip for RTL.
 */
export const useLanguage = () => {
  const [language, setLanguageState] = useState<SupportedLanguage>(
    isSupported(i18n.language) ? i18n.language : 'en'
  );

  useEffect(() => {
    const handleChanged = (lng: string) => {
      const next = isSupported(lng) ? lng : 'en';
      setLanguageState(next);
      applyDocumentDirection(next);
    };
    applyDocumentDirection(language);
    i18n.on('languageChanged', handleChanged);
    return () => {
      i18n.off('languageChanged', handleChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLanguage = useCallback((next: SupportedLanguage) => {
    i18n.changeLanguage(next);
  }, []);

  return {
    language,
    setLanguage,
    isRtl: language === 'ar',
  };
};

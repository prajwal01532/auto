import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { dictionaries } from '../lib/i18n';

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('sahayog_lang') || 'en');
  const setLang = useCallback((l) => {
    localStorage.setItem('sahayog_lang', l);
    setLangState(l);
  }, []);
  const t = useCallback((key) => dictionaries[lang]?.[key] ?? dictionaries.en[key] ?? key, [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);

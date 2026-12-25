import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api';
import { dictionaries } from '../lib/i18n';

const I18nContext = createContext(null);

// Used until the admin's content has loaded, or if it cannot be loaded: the site always works with the built-in texts.
const DEFAULT_SITE = {
  sections: { slider: true, strip: true, how: true, features: true, why: true, doorstep: true, garages: true },
  autoplay: { howSeconds: 4, featuresSeconds: 5, doorstepSeconds: 4.5 },
  aboutImage: null,
};

/** Turn the API's [{ key, en, ne }] list into { en: {key: text}, ne: {key: text} }, skipping anything malformed. */
function toOverrides(entries) {
  const out = { en: {}, ne: {} };
  if (!Array.isArray(entries)) return out;
  for (const e of entries) {
    if (!e || typeof e.key !== 'string') continue;
    if (typeof e.en === 'string' && e.en.trim()) out.en[e.key] = e.en;
    if (typeof e.ne === 'string' && e.ne.trim()) out.ne[e.key] = e.ne;
  }
  return out;
}

function toSite(content) {
  const seconds = (v, d) => (Number.isFinite(v) && v >= 2 && v <= 20 ? v : d);
  return {
    sections: { ...DEFAULT_SITE.sections, ...(content?.sections || {}) },
    autoplay: {
      howSeconds: seconds(content?.autoplay?.howSeconds, DEFAULT_SITE.autoplay.howSeconds),
      featuresSeconds: seconds(content?.autoplay?.featuresSeconds, DEFAULT_SITE.autoplay.featuresSeconds),
      doorstepSeconds: seconds(content?.autoplay?.doorstepSeconds, DEFAULT_SITE.autoplay.doorstepSeconds),
    },
    aboutImage: content?.aboutImage?.url ? content.aboutImage : null,
  };
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem('sahayog_lang');
    return dictionaries[saved] ? saved : 'en';
  });
  const [overrides, setOverrides] = useState({ en: {}, ne: {} });
  const [site, setSite] = useState(DEFAULT_SITE);

  const setLang = useCallback((l) => {
    localStorage.setItem('sahayog_lang', l);
    setLangState(l);
  }, []);

  // keep <html lang> in step, so fonts, screen readers and the browser treat the page as Nepali or English
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // tab title in the chosen language (the admin can rename the app in the CMS)
  useEffect(() => {
    document.title = overrides[lang]?.appName ?? dictionaries[lang]?.appName ?? 'Sahayog Auto';
  }, [lang, overrides]);

  /** Apply content from the API (also called by the admin editor right after saving). */
  const applyContent = useCallback((content) => {
    setOverrides(toOverrides(content?.entries));
    setSite(toSite(content));
  }, []);

  const reloadContent = useCallback(async () => {
    try {
      const res = await api.get('/content');
      applyContent(res.content);
    } catch {
      // offline or server down: keep the built-in texts
    }
  }, [applyContent]);

  useEffect(() => { reloadContent(); }, [reloadContent]);

  // admin text in the chosen language → built-in text in that language → admin English → built-in English → the id
  const t = useCallback(
    (key) => overrides[lang]?.[key] ?? dictionaries[lang]?.[key] ?? overrides.en[key] ?? dictionaries.en[key] ?? key,
    [lang, overrides]
  );
  const value = useMemo(() => ({ lang, setLang, t, site, reloadContent, applyContent }), [lang, setLang, t, site, reloadContent, applyContent]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);

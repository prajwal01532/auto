import { Check, ChevronDown, Globe } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../context/I18nContext';

const LANGS = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'ne', short: 'ने', label: 'नेपाली' },
];

/** Language dropdown ("EN ⌄"), as on the reference site. */
export default function LanguageSelect({ className = 'nav-btn' }) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = LANGS.find((l) => l.code === lang) || LANGS[0];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const choose = (code) => { setLang(code); setOpen(false); };

  return (
    <div className="lang-drop" ref={ref}>
      <button type="button" className={`${className} lang-btn`} aria-haspopup="listbox" aria-expanded={open} aria-label={`${t('lang.label')}: ${current.label}`} onClick={() => setOpen(!open)}>
        <Globe size={15} className="lang-globe" />
        <span>{current.short}</span>
        <ChevronDown size={14} className="lang-chev" />
      </button>
      {open && (
        <div className="lang-menu" role="listbox" aria-label={t('lang.label')}>
          {LANGS.map((l) => (
            <button key={l.code} type="button" role="option" aria-selected={l.code === lang} className={`lang-item${l.code === lang ? ' on' : ''}`} onClick={() => choose(l.code)}>
              <span className="lang-code">{l.short}</span>
              <span className="lang-name">{l.label}</span>
              {l.code === lang && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

import { Moon, Sun } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

const KEY = 'site-theme';

/** Flip light/dark. The saved choice is applied before first paint by the inline script in index.html. */
function toggleTheme() {
  const root = document.documentElement;
  const dark = root.getAttribute('data-theme') !== 'dark';
  root.classList.add('theme-switching');
  if (dark) root.setAttribute('data-theme', 'dark');
  else root.removeAttribute('data-theme');
  try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch { /* private mode */ }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1b1d22' : '#f7f3ec');
  setTimeout(() => root.classList.remove('theme-switching'), 350);
}

export default function ThemeToggle({ className = 'icon-btn' }) {
  const { t } = useI18n();
  return (
    <button type="button" className={`${className} theme-toggle`} onClick={toggleTheme} aria-label={t('cx.theme.toggle')} title={t('theme.toggle')}>
      <Moon size={17} className="moon" />
      <Sun size={17} className="sun" />
    </button>
  );
}

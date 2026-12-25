import { LayoutDashboard, LogIn, Menu, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import LanguageSelect from './LanguageSelect';

const LINKS = [
  { hash: '#how', key: 'nav.how', section: 'how' },
  { hash: '#features', key: 'nav.features', section: 'features' },
  { hash: '#doorstep', key: 'nav.doorstepCare', section: 'doorstep' },
  { hash: '#garages', key: 'nav.forGarages', section: 'garages' },
];

/** Floating glass pill navbar shared by the public pages (landing, login, admin login). */
export default function PublicNav() {
  const { user } = useAuth();
  const { t, site } = useI18n();
  // hide links to home sections the admin has switched off
  const links = LINKS.filter((l) => site.sections[l.section] !== false);
  const { pathname, hash } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const langBtn = <LanguageSelect />;
  // round person icon, as on the reference site: log in, or open the dashboard when signed in
  const accountLabel = user ? t('nav.dashboard') : t('login');
  const accountBtn = (
    <Link className={`round-btn${pathname === '/login' ? ' is-active' : ''}`} to={user ? homeFor(user) : '/login'} aria-label={accountLabel} title={accountLabel}>
      <UserRound size={19} />
    </Link>
  );
  const action = user ? (
    <Link className="nav-btn primary" to={homeFor(user)}><LayoutDashboard size={16} /> {t('nav.dashboard')}</Link>
  ) : (
    <Link className="nav-btn primary" to="/login"><LogIn size={16} /> {t('login')}</Link>
  );

  return (
    <header className="site-nav">
      <nav className="nav-bar" aria-label={t('cx.nav.main')}>
        <Link to="/" className="nav-logo" aria-label={t('appName')}><Logo /></Link>

        <div className="nav-links">
          {links.map((l) => (
            <Link key={l.hash} className={`nav-link${pathname === '/' && hash === l.hash ? ' is-active' : ''}`} to={`/${l.hash}`}>{t(l.key)}</Link>
          ))}
        </div>

        <div className="nav-tools">{langBtn}<ThemeToggle className="round-btn" />{accountBtn}</div>

        <div className="nav-small">
          {langBtn}
          <ThemeToggle className="round-btn" />
          {accountBtn}
          <button type="button" className="round-btn" aria-label={open ? t('nav.menuClose') : t('nav.menuOpen')} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {open && (
          <div className="nav-sheet" onClick={(e) => e.target.closest('a') && setOpen(false)}>
            {links.map((l) => <Link key={l.hash} className="menu-item" to={`/${l.hash}`}>{t(l.key)}</Link>)}
            <div className="nav-sheet-foot">{action}</div>
          </div>
        )}
      </nav>
    </header>
  );
}

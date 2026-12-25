import { BadgeCheck, Siren, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import Logo from './Logo';

const YEAR = new Date().getFullYear();

const EXPLORE = [
  { hash: '#how', key: 'nav.how', section: 'how' },
  { hash: '#features', key: 'nav.features', section: 'features' },
  { hash: '#doorstep', key: 'nav.doorstepCare', section: 'doorstep' },
  { hash: '#garages', key: 'nav.forGarages', section: 'garages' },
];

/** A little road with a car driving along it, drawn on top of the footer. */
function Road() {
  return (
    <div className="ft-road" aria-hidden="true">
      <span className="ft-lane" />
      <svg className="ft-car" viewBox="0 0 64 26">
        <path className="ft-car-body" d="M4 19v-5c0-1.6 1-2.6 2.6-2.9l8-1.4 6.6-5.3C22.6 3.3 24 3 25.6 3h14.6c1.8 0 3.2.7 4.3 2l5.2 6 7.4 1.3C59 12.6 60 13.7 60 15.4V19c0 .9-.7 1.6-1.6 1.6H5.6C4.7 20.6 4 19.9 4 19Z" />
        <path className="ft-car-glass" d="M24 6.5h7.5v5H18.5l4.3-3.9c.4-.7.9-1.1 1.2-1.1Zm10 0h6c.9 0 1.6.3 2.2 1l3.4 4H34Z" />
        <circle className="ft-wheel" cx="17" cy="20.5" r="4.3" />
        <circle className="ft-wheel" cx="47" cy="20.5" r="4.3" />
        <rect className="ft-light" x="57.5" y="13.6" width="2.5" height="2.4" rx="1" />
      </svg>
    </div>
  );
}

/**
 * Footer for every page. Public pages get the full footer (brand, links, badges);
 * pages inside the app pass `compact` for a single slim row.
 */
export default function SiteFooter({ compact = false }) {
  const { t, site } = useI18n();
  const { user } = useAuth();
  const links = EXPLORE.filter((l) => site.sections[l.section] !== false);

  const bottom = (
    <div className="ft-bottom">
      {compact
        ? <Link to="/" className="ft-mini-logo" aria-label={t('appName')}><Logo /></Link>
        : <span>© {YEAR} {t('appName')} · {t('footer.place')}</span>}
      <span className="credit">{t('footer.credit')} <b className="ft-sign">Prajwal Pokhrel</b></span>
    </div>
  );

  if (compact) {
    return <footer className="footer rich compact"><Road />{bottom}</footer>;
  }

  return (
    <footer className="footer rich">
      <Road />
      <div className="ft-top">
        <div className="ft-brand">
          <Link to="/" aria-label={t('appName')}><Logo /></Link>
          <p>{t('tagline')}</p>
          <ul className="ft-badges">
            <li><Siren size={14} /> {t('footer.badge.sos')}</li>
            <li><BadgeCheck size={14} /> {t('footer.badge.verified')}</li>
            <li><Wallet size={14} /> {t('footer.badge.pay')}</li>
          </ul>
        </div>
        {links.length > 0 && (
          <nav className="ft-col" aria-label={t('footer.explore')}>
            <h4>{t('footer.explore')}</h4>
            {links.map((l) => <Link key={l.hash} to={`/${l.hash}`}>{t(l.key)}</Link>)}
          </nav>
        )}
        <nav className="ft-col" aria-label={t('footer.account')}>
          <h4>{t('footer.account')}</h4>
          {user
            ? <Link to={homeFor(user)}>{t('nav.dashboard')}</Link>
            : <Link to="/login">{t('footer.signin')}</Link>}
          <Link to="/admin/login">{t('footer.admin')}</Link>
        </nav>
      </div>
      {bottom}
    </footer>
  );
}

import { Bell, Car, ClipboardList, CreditCard, Gauge, Home, LifeBuoy, LogOut, Map, Settings, ShieldCheck, Users, Wallet, WifiOff, Wrench } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useOnline } from '../hooks/useOnline';
import GarageAlerts from './GarageAlerts';

const NAV = {
  traveler: [
    { to: '/app', label: 'nav.sos', icon: LifeBuoy, end: true },
    { to: '/app/requests', label: 'nav.requests', icon: ClipboardList },
    { to: '/app/doorstep', label: 'nav.doorstep', icon: Home },
    { to: '/app/glovebox', label: 'nav.glovebox', icon: Bell },
    { to: '/app/vehicles', label: 'nav.vehicles', icon: Car },
    { to: '/app/offline', label: 'nav.offline', icon: WifiOff },
  ],
  garage: [
    { to: '/garage', label: 'nav.dashboard', icon: Gauge, end: true },
    { to: '/garage/jobs', label: 'nav.jobs', icon: Wrench },
    { to: '/garage/earnings', label: 'nav.earnings', icon: Wallet },
    { to: '/garage/subscription', label: 'nav.subscription', icon: CreditCard },
    { to: '/garage/profile', label: 'nav.profile', icon: ShieldCheck },
  ],
  admin: [
    { to: '/admin', label: 'nav.dashboard', icon: Map, end: true },
    { to: '/admin/garages', label: 'nav.kyc', icon: ShieldCheck },
    { to: '/admin/requests', label: 'nav.allRequests', icon: ClipboardList },
    { to: '/admin/users', label: 'nav.users', icon: Users },
    { to: '/admin/payments', label: 'nav.payments', icon: CreditCard },
    { to: '/admin/settings', label: 'nav.settings', icon: Settings },
  ],
};

export default function Layout() {
  const { user, signOut } = useAuth();
  const { t, lang, setLang } = useI18n();
  const online = useOnline();
  const navigate = useNavigate();
  const items = NAV[user?.role] || [];

  return (
    <div className="shell">
      {!online && user?.role === 'traveler' && (
        <div className="offline-strip">
          {t('offline.banner')}
          <NavLink to="/app/offline">{t('offline.open')} →</NavLink>
        </div>
      )}
      <header className="topbar">
        <NavLink to="/" className="brand"><img src="/favicon.svg" alt="" /> {t('appName')}</NavLink>
        <nav>
          {items.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end}>{t(label)}</NavLink>
          ))}
        </nav>
        <div className="right">
          <button className="lang-toggle" onClick={() => setLang(lang === 'en' ? 'ne' : 'en')} title="Language">{lang === 'en' ? 'नेपाली' : 'English'}</button>
          {user && (
            <button className="lang-toggle" onClick={() => { signOut(); navigate('/'); }} title={t('logout')}>
              <LogOut size={14} />
            </button>
          )}
        </div>
      </header>
      {user?.role === 'garage' && <GarageAlerts />}
      <main className="container"><Outlet /></main>
      <nav className="bottom-nav">
        {items.slice(0, 5).map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}><Icon size={20} />{t(label)}</NavLink>
        ))}
      </nav>
    </div>
  );
}

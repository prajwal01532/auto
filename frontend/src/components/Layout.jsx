import { FilePenLine, Images, Bell, Car, ClipboardList, CreditCard, Gauge, HandCoins, LifeBuoy, LogOut, Map, MessageCircle, Settings, ShieldCheck, Store, Tags, Users, Wallet, WifiOff, Wrench, CalendarClock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSocketEvent } from '../hooks/useSocketEvent';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useOnline } from '../hooks/useOnline';
import GarageAlerts from './GarageAlerts';
import Logo from './Logo';
import SiteFooter from './SiteFooter';
import ThemeToggle from './ThemeToggle';
import LanguageSelect from './LanguageSelect';

const NAV = {
  // mobile: false = top bar only; the phone tab bar keeps the five most used sections
  traveler: [
    { to: '/app', label: 'nav.sos', icon: LifeBuoy, end: true },
    { to: '/app/doorstep', label: 'nav.doorstep', icon: CalendarClock },
    { to: '/app/garages', label: 'nav.garages', icon: Store },
    { to: '/app/requests', label: 'nav.requests', icon: ClipboardList },
    { to: '/app/chats', label: 'nav.chats', icon: MessageCircle, chats: true },
    { to: '/app/vehicles', label: 'nav.vehicles', icon: Car, mobile: false },
    { to: '/app/glovebox', label: 'nav.glovebox', icon: Bell, mobile: false },
  ],
  garage: [
    { to: '/garage', label: 'nav.dashboard', icon: Gauge, end: true },
    { to: '/garage/jobs', label: 'nav.jobs', icon: Wrench },
    { to: '/garage/chats', label: 'nav.chats', icon: MessageCircle, chats: true },
    { to: '/garage/earnings', label: 'nav.earnings', icon: Wallet },
    { to: '/garage/prices', label: 'nav.prices', icon: Tags, mobile: false },
    { to: '/garage/subscription', label: 'nav.subscription', icon: CreditCard, mobile: false },
    { to: '/garage/profile', label: 'nav.profile', icon: ShieldCheck },
  ],
  admin: [
    { to: '/admin', label: 'nav.dashboard', icon: Map, end: true },
    { to: '/admin/garages', label: 'nav.kyc', icon: ShieldCheck },
    { to: '/admin/requests', label: 'nav.allRequests', icon: ClipboardList },
    { to: '/admin/users', label: 'nav.users', icon: Users },
    { to: '/admin/payments', label: 'nav.payments', icon: CreditCard },
    { to: '/admin/payouts', label: 'nav.payouts', icon: HandCoins },
    { to: '/admin/content', label: 'nav.content', icon: FilePenLine },
    { to: '/admin/slides', label: 'nav.slides', icon: Images },
    { to: '/admin/settings', label: 'nav.settings', icon: Settings },
  ],
};

/** Unread direct-chat count, kept live from socket events. */
function useUnreadChats(enabled, pathname) {
  const [unread, setUnread] = useState(0);
  const load = useCallback(() => { if (enabled) api.get('/chats').then((r) => setUnread(r.unread || 0)).catch(() => {}); }, [enabled]);
  useEffect(() => { load(); }, [load, pathname]);
  useSocketEvent('dm:message', () => setTimeout(load, 300));
  useEffect(() => { window.addEventListener('chats:read', load); return () => window.removeEventListener('chats:read', load); }, [load]);
  return unread;
}

const Badge = ({ n }) => (n > 0 ? <b className="nav-badge">{n > 9 ? '9+' : n}</b> : null);

export default function Layout() {
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  const online = useOnline();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const fullBleed = pathname === '/app'; // the SOS screen is a full-bleed map
  const items = NAV[user?.role] || [];
  const unread = useUnreadChats(['traveler', 'garage'].includes(user?.role), pathname);

  return (
    <div className={`shell ${user?.role === 'admin' ? 'admin' : ''} ${fullBleed ? 'full-bleed' : ''}`}>
      {!online && user?.role === 'traveler' && (
        <div className="offline-strip">
          <WifiOff size={14} className="icon-inline" /> {t('offline.banner')}
          <NavLink to="/app/offline">{t('offline.open')} →</NavLink>
        </div>
      )}
      <header className="topbar">
        <NavLink to={user ? `/${user.role === 'traveler' ? 'app' : user.role}` : '/'} className="brand">
          <Logo />
        </NavLink>
        <nav aria-label={t('cx.nav.main')}>
          {items.map(({ to, label, icon: Icon, end, chats }) => (
            <NavLink key={to} to={to} end={end}><Icon size={16} />{t(label)}{chats && <Badge n={unread} />}</NavLink>
          ))}
        </nav>
        <div className="right">
          {user && <span className="user-chip">{user.name || user.phone}</span>}
          {user?.role === 'traveler' && <NavLink to="/app/vehicles" className="icon-btn mobile-only" aria-label={t('nav.vehicles')} title={t('nav.vehicles')}><Car size={16} /></NavLink>}
          {user?.role === 'garage' && <NavLink to="/garage/prices" className="icon-btn mobile-only" aria-label={t('nav.prices')} title={t('nav.prices')}><Tags size={16} /></NavLink>}
          <LanguageSelect className="lang-toggle" />
          <ThemeToggle />
          {user && (
            <button className="icon-btn" onClick={() => { signOut(); navigate('/'); }} aria-label={t('logout')} title={t('logout')}>
              <LogOut size={16} />
            </button>
          )}
        </div>
      </header>
      {user?.role === 'admin' && (
        <nav className="sub-nav" aria-label={t('cx.nav.adminSections')}>
          {items.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end}><Icon size={15} />{t(label)}</NavLink>)}
        </nav>
      )}
      {user?.role === 'garage' && <GarageAlerts />}
      <main className={`container ${fullBleed ? 'full' : 'has-footer'}`}>{fullBleed ? <Outlet /> : <><div className="page-body"><Outlet /></div><SiteFooter compact /></>}</main>
      {user?.role !== 'admin' && <nav className="bottom-nav" aria-label={t('cx.nav.main')}>
        {items.filter((i) => i.mobile !== false).map(({ to, label, icon: Icon, end, chats }) => (
          <NavLink key={to} to={to} end={end}><span className="nav-ic"><Icon size={21} />{chats && <Badge n={unread} />}</span><span>{t(label)}</span></NavLink>
        ))}
      </nav>}
    </div>
  );
}

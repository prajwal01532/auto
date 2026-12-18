import { ClipboardCheck, CreditCard, KeyRound, MapPin, Siren, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import Slider from '../components/Slider';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useApi } from '../hooks/useApi';
import { DOORSTEP_SERVICES } from '../lib/constants';
import { money } from '../lib/format';

const FEATURES = [
  { Icon: Siren, title: 'One-tap SOS', text: 'Your GPS is detected automatically. Choose the problem and help is on its way.' },
  { Icon: CreditCard, title: 'Pay a small advance', text: 'A per-kilometre advance by eSewa or Khalti QR confirms your request. It is deducted from the final bill.' },
  { Icon: MapPin, title: 'Compare live offers', text: 'Verified garages bid with ETA, rating and price. You choose, then track them live.' },
  { Icon: KeyRound, title: 'OTP on arrival', text: 'Work starts only when you share your 4-digit code with the mechanic.' },
  { Icon: ClipboardCheck, title: 'Itemized digital bill', text: 'Parts, labour and travel listed clearly. Pay the balance by eSewa/Khalti QR or cash.' },
  { Icon: WifiOff, title: 'Works without data', text: 'In a dead zone? Send an SMS SOS and call saved garages near you.' },
];

export default function Landing() {
  const { user } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { data } = useApi('/settings/public');
  const s = data?.settings;
  const { data: slideRes } = useApi('/slides');
  const slides = slideRes?.slides || [];
  const steps = ['Sign up with your email', 'Tap what went wrong', `Pay the advance by eSewa or Khalti QR${s ? ` (${money(s.perKmRate, s.currency)} per km)` : ''}`, 'Pick an offer and track your mechanic', 'Pay the balance after the service'];

  return (
    <>
      <div className="landing-bar">
        <div className="inner">
          <div className="brand"><Logo /></div>
          <div className="row nowrap">
            <button className="lang-toggle" onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}>{lang === 'en' ? 'नेपाली' : 'EN'}</button>
            {user ? <Link className="btn primary sm" to={homeFor(user)}>Dashboard</Link> : <Link className="btn primary sm" to="/login">{t('login')}</Link>}
          </div>
        </div>
      </div>

      <section className="hero">
        <div className="hero-inner">
          <div>
            <div className="eyebrow">Roadside help across Nepal</div>
            <h1>Broken down? Verified help is one tap away.</h1>
            <p className="lead">KYC-verified garages and towing operators on every major highway, plus doorstep servicing at your home or office.</p>
            <div className="cta-row">
              {user ? (
                <Link className="btn primary lg" to={homeFor(user)}>Open my dashboard</Link>
              ) : (
                <>
                  <Link className="btn primary lg" to="/login"><Siren size={20} /> Get roadside help</Link>
                  <Link className="btn ghost lg" to="/login?role=garage">Join as a garage</Link>
                </>
              )}
            </div>
          </div>
          {slides.length ? <Slider slides={slides} /> : (
            <div className="hero-card">
              <h3>How it works</h3>
              <ol>{steps.map((x) => <li key={x}>{x}</li>)}</ol>
            </div>
          )}
        </div>
      </section>

      {slides.length > 0 && (
        <section className="section">
          <h2>How it works</h2>
          <div className="steps mt">
            {steps.map((x, i) => <div key={x} className="card step"><span className="n">{i + 1}</span><b>{x}</b></div>)}
          </div>
        </section>
      )}

      <section className={`section ${slides.length ? 'tight' : ''}`}>
        <h2>Built for the moment you are stranded</h2>
        <p className="muted">Simple, fast and transparent.</p>
        <div className="grid grid-3 mt">
          {FEATURES.map(({ Icon, title, text }) => (
            <div key={title} className="card feature">
              <div className="ico"><Icon size={22} /></div>
              <h3>{title}</h3>
              <p className="muted" style={{ margin: 0 }}>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section tight">
        <h2>Doorstep auto-care</h2>
        <div className="grid grid-4 mt">
          {DOORSTEP_SERVICES.map(({ key: k, Icon }) => (
            <div key={k} className="card feature">
              <div className="ico"><Icon size={22} /></div>
              <h3>{t(`service.${k}`)}</h3>
              <p className="muted" style={{ margin: 0 }}>{t(`service.${k}.desc`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section tight">
        <div className="card tint">
          <div className="split even">
            <div>
              <h2>For garages & towing operators</h2>
              <p>Get verified once, receive live job alerts, send offers, issue digital invoices and track your earnings.</p>
              <Link className="btn primary" to="/login?role=garage">Register your garage</Link>
            </div>
            {s && (
              <div className="grid grid-2">
                <div className="card"><small>Monthly</small><div className="price">{money(s.monthlyPlanPrice, s.currency)}</div><small>per month</small></div>
                <div className="card"><small>Annual</small><div className="price">{money(s.annualPlanPrice, s.currency)}</div><small>per year</small></div>
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="footer">
        © {new Date().getFullYear()} {t('appName')} · Kathmandu, Nepal · <Link to="/admin/login" style={{ color: '#94a3b8' }}>Admin</Link>
      </footer>
    </>
  );
}

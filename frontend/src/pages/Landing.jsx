import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useApi } from '../hooks/useApi';
import { money } from '../lib/format';

const FEATURES = [
  { icon: '🚨', title: 'One-tap SOS', text: 'GPS auto-detected. Big, high-contrast buttons for Flat Tire, Dead Battery, Engine Trouble, Overheating, Towing and Out of Fuel.' },
  { icon: '📶', title: 'Offline highway mode', text: 'No data in the gorge? Send an SMS SOS with your compressed GPS and dial cached top-rated garages within 15 km.' },
  { icon: '💬', title: 'Live bidding, fair prices', text: 'Compare offers by distance, ETA, rating, inspection rate and a travel fee locked per km.' },
  { icon: '🔐', title: 'OTP arrival handshake', text: 'Work only starts after the mechanic enters your 4-digit arrival code. Live tracking and chat on the way.' },
  { icon: '🧾', title: 'Itemized digital bills', text: 'Parts, labour and travel itemized. Pay with eSewa, Khalti, Fonepay QR or cash, then rate your mechanic.' },
  { icon: '🗂️', title: 'Digital Glovebox', text: 'Never miss Bluebook renewal, Green Sticker pollution checks or periodic servicing again.' },
];

export default function Landing() {
  const { user } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { data } = useApi('/settings/public');
  const s = data?.settings;

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <div className="row between mb">
              <div className="brand"><img src="/favicon.svg" alt="" width="36" /> {t('appName')}</div>
              <button className="lang-toggle" onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}>{lang === 'en' ? 'नेपाली' : 'English'}</button>
            </div>
            <div className="eyebrow">Built for Nepal's highways</div>
            <h1>Broken down? Help is one tap away — even without data.</h1>
            <p className="lead">KYC-verified garages and towing operators across the Prithvi, Araniko, BP, Siddhartha and Mahendra highways, plus doorstep servicing at home or office.</p>
            <div className="row mt">
              {user ? (
                <Link className="btn primary lg" to={homeFor(user)}>Open my dashboard →</Link>
              ) : (
                <>
                  <Link className="btn sos lg" to="/login">🚨 Get roadside help</Link>
                  <Link className="btn ghost lg" style={{ color: '#fff', borderColor: '#475569' }} to="/login?role=garage">Join as a garage</Link>
                </>
              )}
            </div>
          </div>
          <div className="hero-card">
            <h3>How it works</h3>
            <ol style={{ paddingLeft: '1.2rem', lineHeight: 1.9, color: '#e2e8f0' }}>
              <li>Log in with your mobile number + OTP (15 seconds)</li>
              <li>Tap your problem — nearby verified garages are alerted</li>
              <li>Pick the best offer by ETA, rating and price</li>
              <li>Track the mechanic live, share your arrival OTP</li>
              <li>Get an itemized bill, pay digitally, rate the service</li>
            </ol>
            {s && <p style={{ color: '#fdba74', margin: 0 }}>Transparent travel fee: <b>{money(s.perKmRate, s.currency)}/km</b></p>}
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Emergency roadside rescue</h2>
        <p className="muted">Engineered for zero-panic use when you are stranded.</p>
        <div className="grid grid-3 mt">
          {FEATURES.map((f) => (
            <div key={f.title} className="card feature">
              <div className="icon">{f.icon}</div>
              <h3>{f.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <h2>Doorstep & home auto-care</h2>
        <div className="grid grid-4 mt">
          {['periodic_servicing', 'minor_repair', 'battery_tire', 'pre_trip_audit'].map((k) => (
            <div key={k} className="card feature">
              <h3>{t(`service.${k}`)}</h3>
              <p className="muted" style={{ margin: 0 }}>{t(`service.${k}.desc`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="card" style={{ background: 'var(--brand-soft)', borderColor: '#fed7aa' }}>
          <div className="split">
            <div>
              <h2>For garages & towing operators</h2>
              <p>Get verified once and receive loud live SOS alerts, turn-by-turn navigation to stranded motorists, automatic travel fee calculation, an itemized invoice generator, and a daily/monthly earnings tracker.</p>
              <Link className="btn primary" to="/login?role=garage">Register your garage</Link>
            </div>
            {s && (
              <div className="grid grid-2">
                <div className="card"><small>Monthly</small><div className="price">{money(s.monthlyPlanPrice, s.currency)}</div><small>per month</small></div>
                <div className="card"><small>Annual Pro</small><div className="price">{money(s.annualPlanPrice, s.currency)}</div><small>per year · 2 months free</small></div>
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="footer">
        © {new Date().getFullYear()} Sahayog Auto · Kathmandu, Nepal · <Link to="/admin/login" style={{ color: '#94a3b8' }}>Admin</Link>
      </footer>
    </>
  );
}

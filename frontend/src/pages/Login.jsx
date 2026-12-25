import { Car, Check, Eye, EyeOff, Wrench } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthArt from '../components/AuthArt';
import PublicNav from '../components/PublicNav';
import SiteFooter from '../components/SiteFooter';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import api from '../lib/api';

const ROLES = [
  { key: 'traveler', Icon: Car, hint: 'auth.who.t' },
  { key: 'garage', Icon: Wrench, hint: 'auth.who.g' },
];

export default function Login() {
  const { user, signIn } = useAuth();
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const wantsGarage = params.get('role') === 'garage';
  const [mode, setMode] = useState(wantsGarage ? 'signup' : 'login');
  const [role, setRole] = useState(wantsGarage ? 'garage' : 'traveler');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const g = role === 'garage';
  // keep ?role=garage in the address bar in step with the choice (and keep where the user came from)
  const pickRole = (next) => {
    setRole(next);
    setParams(next === 'garage' ? { role: 'garage' } : {}, { replace: true, state: location.state });
  };
  const login = mode === 'login';
  const heading = login ? (g ? 'auth.g.welcome' : 'auth.welcome') : (g ? 'auth.g.create' : 'auth.create');
  const sub = login ? (g ? 'auth.g.welcomeSub' : 'auth.welcomeSub') : (g ? 'auth.g.createSub' : 'auth.createSub');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = login
        ? await api.post('/auth/login', { email: form.email, password: form.password })
        : await api.post('/auth/register', { ...form, role });
      signIn(res);
      const dest = location.state?.from || homeFor(res.user);
      navigate(res.user.role === 'garage' && !res.garage ? '/garage/profile' : dest, { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
    <PublicNav />
    <div className="auth-wrap with-nav auth-split">
      <AuthArt role={role} t={t} />

      <div className="card auth-card">
        <div className="auth-who" role="radiogroup" aria-label={t('auth.iam')}>
          <span className="auth-who-label">{t('auth.iam')}</span>
          <div className="auth-who-opts">
            {ROLES.map(({ key, Icon, hint }) => (
              <button key={key} type="button" role="radio" aria-checked={role === key}
                className={`auth-who-opt${role === key ? ' on' : ''}`} onClick={() => pickRole(key)}>
                <span className="ic"><Icon size={20} /></span>
                <span className="txt"><b>{t(`auth.${key}`)}</b><small>{t(hint)}</small></span>
                <span className="tick">{role === key && <Check size={13} />}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="auth-title">
          <h1>{t(heading)}</h1>
          <p>{t(sub)}</p>
        </div>

        <div className="seg mb">
          <button type="button" className={login ? 'on' : ''} onClick={() => setMode('login')}>{t('login')}</button>
          <button type="button" className={!login ? 'on' : ''} onClick={() => setMode('signup')}>{t('auth.signup')}</button>
        </div>

        <form className="stack" onSubmit={submit}>
          {!login && (
            <label className="field">{t(g ? 'auth.g.ownerName' : 'auth.fullName')}<input autoComplete="name" value={form.name} onChange={set('name')} required minLength={2} maxLength={80} /></label>
          )}
          <label className="field">{t('auth.email')}<input type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required /></label>
          {!login && (
            <label className="field">{t('auth.phone')}
              <input inputMode="numeric" autoComplete="tel" placeholder="98XXXXXXXX" value={form.phone} maxLength={10} pattern="9[6-9]\d{8}" onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} required />
              <span className="hint">{t(g ? 'auth.g.mobileHint' : 'auth.mobileHint')}</span>
            </label>
          )}
          <label className="field">{t('auth.password')}
            <span style={{ position: 'relative', display: 'block' }}>
              <input type={show ? 'text' : 'password'} autoComplete={login ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} required minLength={login ? 1 : 6} style={{ paddingRight: '3rem' }} />
              <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? t('auth.hidePw') : t('auth.showPw')}
                style={{ position: 'absolute', right: 4, top: 4, border: 0, color: 'var(--muted)', height: 36 }}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </span>
            {!login && <span className="hint">{t('auth.passwordHint')}</span>}
          </label>
          <button className="cta" disabled={busy}>{busy ? t('loading') : login ? t('login') : t(g ? 'auth.g.createBtn' : 'auth.createBtn')}</button>
        </form>
        {!login && g && <p className="auth-note">{t('auth.g.next')}</p>}
      </div>
    </div>
    <SiteFooter />
    </>
  );
}

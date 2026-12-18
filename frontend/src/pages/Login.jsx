import { Car, Eye, EyeOff, Wrench } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from '../components/Logo';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import api from '../lib/api';

export default function Login() {
  const { user, signIn } = useAuth();
  const { t, lang, setLang } = useI18n();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const wantsGarage = params.get('role') === 'garage';
  const [mode, setMode] = useState(wantsGarage ? 'signup' : 'login');
  const [role, setRole] = useState(wantsGarage ? 'garage' : 'traveler');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = mode === 'login'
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
    <div className="auth-wrap">
      <div className="auth-hero">
        <div className="row between">
          <Link to="/" className="logo" aria-label={t('appName')}><Logo /></Link>
          <button className="lang-toggle" type="button" onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}>{lang === 'en' ? 'नेपाली' : 'EN'}</button>
        </div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p>{mode === 'login' ? 'Log in to get roadside help or manage your garage.' : 'Join in under a minute.'}</p>
      </div>

      <div className="card">
        <div className="seg mb">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Log in</button>
          <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Sign up</button>
        </div>

        <form className="stack" onSubmit={submit}>
          {mode === 'signup' && (
            <>
              <div className="seg">
                <button type="button" className={role === 'traveler' ? 'on' : ''} onClick={() => setRole('traveler')}><Car size={16} /> {t('auth.traveler')}</button>
                <button type="button" className={role === 'garage' ? 'on' : ''} onClick={() => setRole('garage')}><Wrench size={16} /> {t('auth.garage')}</button>
              </div>
              <label className="field">Full name<input autoComplete="name" value={form.name} onChange={set('name')} required minLength={2} maxLength={80} /></label>
            </>
          )}
          <label className="field">Email<input type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required /></label>
          {mode === 'signup' && (
            <label className="field">Mobile number
              <input inputMode="numeric" autoComplete="tel" placeholder="98XXXXXXXX" value={form.phone} maxLength={10} pattern="9[6-9]\d{8}" onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} required />
              <span className="hint">Garages and mechanics call this number.</span>
            </label>
          )}
          <label className="field">Password
            <span style={{ position: 'relative', display: 'block' }}>
              <input type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} required minLength={mode === 'signup' ? 6 : 1} style={{ paddingRight: '3rem' }} />
              <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
                style={{ position: 'absolute', right: 4, top: 4, border: 0, color: 'var(--muted)', height: 36 }}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </span>
            {mode === 'signup' && <span className="hint">At least 6 characters.</span>}
          </label>
          <button className="cta" disabled={busy}>{busy ? t('loading') : mode === 'login' ? 'Log in' : 'Create account'}</button>
        </form>
      </div>
    </div>
  );
}

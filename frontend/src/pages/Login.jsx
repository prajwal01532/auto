import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import api from '../lib/api';

export default function Login() {
  const { user, signIn } = useAuth();
  const { t, lang, setLang } = useI18n();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState(params.get('role') === 'garage' ? 'garage' : 'traveler');
  const [busy, setBusy] = useState(false);
  const [devOtp, setDevOtp] = useState('');

  if (user) return <Navigate to={homeFor(user)} replace />;

  const sendOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/auth/otp/request', { phone });
      setDevOtp(res.devOtp || '');
      setStep('otp');
      toast.success('OTP sent');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/auth/otp/verify', { phone, code, role, name: name || undefined });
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
    <div className="container narrow" style={{ paddingTop: '3rem' }}>
      <div className="row between mb">
        <Link to="/" className="row" style={{ fontWeight: 800, color: 'var(--ink)' }}><img src="/favicon.svg" width="32" alt="" /> {t('appName')}</Link>
        <button className="btn ghost sm" onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}>{lang === 'en' ? 'नेपाली' : 'English'}</button>
      </div>
      <div className="card">
        <h2>{t('login')}</h2>
        <p className="muted">{t('tagline')}</p>
        {step === 'phone' ? (
          <form className="stack" onSubmit={sendOtp}>
            <div>
              <div className="field" style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 6 }}>{t('auth.iam')}</div>
              <div className="chips">
                <button type="button" className={`chip ${role === 'traveler' ? 'on' : ''}`} onClick={() => setRole('traveler')}>🚗 {t('auth.traveler')}</button>
                <button type="button" className={`chip ${role === 'garage' ? 'on' : ''}`} onClick={() => setRole('garage')}>🔧 {t('auth.garage')}</button>
              </div>
            </div>
            <label className="field">{t('auth.phone')}
              <input inputMode="numeric" autoComplete="tel" placeholder="98XXXXXXXX" value={phone} maxLength={10} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} required pattern="9[6-9]\d{8}" autoFocus />
            </label>
            <label className="field">{t('auth.name')}
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </label>
            <button className="btn primary lg" disabled={busy || phone.length !== 10}>{busy ? t('loading') : t('auth.sendOtp')}</button>
            <small>Role applies to new accounts. Existing accounts keep their role.</small>
          </form>
        ) : (
          <form className="stack" onSubmit={verify}>
            <p>Code sent to <b>{phone}</b> · <button type="button" className="btn ghost sm" onClick={() => setStep('phone')}>Change</button></p>
            {devOtp && <div className="banner info">Development mode — your OTP is <b>{devOtp}</b> (no SMS gateway configured yet)</div>}
            <label className="field">{t('auth.otp')}
              <input className="otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus required />
            </label>
            <button className="btn primary lg" disabled={busy || code.length !== 4}>{busy ? t('loading') : t('auth.verify')}</button>
          </form>
        )}
      </div>
    </div>
  );
}

import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import PublicNav from '../components/PublicNav';
import SiteFooter from '../components/SiteFooter';
import { homeFor, useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import api, { TOKEN_KEY } from '../lib/api';

export default function AdminLogin() {
  const { user, signIn } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.user.role !== 'admin') {
        localStorage.removeItem(TOKEN_KEY);
        throw new Error(t('admin.notAdmin'));
      }
      signIn(res);
      navigate('/admin', { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
    <PublicNav />
    <div className="auth-wrap with-nav">
      <div className="auth-hero">
        <div className="logo"><span className="badge brand ic"><ShieldCheck size={14} /> {t('cx.role.admin')}</span></div>
        <h1>{t('admin.title')}</h1>
        <p>{t('admin.sub')}</p>
      </div>
      <div className="card">
        <form className="stack" onSubmit={submit}>
          <label className="field">{t('auth.email')}<input type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="field">{t('auth.password')}<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="cta" disabled={busy}>{busy ? t('admin.signingIn') : t('admin.signIn')}</button>
        </form>
        <p className="center mt" style={{ marginBottom: 0 }}><Link to="/login" className="muted">{t('admin.back')}</Link></p>
      </div>
    </div>
    <SiteFooter />
    </>
  );
}

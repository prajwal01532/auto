import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { homeFor, useAuth } from '../context/AuthContext';
import api, { TOKEN_KEY } from '../lib/api';

export default function AdminLogin() {
  const { user, signIn } = useAuth();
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
        throw new Error('This account is not an administrator');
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
    <div className="auth-wrap">
      <div className="auth-hero">
        <div className="logo row between"><Logo /><span className="badge brand ic"><ShieldCheck size={14} /> Admin</span></div>
        <h1>Admin sign in</h1>
        <p>Manage garages, requests, users and pricing.</p>
      </div>
      <div className="card">
        <form className="stack" onSubmit={submit}>
          <label className="field">Email<input type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="field">Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="cta" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="center mt" style={{ marginBottom: 0 }}><Link to="/login" className="muted">Back to app login</Link></p>
      </div>
    </div>
  );
}

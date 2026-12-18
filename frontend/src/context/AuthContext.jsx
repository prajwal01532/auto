import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { TOKEN_KEY } from '../lib/api';
import { disconnectSocket } from '../lib/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [garage, setGarage] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setUser(null);
      setGarage(null);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.user);
      setGarage(res.garage);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setReady(true));
    const onLogout = () => { setUser(null); setGarage(null); disconnectSocket(); };
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, [refresh]);

  const signIn = useCallback(({ token, user: u, garage: g }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(u);
    setGarage(g || null);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    disconnectSocket();
    setUser(null);
    setGarage(null);
  }, []);

  const value = useMemo(() => ({ user, garage, setGarage, ready, signIn, signOut, refresh }), [user, garage, ready, signIn, signOut, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const homeFor = (user) => (user?.role === 'admin' ? '/admin' : user?.role === 'garage' ? '/garage' : '/app');

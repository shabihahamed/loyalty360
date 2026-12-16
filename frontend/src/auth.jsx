import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Where each role lands after logging in
export const homePath = (role) =>
  ({ admin: '/admin', owner: '/dashboard', cashier: '/pos', customer: '/portal' })[role] || '/login';

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, business: null, loading: !!tokenStore.get() });

  const loadMe = useCallback(async () => {
    try {
      const me = await api.get('/auth/me');
      setState({ user: me.user, business: me.business, loading: false });
      return me;
    } catch {
      tokenStore.clear();
      setState({ user: null, business: null, loading: false });
      return null;
    }
  }, []);

  useEffect(() => {
    if (tokenStore.get()) loadMe();
    const expired = () => setState({ user: null, business: null, loading: false });
    window.addEventListener('auth:expired', expired);
    return () => window.removeEventListener('auth:expired', expired);
  }, [loadMe]);

  const login = useCallback(
    async (email, password) => {
      const data = await api.post('/auth/login', { email, password });
      tokenStore.set(data.token);
      return loadMe();
    },
    [loadMe]
  );

  const registerBusiness = useCallback(
    async (form) => {
      const data = await api.post('/auth/register-business', form);
      tokenStore.set(data.token);
      return loadMe();
    },
    [loadMe]
  );

  const logout = useCallback(() => {
    tokenStore.clear();
    setState({ user: null, business: null, loading: false });
  }, []);

  const value = useMemo(
    () => ({ ...state, login, registerBusiness, logout, refresh: loadMe }),
    [state, login, registerBusiness, logout, loadMe]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

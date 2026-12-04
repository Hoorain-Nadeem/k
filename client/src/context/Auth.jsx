import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (body) => { const { data } = await api.post('/auth/login', body); setUser(data.user); return data.user; }, []);
  const register = useCallback(async (body) => { const { data } = await api.post('/auth/register', body); setUser(data.user); return data.user; }, []);
  const logout = useCallback(async () => { await api.post('/auth/logout').catch(() => {}); setUser(null); }, []);

  return <Ctx.Provider value={{ user, loading, login, register, logout, isAdmin: user?.role === 'admin' }}>{children}</Ctx.Provider>;
}

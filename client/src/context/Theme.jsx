import { createContext, useContext, useState, useCallback } from 'react';

const Ctx = createContext(null);
export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('theme-anim');
    const next = !root.classList.contains('dark');
    root.classList.toggle('dark', next);
    try { localStorage.setItem('miq-theme', next ? 'dark' : 'light'); } catch { /* storage unavailable */ }
    setDark(next);
    setTimeout(() => root.classList.remove('theme-anim'), 600);
  }, []);
  return <Ctx.Provider value={{ dark, toggle }}>{children}</Ctx.Provider>;
}

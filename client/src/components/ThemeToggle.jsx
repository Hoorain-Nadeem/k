import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/Theme';

export default function ThemeToggle({ className = '' }) {
  const { dark, toggle } = useTheme();
  return (
    <button onClick={toggle} className={`btn btn-ghost !p-2.5 ${className}`} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

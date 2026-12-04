import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/Auth';
import { errMsg } from '../lib/api';
import { Logo, Field } from '../components/ui';
import ThemeToggle from '../components/ThemeToggle';
import { useReducedMotion } from '../lib/motion';

function Form({ mode, onSubmit, busy }) {
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const signup = mode === 'signup';
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(f); }} className="w-full max-w-sm space-y-4">
      <h1 className="text-3xl font-extrabold">{signup ? 'Create your account' : 'Welcome back'}</h1>
      <p className="text-sm text-muted">{signup ? 'The first account becomes the administrator. Later sign-ups join as technicians.' : 'Log in to see your assets and assigned work.'}</p>
      {signup && <Field label="Full name"><input className="input" required minLength={2} value={f.name} onChange={set('name')} autoComplete="name" /></Field>}
      <Field label="Email"><input className="input" type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></Field>
      <Field label="Password" hint={signup ? 'At least 6 characters' : undefined}><input className="input" type="password" required minLength={signup ? 6 : 1} value={f.password} onChange={set('password')} autoComplete={signup ? 'new-password' : 'current-password'} /></Field>
      <button className="btn btn-primary w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}{signup ? 'Create account' : 'Log in'}</button>
    </form>
  );
}

export default function Auth({ initial }) {
  const [mode, setMode] = useState(initial);
  const [busy, setBusy] = useState(false);
  const { login, register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const reduced = useReducedMotion();
  const signup = mode === 'signup';

  const submit = async (f) => {
    setBusy(true);
    try {
      const u = signup ? await register(f) : await login(f);
      toast.success(`Welcome, ${u.name.split(' ')[0]}`);
      nav(loc.state?.from?.startsWith('/app') ? loc.state.from : '/app', { replace: true });
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const swap = (m) => { setMode(m); window.history.replaceState(null, '', `/${m}`); };
  const spring = reduced ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 20 };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div className="mb-6 flex w-full max-w-4xl items-center justify-between"><Link to="/"><Logo /></Link><ThemeToggle /></div>
      <div className="card relative grid w-full max-w-4xl overflow-hidden md:min-h-[520px] md:grid-cols-2">
        {/* sliding brand panel (desktop) */}
        <motion.div className="absolute inset-y-0 left-0 z-10 hidden w-1/2 items-end bg-[#12202b] p-10 text-[#eef1ec] md:flex" animate={{ x: signup ? '100%' : '0%' }} transition={spring}>
          <div>
            <svg width="64" height="64" viewBox="0 0 32 32" className="mb-6"><path d="M4 4h10v10H4zM18 4h10v10H18zM4 18h10v10H4zM18 18h4v4h-4zM24 24h4v4h-4z" fill="#2dbeaf" /><path d="M7 7h4v4H7z" fill="#f4bb3c" /></svg>
            <h2 className="text-3xl font-extrabold">{signup ? 'Already on the team?' : 'New to MaintainIQ?'}</h2>
            <p className="mt-2 text-[#91a2ac]">{signup ? 'Log in to pick up your assigned work.' : 'Create an account and register your first asset in minutes.'}</p>
            <button className="btn mt-6 border border-[#2dbeaf] text-[#2dbeaf] hover:bg-[#2dbeaf]/10" onClick={() => swap(signup ? 'login' : 'signup')}>{signup ? 'Log in instead' : 'Create an account'}</button>
          </div>
        </motion.div>

        {/* signup left, login right on desktop; flip between them on mobile */}
        <div className={`${signup ? 'flex' : 'hidden md:flex'} items-center justify-center p-6 md:p-10`} {...(!signup && { inert: '' })} aria-hidden={!signup}>
          <AnimatePresence mode="wait"><motion.div key="s" initial={{ rotateY: reduced ? 0 : 80, opacity: 0 }} animate={{ rotateY: 0, opacity: signup ? 1 : 0 }} transition={{ duration: 0.4 }} className="flex w-full justify-center"><Form mode="signup" onSubmit={submit} busy={busy} /></motion.div></AnimatePresence>
        </div>
        <div className={`${signup ? 'hidden md:flex' : 'flex'} items-center justify-center p-6 md:p-10`} {...(signup && { inert: '' })} aria-hidden={signup}>
          <AnimatePresence mode="wait"><motion.div key="l" initial={{ rotateY: reduced ? 0 : -80, opacity: 0 }} animate={{ rotateY: 0, opacity: !signup ? 1 : 0 }} transition={{ duration: 0.4 }} className="flex w-full justify-center"><Form mode="login" onSubmit={submit} busy={busy} /></motion.div></AnimatePresence>
        </div>
        <p className="border-t border-line p-4 text-center text-sm text-muted md:hidden">
          {signup ? 'Have an account?' : 'New here?'}{' '}
          <button className="font-semibold text-brand" onClick={() => swap(signup ? 'login' : 'signup')}>{signup ? 'Log in' : 'Create an account'}</button>
        </p>
      </div>
      <p className="mt-4 text-xs text-muted">Demo (after seeding): admin@maintainiq.dev / Admin123! · tech@maintainiq.dev / Tech123!</p>
    </div>
  );
}

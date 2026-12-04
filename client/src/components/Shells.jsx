import { NavLink, Link, useNavigate, Navigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Boxes, ClipboardList, LogOut, QrCode } from 'lucide-react';
import { useAuth } from '../context/Auth';
import ThemeToggle from './ThemeToggle';
import { Logo, Spinner } from './ui';

export function Protected({ children, role }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (role && user.role !== role) return <Navigate to="/app" replace />;
  return children;
}

const links = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/assets', label: 'Assets', icon: Boxes },
  { to: '/app/issues', label: 'Issues', icon: ClipboardList },
];

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const item = ({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand/15 text-brand' : 'text-muted hover:text-ink'}`;
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="no-print border-b border-line bg-surface lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-3 lg:flex-col lg:items-stretch lg:gap-6 lg:py-5">
          <Link to="/app"><Logo /></Link>
          <nav className="hidden lg:flex lg:flex-col lg:gap-1" aria-label="Main">
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={item}><l.icon size={17} />{l.label}</NavLink>)}
          </nav>
          <div className="flex items-center gap-2 lg:mt-auto lg:flex-col lg:items-stretch">
            <div className="hidden text-sm lg:block"><p className="font-semibold">{user.name}</p><p className="text-xs capitalize text-muted">{user.role}</p></div>
            <div className="flex gap-2">
              <ThemeToggle />
              <button className="btn btn-ghost !px-3" onClick={async () => { await logout(); nav('/'); }} aria-label="Log out"><LogOut size={17} /><span className="hidden lg:inline">Log out</span></button>
            </div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label="Main">
          {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={item}><l.icon size={16} />{l.label}</NavLink>)}
        </nav>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-8">{children}</main>
    </div>
  );
}

export function PublicShell({ children }) {
  return (
    <div className="mx-auto min-h-screen max-w-xl px-4 pb-16">
      <header className="flex items-center justify-between py-4">
        <Link to="/"><Logo /></Link>
        <ThemeToggle />
      </header>
      {children}
      <footer className="mt-10 flex items-center justify-center gap-1.5 text-xs text-muted"><QrCode size={14} /> Powered by MaintainIQ</footer>
    </div>
  );
}

export const PageHead = ({ title, children, sub }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-3xl font-extrabold">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

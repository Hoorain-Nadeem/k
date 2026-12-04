import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="font-display text-6xl font-extrabold text-brand">404</p>
      <h1 className="mt-2 text-2xl font-bold">This page does not exist</h1>
      <p className="mt-2 text-muted">The link may be mistyped. Head back and try again.</p>
      <Link to="/" className="btn btn-primary mt-6">Go to home</Link>
    </div>
  );
}

import { ArrowLeft } from 'lucide-react';
import { useNavigate, type To } from 'react-router-dom';

/**
 * The page was reached from another page of the app (not opened straight from a link, a QR or
 * a new tab): going back stays in the app. React Router numbers its history entries (`idx`).
 */
function cameFromApp(): boolean {
  const state = window.history.state as { idx?: number } | null;
  return (state?.idx ?? 0) > 0;
}

/**
 * «Volver»: back to the page the person came from, like the browser's arrow; opened straight
 * (a link, a QR, a new tab), to `fallback`, the page above this one. `tone`: on the app's dark
 * pages, or on a light one (the public pages).
 */
export function BackButton({
  fallback,
  label = 'Volver',
  tone = 'dark',
  className = '',
}: {
  fallback: To;
  label?: string;
  tone?: 'dark' | 'light' | 'inverse';
  className?: string;
}) {
  const navigate = useNavigate();
  const tones = {
    dark: 'text-neutral-200 ring-white/20 hover:bg-white/10 hover:text-white',
    light: 'bg-court-surface text-court-ink ring-court-line hover:bg-court-bg',
    inverse: 'text-white ring-white/40 hover:bg-white/15',
  };
  return (
    <button
      type="button"
      onClick={() => {
        if (cameFromApp()) void navigate(-1);
        else void navigate(fallback);
      }}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 ${tones[tone]} ${className}`}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}

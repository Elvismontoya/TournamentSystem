import { Link } from 'react-router-dom';
import { BackButton } from '../../components/ui/BackButton.tsx';
import { SITE_NAME } from '../../constants/legal.ts';

/**
 * The public pages' top bar, on their blue: «Volver» (to the page the person came from, or
 * `fallback`) and the site's name (its home page). Nothing of the system: these pages are only
 * to see results, not to change them.
 */
export function PortalTopBar({ fallback }: { fallback: string }) {
  return (
    <div className="mx-auto flex max-w-6xl items-center px-4 pt-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <BackButton fallback={fallback} tone="inverse" />
        <Link
          to="/"
          className="hidden items-center gap-2 text-sm font-semibold text-white hover:text-white/85 sm:flex"
        >
          <span className="size-3 rounded-full bg-court-ball" aria-hidden="true" />
          {SITE_NAME}
        </Link>
      </div>
    </div>
  );
}

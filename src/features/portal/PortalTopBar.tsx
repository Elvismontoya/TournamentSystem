import { Link } from 'react-router-dom';
import { BackButton } from '../../components/ui/BackButton.tsx';
import { SITE_NAME } from '../../constants/legal.ts';

/**
 * The public pages' top bar: «Volver» when given a `fallback` (the list of tournaments: to the
 * page the person came from, or there), and the site's name (its home page). A tournament's
 * pages have their one way back under it instead. Nothing of the system: these pages are only
 * to see results, not to change them.
 */
export function PortalTopBar({ fallback }: { fallback?: string }) {
  return (
    <div className="mx-auto flex max-w-[90rem] items-center px-4 pt-3 sm:px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        {fallback && <BackButton fallback={fallback} tone="inverse" />}
        <Link
          to="/"
          className={`items-center gap-2 text-sm font-semibold text-white hover:text-white/85 ${
            fallback ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <span className="size-3 rounded-full bg-court-ball" aria-hidden="true" />
          {SITE_NAME}
        </Link>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { LEGAL_PAGES, SITE_NAME } from '../constants/legal.ts';

/** The links to the legal documents (privacy, terms, cookies, refunds). */
export function LegalLinks({ className = '' }: { className?: string }) {
  return (
    <nav aria-label="Documentos legales" className={className}>
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        {LEGAL_PAGES.map((page) => (
          <li key={page.path}>
            <Link
              to={page.path}
              className="underline-offset-4 transition-colors hover:text-white hover:underline"
            >
              {page.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The foot of every page but the home page (which has its own, with the same links). */
export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.07] no-print">
      <div className="page-container flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6 text-sm text-neutral-400">
        <p>© 2026 {SITE_NAME}</p>
        <LegalLinks />
      </div>
    </footer>
  );
}

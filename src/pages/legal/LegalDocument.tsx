import { FileText } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BackButton } from '../../components/ui/BackButton.tsx';
import {
  isPending,
  LEGAL_OWNER,
  LEGAL_PAGES,
  LEGAL_UPDATED,
  LEGAL_VERSION,
} from '../../constants/legal.ts';

// The layout of the legal documents (privacy, terms, cookies, refunds): the title and its date,
// a short summary, the numbered clauses (a legal text is cited by its numbers) with an index
// that stays in view on wide screens, and the other documents at the end.

export interface LegalSection {
  /** The clause's anchor (#quien-responde). */
  id: string;
  title: string;
  content: ReactNode;
}

/** A value of the responsible's still to fill in: marked, so it isn't published as it is. */
export function Fill({ children }: { children: string }) {
  if (!isPending(children)) return <>{children}</>;
  return (
    <mark className="rounded bg-tertiary-500/15 px-1 text-tertiary-200 decoration-tertiary-400 decoration-dashed underline-offset-4 [text-decoration-line:underline]">
      {children}
    </mark>
  );
}

/** The contact email: a link to write, or the value to fill in. */
export function ContactEmail() {
  const email = LEGAL_OWNER.email;
  if (isPending(email)) return <Fill>{email}</Fill>;
  return (
    <a href={`mailto:${email}`} className="legal-link">
      {email}
    </a>
  );
}

/** A link inside the texts, to another page of the site. */
export function LegalLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="legal-link">
      {children}
    </Link>
  );
}

export function LegalDocument({
  title,
  intro,
  summary,
  sections,
}: {
  title: string;
  /** What the document is about, under the title. */
  intro: ReactNode;
  /** «En pocas palabras»: the main points, before the clauses. */
  summary: string[];
  sections: LegalSection[];
}) {
  const others = LEGAL_PAGES.filter((page) => page.title !== title);
  return (
    <div className="page-container pt-10 pb-20 sm:pt-16 sm:pb-28">
      <header className="max-w-3xl">
        <BackButton fallback="/" className="mb-5" />
        <p className="text-sm text-neutral-400">
          Última actualización: <time dateTime={LEGAL_VERSION}>{LEGAL_UPDATED}</time>
        </p>
        <h1 className="mt-3 title-page">{title}</h1>
        <div className="mt-5 text-base leading-relaxed text-neutral-200">{intro}</div>
      </header>

      <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Contenido del documento" className="lg:sticky lg:top-24 lg:self-start">
          <p className="font-display text-sm font-semibold text-white">Contenido</p>
          <ol className="mt-3 space-y-1.5 border-l border-white/10 text-sm">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="-ml-px flex gap-2 border-l border-transparent py-0.5 pl-3 text-neutral-300 transition-colors hover:border-primary-400 hover:text-white"
                >
                  <span className="text-neutral-400 tabular-nums">{index + 1}.</span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="legal-text max-w-[68ch]">
          <section
            aria-labelledby="en-pocas-palabras"
            className="rounded-2xl border border-primary-400/25 bg-primary-500/10 p-5 sm:p-6"
          >
            <h2 id="en-pocas-palabras" className="font-display text-base font-semibold text-white">
              En pocas palabras
            </h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-neutral-100 marker:text-primary-300">
              {summary.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-titulo`}>
              <h2 id={`${section.id}-titulo`}>
                <span className="text-primary-300 tabular-nums">{index + 1}.</span> {section.title}
              </h2>
              {section.content}
            </section>
          ))}
        </article>
      </div>

      <nav
        aria-label="Otros documentos legales"
        className="mt-16 border-t border-white/10 pt-8 lg:ml-[calc(15rem+4rem)]"
      >
        <p className="font-display text-sm font-semibold text-white">Otros documentos</p>
        <ul className="mt-3 flex flex-wrap gap-3">
          {others.map((page) => (
            <li key={page.path}>
              <Link
                to={page.path}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-neutral-200 transition-colors hover:border-white/30 hover:text-white"
              >
                <FileText className="size-4 text-primary-300" aria-hidden="true" />
                {page.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

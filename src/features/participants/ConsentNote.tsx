import { ShieldCheck } from 'lucide-react';

/**
 * Where players' data comes in (add one, import a list): the organizer answers for it (Ley 1581
 * de 2012) and confirms, by going on, that the players (or their parents, if minors) authorized
 * it — as the terms they accepted on signing up say.
 */
export function ConsentNote() {
  return (
    <p className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-neutral-950/40 px-4 py-3 text-xs leading-relaxed text-neutral-300">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-secondary-300" aria-hidden="true" />
      <span>
        Al inscribir confirmas que cada jugador te autorizó a registrar sus datos y mostrar sus
        resultados (si es menor de edad, su madre, padre o representante legal). Registra solo lo
        necesario para el torneo.{' '}
        <a
          href="/privacidad#menores"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary-300 underline underline-offset-2 hover:text-primary-200"
        >
          Cómo tratamos sus datos
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
      </span>
    </p>
  );
}

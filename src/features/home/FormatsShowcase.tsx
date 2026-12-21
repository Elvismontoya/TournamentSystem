import { Check } from 'lucide-react';
import { useState } from 'react';
import { FORMATS as CATALOG } from '../../constants/catalog.ts';
import { FormatDiagram } from '../tournament/FormatDiagram.tsx';
import { Eyebrow } from './parts.tsx';

/** What the home page says of each format of the catalog (by its name there). */
const ABOUT: Partial<Record<string, { text: string; facts: string[] }>> = {
  'Grupos + eliminación': {
    text: 'Fase de grupos y los mejores pasan a las llaves, como en un open de tenis de mesa.',
    facts: [
      'Grupos con cabezas de serie',
      'Pasan uno o dos de cada grupo',
      'Partido por el 3.er puesto si lo quieres',
    ],
  },
  'Grupos sucesivos': {
    text: 'Rondas de grupos: los dos primeros de cada grupo pasan a la siguiente, hasta un grupo final que define el podio.',
    facts: ['Pasan el 1.º y el 2.º de cada grupo', 'El grupo final da el podio', 'Individual'],
  },
  'Todos contra todos': {
    text: 'Un solo grupo: cada jugador enfrenta a todos los demás y la tabla da el puesto de cada uno.',
    facts: ['Hasta 20 jugadores', 'Sin llaves: manda la tabla', 'Individual'],
  },
  'Eliminación directa': {
    text: 'Llave desde el primer partido, con pases directos (byes) automáticos.',
    facts: ['Pronto en la plataforma'],
  },
};

/** The formats of the catalog, the available ones first, as the home page shows them. */
const SHOWN = CATALOG.toSorted((a, b) => Number(b.available) - Number(a.available));
const FIRST = SHOWN[0];

/**
 * «Formatos» on the home page: the formats as a list to choose from, and the chosen one big
 * on the right, with the same drawing as when creating a tournament, what it is and its main
 * rules. A format still to come says «Pronto».
 */
export function FormatsShowcase() {
  const [chosen, setChosen] = useState(FIRST.name);
  const format = SHOWN.find((item) => item.name === chosen) ?? FIRST;
  const about = ABOUT[format.name];

  return (
    <section className="border-y border-white/[0.06] bg-neutral-900/50">
      <div className="page-container grid grid-cols-[minmax(0,1fr)] gap-10 py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16 lg:py-32">
        <div>
          <Eyebrow>Formatos</Eyebrow>
          <h2 className="title-display mt-3">El formato que tu torneo necesita</h2>
          <p className="mt-5 max-w-md text-neutral-300">
            Elige cómo se juega cada torneo: la plataforma arma los grupos, las tablas y las llaves
            de ese formato.
          </p>
          <ul className="mt-8 flex flex-col gap-1.5">
            {SHOWN.map((item) => {
              const on = item.name === format.name;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setChosen(item.name);
                    }}
                    className={`flex w-full items-center gap-4 rounded-xl px-4 py-3 text-left transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.98] motion-reduce:scale-none ${
                      on
                        ? 'bg-primary-500/15 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] ring-1 ring-primary-400/40 ring-inset'
                        : 'text-neutral-300 hover:bg-primary-500/[0.07] hover:text-white'
                    }`}
                  >
                    <FormatDiagram
                      format={item.name}
                      className={`h-8 w-14 shrink-0 ${on ? 'text-primary-300' : 'text-neutral-500'}`}
                    />
                    <span className="min-w-0 flex-1 font-display font-semibold">{item.name}</span>
                    {!item.available && (
                      <span className="inline-flex h-6 items-center rounded-lg bg-tertiary-500/10 px-2 text-xs font-medium text-tertiary-300 ring-1 ring-tertiary-400/25 ring-inset">
                        Pronto
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {about && (
          <div className="surface rounded-3xl border p-2">
            {/* Keyed: the drawing and its words come in again when the format changes. */}
            <div key={format.name} className="motion-safe:animate-enter">
              <div className="grid place-items-center rounded-2xl border border-white/[0.06] bg-neutral-950/50 bg-[radial-gradient(ellipse_at_top,rgb(31_45_230/0.2),transparent_70%)] px-4 py-8 sm:py-10">
                <FormatDiagram
                  format={format.name}
                  className={`h-36 w-full max-w-md sm:h-48 ${
                    format.available ? 'text-primary-300' : 'text-neutral-500'
                  }`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 px-4 pt-6 sm:px-6">
                <h3 className="text-2xl font-semibold tracking-[-0.025em] text-white">
                  {format.name}
                </h3>
                {!format.available && (
                  <span className="inline-flex h-6 items-center rounded-lg bg-tertiary-500/10 px-2 text-xs font-medium text-tertiary-300 ring-1 ring-tertiary-400/25 ring-inset">
                    Pronto
                  </span>
                )}
              </div>
              <p className="mt-2 max-w-xl px-4 text-neutral-300 sm:px-6">{about.text}</p>
              <ul className="mt-5 grid gap-2.5 border-t border-white/[0.06] px-4 pt-5 pb-5 sm:grid-cols-3 sm:px-6 sm:pb-6">
                {about.facts.map((fact) => (
                  <li key={fact} className="flex items-start gap-2 text-sm text-neutral-200">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
                    {fact}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

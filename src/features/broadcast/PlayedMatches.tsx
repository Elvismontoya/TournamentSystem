import { CircleCheck, PencilLine, Play } from 'lucide-react';
import { useState } from 'react';
import type { PlayedMatch, Side } from '../../api/broadcast.ts';
import { Button } from '../../components/ui/Button.tsx';

const sideName = (match: PlayedMatch, side: Side) => match.players[side].join(' / ');

/** "3–1 · 11-5, 9-11, 11-7, 11-9", "W.O.", or the sets played so far. */
function resultText(match: PlayedMatch): string {
  if (match.walkover) return 'W.O.';
  const sets = match.sets.map(([a, b]) => `${String(a)}-${String(b)}`).join(', ');
  if (!match.finished) return sets ? `Sets: ${sets}` : 'Sin sets cerrados';
  const won: [number, number] = [0, 0];
  for (const [a, b] of match.sets) won[a > b ? 0 : 1] += 1;
  return `${String(won[0])}–${String(won[1])} · ${sets}`;
}

/**
 * The table's «Terminados», the last one first: the match on air as soon as it ends (it stays on
 * the scoreboard and the overlay until the next one), and the matches that left the air. Taking
 * a match off never brings one of them back: only «Editar marcador» does (to fix its score), and
 * the one on air, if any, goes to this list.
 */
export function PlayedMatches({
  items,
  onAir,
  busy,
  playing,
  onResume,
}: {
  items: PlayedMatch[];
  /** The match on air, if it is in the list (finished): it is fixed on the scoreboard itself. */
  onAir: string | null;
  busy: boolean;
  /** A match is being played on air: bringing another one back asks first. */
  playing: boolean;
  onResume: (matchId: string) => void;
}) {
  const [asked, setAsked] = useState<string | null>(null);
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="played-matches" className="flex flex-col gap-3">
      <h2 id="played-matches" className="font-display text-sm font-semibold text-white">
        Terminados
      </h2>
      <ol className="flex flex-col gap-2">
        {items.map((match) => (
          <li
            key={match.id}
            className={`flex flex-col gap-2 rounded-2xl border px-3.5 py-3 ${
              match.id === onAir ? 'border-secondary-400/40 bg-secondary-500/10' : 'border-white/10'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-neutral-400">
                  {match.finished ? (
                    <span className="flex items-center gap-1 text-secondary-300">
                      <CircleCheck className="size-3" aria-hidden="true" />
                      {match.id === onAir ? 'Terminado · en el marcador' : 'Terminado'}
                    </span>
                  ) : (
                    <span className="font-semibold text-tertiary-300">Sin terminar</span>
                  )}
                  <span className="truncate">
                    {[match.competition, match.phase].filter(Boolean).join(' · ') ||
                      'Escrito a mano'}
                  </span>
                </p>
                {match.teams && (
                  <p className="mt-0.5 truncate text-xs text-neutral-300">
                    {match.teams[0]} vs {match.teams[1]}
                  </p>
                )}
                <p className="mt-0.5 truncate text-sm text-neutral-100">
                  <span className={match.winner === 0 ? 'font-semibold text-white' : ''}>
                    {sideName(match, 0)}
                  </span>{' '}
                  <span className="text-neutral-500">vs</span>{' '}
                  <span className={match.winner === 1 ? 'font-semibold text-white' : ''}>
                    {sideName(match, 1)}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-neutral-400 tabular-nums">{resultText(match)}</p>
              </div>
              {match.id !== onAir && (
                <Button
                  variant="outlined"
                  disabled={busy}
                  className="shrink-0 px-3"
                  aria-label={`${match.finished ? 'Editar marcador' : 'Retomar'}: ${sideName(match, 0)} vs ${sideName(match, 1)}`}
                  title={
                    match.finished
                      ? 'Vuelve al aire para corregir su marcador'
                      : 'Vuelve al aire para seguir el partido'
                  }
                  onClick={() => {
                    if (playing) setAsked(match.id);
                    else onResume(match.id);
                  }}
                >
                  {match.finished ? (
                    <PencilLine className="size-4" aria-hidden="true" />
                  ) : (
                    <Play className="size-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {match.finished ? 'Editar marcador' : 'Retomar'}
                  </span>
                </Button>
              )}
            </div>
            {asked === match.id && (
              <div className="flex animate-unfold flex-wrap items-center gap-2 border-t border-white/10 pt-2">
                <p className="flex-1 text-xs text-neutral-300">
                  El partido que está al aire pasa a Terminados, sin terminar. Puedes retomarlo
                  después.
                </p>
                <Button
                  variant="soft"
                  disabled={busy}
                  onClick={() => {
                    setAsked(null);
                    onResume(match.id);
                  }}
                >
                  Poner al aire
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setAsked(null);
                  }}
                >
                  Cancelar
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

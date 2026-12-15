import {
  CalendarDays,
  ChevronDown,
  Info,
  Lock,
  Maximize2,
  Minimize2,
  Network,
  Pencil,
  Printer,
  Shuffle,
  Trash2,
  TriangleAlert,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  directEntrants,
  isTeamCompetition,
  participantBib,
  participantDelegation,
  participantName,
  playersOf,
  playsGroupRounds,
  playsRoundRobin,
  type BracketSlot,
  type Participant,
} from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { toolButtonClass } from '../../components/ui/buttonStyles.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { PageToolbar, PlayedCounter } from '../../components/ui/PageToolbar.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import { roundName } from '../../features/groupStage/display.ts';
import { PlayerBib } from '../../features/groupStage/PlayerBadges.tsx';
import { BracketView, HalfArrow, type SlotInfo } from '../../features/knockout/BracketView.tsx';
import { ChampionShowcase } from '../../features/knockout/ChampionShowcase.tsx';
import {
  describeDirectSlot,
  directBracketSize,
  resolveDirectBib,
} from '../../features/knockout/directBracket.ts';
import {
  ManualBracketEditor,
  type BibResolution,
} from '../../features/knockout/ManualBracketEditor.tsx';
import { PrintMatchModal } from '../../features/print/PrintMatchModal.tsx';
import {
  knockoutPrintOptions,
  type KnockoutPrintStart,
} from '../../features/print/printOptions.ts';
import { SplitButton } from '../../components/ui/SplitButton.tsx';
import { printInPage, printUrl } from '../../features/print/printing.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';

const RULES = [
  'Los primeros de grupo son cabezas de serie: 1.º G1 arriba del todo, 1.º G2 abajo del todo, 1.º G3 y G4 al centro, y así sucesivamente.',
  'Los segundos se sortean en la mitad opuesta a su primero: si el 1.º del grupo va arriba, su 2.º va abajo. Solo pueden cruzarse en la final.',
  'Si los clasificados no llenan el cuadro, los mejores primeros pasan directo (bye).',
  'Los primeros de la misma delegación van lo más lejos posible: en mitades distintas y, si hay más, en cuartos distintos.',
  'En la primera ronda se evita que se crucen jugadores de la misma delegación (los independientes o sin delegación no cuentan).',
  'Se sortea cuando terminan todos los grupos: así se conocen los clasificados y sus delegaciones.',
];

/**
 * How the bracket of doubles is drawn (no groups: the pairs go straight into it); in Equipos,
 * the final of 1 or 2 teams.
 */
function directRules(seeded: boolean, teams: boolean): string[] {
  if (teams) {
    return [
      'Con 1 o 2 equipos no hay grupos: se juega la final directamente.',
      'Con un solo equipo, ese equipo es el campeón sin jugar.',
      'Si se inscribe un 3.er equipo antes de jugar la final, borra el sorteo de la llave y sortea los grupos.',
    ];
  }
  return [
    'En dobles y dobles mixtos no hay grupos: todas las parejas van directo a la llave.',
    seeded
      ? 'Las mejores parejas por ranking (la suma del de sus dos jugadores) son cabezas de serie: la 1 arriba del todo, la 2 abajo del todo, la 3 y la 4 al centro, y así sucesivamente.'
      : 'Sin cabezas de serie: las parejas se ubican al azar.',
    'Si las parejas no llenan el cuadro, los byes (pase directo) son para las mejores parejas.',
    'Las parejas de la misma delegación se ubican para cruzarse lo más tarde posible.',
    'Una pareja armada después del sorteo queda fuera de la llave: puede ocupar un bye (editando a mano) o se borra el sorteo y se vuelve a sortear.',
  ];
}

/** The pairs (teams) of a bracket without groups: seed, players, and where each one is. */
function PairList({
  title,
  pairs,
  seedIds,
  slots,
  size,
  withoutBracket,
}: {
  /** "Parejas" or "Equipos". */
  title: string;
  pairs: Participant[];
  seedIds: string[];
  /** The drawn bracket's positions; empty before the draw. */
  slots: BracketSlot[];
  size: number;
  /** Pairs (teams) added after the draw (not in the bracket). */
  withoutBracket: Participant[];
}) {
  const positionOf = (pair: Participant) => {
    const index = slots.findIndex((slot) => slot.kind === 'entry' && slot.id === pair.id);
    return index === -1 ? null : index + 1;
  };
  const drawn = slots.length > 0;
  return (
    <section className="overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/45">
      <h3 className="border-b border-white/10 px-5 py-4 title-card">
        {title} <span className="text-sm font-normal text-neutral-400">({pairs.length})</span>
      </h3>
      <ul className="divide-y divide-neutral-800/60">
        {pairs.map((pair) => {
          const seed = seedIds.indexOf(pair.id);
          const position = positionOf(pair);
          const outside = withoutBracket.some((candidate) => candidate.id === pair.id);
          const label = 'label' in pair ? pair.label : null;
          return (
            <li key={pair.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span
                title={seed === -1 ? undefined : `Cabeza de serie ${String(seed + 1)}`}
                className={`w-10 shrink-0 rounded px-1.5 py-0.5 text-center font-display text-[11px] font-bold ${
                  seed === -1
                    ? 'bg-neutral-800 text-neutral-500'
                    : 'bg-primary-500/20 text-primary-200'
                }`}
              >
                {seed === -1 ? '—' : `S${String(seed + 1)}`}
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <PlayerBib value={participantBib(pair)} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-neutral-100">{participantName(pair)}</span>
                  <span className="truncate text-xs text-neutral-500">
                    {participantDelegation(pair)}
                    {label && ` · ${label}`}
                  </span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-xs text-neutral-500 tabular-nums">
                {outside ? (
                  <span className="rounded bg-tertiary-500/15 px-1.5 py-0.5 font-medium text-tertiary-300">
                    Sin llave
                  </span>
                ) : position === null ? (
                  drawn ? (
                    '—'
                  ) : null
                ) : (
                  <>
                    <HalfArrow position={position} size={size} />
                    Pos. {position}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function QualifierList({
  title,
  place,
  qualifiers,
  positionOf,
  size,
}: {
  title: string;
  place: 1 | 2;
  /** Bracket size, to tell whether a position goes top or bottom. */
  size: number;
  /** Per group: 1st, 2nd… once decided (null while pending), as computed by the server. */
  qualifiers: (Participant | null)[][];
  positionOf: (place: 1 | 2, groupIndex: number) => number | null;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/45">
      <h3 className="border-b border-white/10 px-5 py-4 title-card">{title}</h3>
      <ul className="divide-y divide-neutral-800/60">
        {qualifiers.map((places, groupIndex) => {
          const player = places[place - 1] ?? null;
          const position = positionOf(place, groupIndex);
          return (
            <li key={groupIndex} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span
                className={`w-14 shrink-0 rounded px-1.5 py-0.5 text-center font-display text-[11px] font-bold ${
                  place === 1
                    ? 'bg-primary-500/20 text-primary-200'
                    : 'bg-neutral-700 text-neutral-200'
                }`}
              >
                {place}.º G{groupIndex + 1}
              </span>
              {player ? (
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <PlayerBib value={participantBib(player)} />
                  <span className="truncate text-neutral-100">{participantName(player)}</span>
                </span>
              ) : (
                <span className="flex-1 text-xs text-neutral-500 italic">Pendiente</span>
              )}
              <span className="flex shrink-0 items-center gap-1 text-xs text-neutral-500 tabular-nums">
                {position === null ? (
                  '—'
                ) : (
                  <>
                    <HalfArrow position={position} size={size} />
                    Pos. {position}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Who qualified from each group (1.º, and 2.º when two go through) and where they sit. */
function QualifierLists({
  qualifiers,
  positionOf,
  size,
  both,
}: {
  qualifiers: (Participant | null)[][];
  positionOf: (place: 1 | 2, groupIndex: number) => number | null;
  size: number;
  /** Two per group qualify: the 2nd places too. */
  both: boolean;
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <QualifierList
        title="Primeros de grupo"
        place={1}
        qualifiers={qualifiers}
        positionOf={positionOf}
        size={size}
      />
      {both && (
        <QualifierList
          title="Segundos de grupo"
          place={2}
          qualifiers={qualifiers}
          positionOf={positionOf}
          size={size}
        />
      )}
    </div>
  );
}

export function BracketsPage() {
  const { view, canEdit, drawKnockout, deleteKnockoutDraw, moveKnockoutSlot } =
    useOutletContext<Tournament>();
  const { players, knockout, settings } = view;
  const groups = view.groupStage?.groups;
  // Doubles and mixed doubles (and Equipos with 1 or 2 teams): no groups, the pairs (teams) go
  // straight into the bracket.
  const direct = view.direct;
  const teams = isTeamCompetition(view.competition);
  const entries = directEntrants(view);
  const noun = teams
    ? { one: 'equipo', many: 'equipos', title: 'Equipos', section: '../equipos' }
    : { one: 'pareja', many: 'parejas', title: 'Parejas', section: '../grupos' };
  const [editing, setEditing] = useState(false);
  // The scoresheets' print window, and what comes chosen in it (null: closed).
  const [printingMatch, setPrintingMatch] = useState<KnockoutPrintStart | null>(null);
  const [confirmingRedraw, setConfirmingRedraw] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { slug = '' } = useParams();
  // Minimized by hand: the whole section (qualifiers and bracket) or only the qualifiers.
  // Everything opens again after each draw.
  const [hidden, setHidden] = useState({ section: false, qualifiers: false });
  const toggle = (part: keyof typeof hidden) => {
    setHidden((current) => ({ ...current, [part]: !current[part] }));
  };
  const draw = () => {
    setHidden({ section: false, qualifiers: false });
    drawKnockout();
  };

  // Manual bracket: start from a seeded draw and adjust positions by hand.
  const buildManually = () => {
    if (!knockout) draw();
    setEditing(true);
  };

  // A lone pair (team) has nobody to play: it is the champion (the server decides it).
  if (direct && !knockout && view.champion) {
    return (
      <div className="page-stack">
        <SectionHeader title="Sortear llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Trophy}
          title={teams ? 'Un solo equipo: es el campeón' : 'Una sola pareja: es la campeona'}
          text={
            teams
              ? `${participantName(view.champion)} es el único equipo inscrito: gana sin jugar. Si se arma otro equipo en esta competencia, se juega la final.`
              : `${participantName(view.champion)} es la única pareja inscrita: gana sin jugar. Si se arma otra pareja en esta competencia, ya hay llave que sortear.`
          }
        >
          <ButtonLink to="../clasificacion" relative="path" variant="soft">
            Ver clasificación
          </ButtonLink>
          <ButtonLink to={noun.section} relative="path" variant="outlined">
            Ir a {noun.many}
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  if (direct && !knockout && entries.length === 0) {
    return (
      <div className="page-stack">
        <SectionHeader title="Sortear llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Network}
          title={`Aún no hay ${noun.many}`}
          text={
            teams
              ? 'Arma los equipos en Equipos, a mano o desde la columna TEAM de la lista. Con 1 o 2 equipos se juega la final directamente; con 3 o más, grupos y llaves.'
              : `En ${view.competition.modality.toLowerCase()} no hay grupos: las parejas van directo a la llave. Ármalas en Parejas, a mano o desde las etiquetas DB/DX de la lista.`
          }
        >
          <ButtonLink to={noun.section} relative="path" variant="soft">
            Ir a {noun.many}
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  // «Grupos sucesivos»: Individual has no bracket, rounds of groups lead to the final group.
  if (!direct && playsGroupRounds(settings.format, view.competition)) {
    return (
      <div className="page-stack">
        <SectionHeader title="Sortear llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Network}
          title="Grupos sucesivos: no hay llaves"
          text="En este formato el individual juega rondas de grupos: el 1.º y el 2.º de cada grupo pasan a la siguiente, hasta el grupo final, que define el podio."
        >
          <ButtonLink to="../grupos" relative="path" variant="soft">
            Ir a grupos
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  // «Todos contra todos»: Individual is one group with everyone, its table the final ranking.
  if (!direct && playsRoundRobin(settings.format, view.competition)) {
    return (
      <div className="page-stack">
        <SectionHeader title="Sortear llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Network}
          title="Todos contra todos: no hay llaves"
          text="En este formato el individual es un solo grupo donde todos juegan contra todos: su tabla da el puesto de cada jugador."
        >
          <ButtonLink to="../grupos" relative="path" variant="soft">
            Ir a grupos
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  if (!direct && !groups) {
    return (
      <div className="page-stack">
        <SectionHeader title="Sortear llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Network}
          title="Primero sortea los grupos"
          text={
            settings.qualifiersPerGroup === 1
              ? 'Las llaves se arman con el 1.º de cada grupo.'
              : 'Las llaves se arman con los 2 primeros de cada grupo.'
          }
        >
          <ButtonLink to="../grupos" relative="path" variant="soft">
            Ir a grupos
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  // A single group has no knockout: its table is the final result.
  if (!direct && view.singleGroup) {
    return (
      <div className="page-stack">
        <SectionHeader title="Sortear llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Network}
          title="Grupo único: no hay llaves"
          text="Con un solo grupo, la tabla del grupo es el resultado final de esta competencia. Al jugar todos sus partidos queda la clasificación."
        >
          <ButtonLink to="../clasificacion" relative="path" variant="soft">
            Ver clasificación
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  const groupList = groups ?? [];
  const qualifiers = groupList.map((group) => group.qualifiers);
  const size =
    knockout?.size ??
    (direct ? directBracketSize(entries.length) : (view.groupStage?.knockoutSize ?? 2));
  const describeEntry = describeDirectSlot(entries, view.seedIds);

  const describe = (slot: BracketSlot): SlotInfo => {
    if (slot.kind !== 'qualifier') return describeEntry(slot);
    const player = qualifiers[slot.groupIndex]?.[slot.place - 1] ?? null;
    return {
      label: `${String(slot.place)}.º G${String(slot.groupIndex + 1)}`,
      place: slot.place,
      // A team shows its name; its first player's Nr. finds it in the manual editor.
      player: player
        ? {
            name: participantName(player),
            delegation: participantDelegation(player),
            bib: playersOf(player)[0]?.bib ?? 0,
          }
        : null,
    };
  };

  // Manual bracket by Nr.: find which qualifier slot (1.º/2.º of a group) the player holds (in
  // Equipos, the team of the player with that Nr.).
  const resolveQualifierBib = (bib: number): BibResolution => {
    const hasBib = (candidate: Participant) =>
      playersOf(candidate).some((member) => member.bib === bib);
    const groupIndex = groupList.findIndex((group) => group.players.some(hasBib));
    const group = groupList.at(groupIndex);
    const player = group?.players.find(hasBib);
    if (groupIndex === -1 || !group || !player) {
      const registered = players.find((candidate) => candidate.bib === bib);
      return {
        error: registered
          ? `${registered.name} no está en ningún grupo.`
          : `No hay ningún ${teams ? 'equipo con un jugador' : 'jugador'} con el Nr. ${String(bib)} en los grupos.`,
      };
    }
    const groupName = `Grupo ${group.name}`;
    const place = group.qualifiers.findIndex((qualifier) => qualifier?.id === player.id);
    if (place === 0 || place === 1) {
      return { slot: { kind: 'qualifier', place: place === 0 ? 1 : 2, groupIndex } };
    }
    if (!group.complete) {
      return {
        error: `El ${groupName} aún no termina: elige el puesto de ${participantName(player)} en la lista.`,
      };
    }
    if (group.qualificationPending) {
      return {
        error: `El ${groupName} tiene un empate sin resolver: elige el puesto en la lista.`,
      };
    }
    return { error: `${participantName(player)} no clasificó (${groupName}).` };
  };
  // In doubles, either player's Nr. finds the pair.
  const resolveBib = direct
    ? resolveDirectBib(entries, view.competition.modality)
    : resolveQualifierBib;

  const positionOf = (place: 1 | 2, groupIndex: number): number | null => {
    if (!knockout) return null;
    const index = knockout.slots.findIndex(
      (slot) => slot.kind === 'qualifier' && slot.place === place && slot.groupIndex === groupIndex,
    );
    return index === -1 ? null : index + 1;
  };

  const decided = qualifiers.flat().filter((player) => player !== null).length;
  const total = groupList.length * settings.qualifiersPerGroup;
  // The bracket is drawn once every group is over and its qualifiers are decided: only then
  // is it known who is 1.º and 2.º, and of which delegation (the server checks it too).
  // Doubles only need two pairs.
  const pending = groupList.find((group) => !group.complete || group.qualificationPending);
  const notReady = direct
    ? entries.length < 2
      ? `Se necesitan al menos 2 ${noun.many} para sortear la llave.`
      : teams && entries.length > 2
        ? `Ya hay ${String(entries.length)} equipos: borra el sorteo de la llave y sortea los grupos.`
        : null
    : pending
      ? pending.complete
        ? `El Grupo ${pending.name} tiene un empate sin resolver en los clasificados.`
        : `Faltan partidos de grupo (Grupo ${pending.name}: ${String(pending.finished)} de ${String(pending.total)}).`
      : null;
  const entrantsText = direct
    ? `${String(entries.length)} ${entries.length === 1 ? noun.one : noun.many}`
    : `${String(decided)} de ${String(total)} clasificados definidos`;
  const entrants = direct ? (
    <PairList
      title={noun.title}
      pairs={entries}
      seedIds={view.seedIds}
      slots={knockout?.slots ?? []}
      size={size}
      withoutBracket={view.withoutBracket}
    />
  ) : (
    <QualifierLists
      qualifiers={qualifiers}
      positionOf={positionOf}
      size={size}
      both={settings.qualifiersPerGroup === 2}
    />
  );
  const rules = direct
    ? directRules(settings.seeded, teams)
    : RULES.filter(
        // Only winners qualify: there are no runners-up to place.
        (rule) => settings.qualifiersPerGroup === 2 || !rule.startsWith('Los segundos'),
      );

  return (
    <div className="page-stack">
      <SectionHeader
        title="Sortear llaves"
        text={`Cuadro de ${String(size)} · ${roundName(size).toLowerCase()} · ${entrantsText}.`}
      >
        {/* Once drawn, how many of its matches are played (as in Grupos and Partidos). */}
        {knockout && <PlayedCounter played={knockout.played} total={knockout.playable} />}
        {/* Drawing the bracket: only its organizer. */}
        {canEdit && !knockout && (
          <>
            <Button
              variant="outlined"
              onClick={buildManually}
              disabled={notReady !== null}
              title={notReady ?? undefined}
            >
              <Pencil className="size-4" aria-hidden="true" />
              Armar manualmente
            </Button>
            <Button onClick={draw} disabled={notReady !== null} title={notReady ?? undefined}>
              <Shuffle className="size-4" aria-hidden="true" />
              Sortear llaves
            </Button>
          </>
        )}
      </SectionHeader>

      {/* As in Grupos and Partidos: a note on the left; the actions on the right (icon and
          label). The matches are in Partidos › Llaves. */}
      {knockout && (
        <PageToolbar
          start={
            canEdit &&
            knockout.hasResults && (
              // A pill like the buttons: the bar stays over the page when scrolling, and bare
              // text would mix with what passes under it.
              <span className="flex h-10 items-center gap-1.5 rounded-full border border-white/10 bg-neutral-900/80 px-4 text-sm text-neutral-400 shadow-lg shadow-black/40 backdrop-blur-md">
                <Lock className="size-4" aria-hidden="true" />
                Cuadro cerrado: ya hay resultados
              </span>
            )
          }
          actions={
            <>
              <Link
                to="../partidos/llaves"
                relative="path"
                title="Cargar resultados en Partidos › Llaves"
                className={toolButtonClass}
              >
                <CalendarDays className="size-4" aria-hidden="true" />
                Cargar resultados
              </Link>
              {/* One print button: the whole bracket; its menu, the scoresheets. */}
              <SplitButton
                icon={Printer}
                label="Imprimir llaves"
                menuLabel="Más opciones de impresión"
                onClick={() => {
                  printInPage(printUrl(slug, view.category, 'llaves/completa'));
                }}
                options={knockoutPrintOptions({ teams, open: setPrintingMatch })}
              />
              {/* Editing and redrawing the bracket: only its organizer, before any result. */}
              {canEdit && !knockout.hasResults && !editing && (
                <>
                  <button
                    type="button"
                    onClick={buildManually}
                    title="Editar manualmente"
                    className={toolButtonClass}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                    Editar manualmente
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingRedraw(true);
                    }}
                    disabled={notReady !== null}
                    title={notReady ?? 'Volver a sortear llaves'}
                    className={toolButtonClass}
                  >
                    <Shuffle className="size-4" aria-hidden="true" />
                    Volver a sortear llaves
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingDelete(true);
                    }}
                    title="Borrar sorteo de llaves"
                    className={toolButtonClass}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Borrar sorteo de llaves
                  </button>
                </>
              )}
            </>
          }
        />
      )}

      {knockout?.champion && (
        <ChampionShowcase
          champion={knockout.champion}
          ranking={view.ranking}
          compact
          note={
            knockout.finished
              ? undefined
              : 'Falta el partido por el 3.er puesto para cerrar la clasificación.'
          }
        >
          {knockout.finished && (
            <ButtonLink
              to="../clasificacion"
              relative="path"
              variant="soft"
              className="h-8 px-3 text-xs"
            >
              Ver clasificación final
            </ButtonLink>
          )}
        </ChampionShowcase>
      )}

      {/* Once drawn: one section with the qualifiers (a subsection that minimizes on its own)
          and the bracket; minimizing the whole section puts the matches first. Before the draw
          (or while editing it by hand), only the qualifiers. */}
      {knockout && !editing ? (
        <section
          aria-labelledby="bracket-section"
          className="flex flex-col gap-5 rounded-3xl border border-white/10 bg-neutral-900/45 p-5 backdrop-blur-sm sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="bracket-section" className="title-card">
                Cuadro de {knockout.size}
              </h3>
              <p className="text-sm text-neutral-400">
                {hidden.section
                  ? 'Oculto.'
                  : direct
                    ? `Los ${noun.many} y el cuadro.`
                    : 'Clasificados de cada grupo y el cuadro.'}
              </p>
            </div>
            <Button
              variant="ghost"
              className="h-8 px-3 text-xs"
              aria-expanded={!hidden.section}
              onClick={() => {
                toggle('section');
              }}
            >
              {hidden.section ? (
                <Maximize2 className="size-3.5" aria-hidden="true" />
              ) : (
                <Minimize2 className="size-3.5" aria-hidden="true" />
              )}
              {hidden.section ? 'Mostrar' : 'Ocultar'}
            </Button>
          </div>

          {!hidden.section && (
            <>
              <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-950/30 p-4">
                <div className="flex items-center justify-between gap-3 px-1">
                  <h4 className="font-display text-sm font-semibold text-neutral-200">
                    {direct ? noun.title : 'Clasificados'}
                  </h4>
                  <button
                    type="button"
                    aria-expanded={!hidden.qualifiers}
                    onClick={() => {
                      toggle('qualifiers');
                    }}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
                  >
                    <ChevronDown
                      className={`size-3.5 transition-transform ${hidden.qualifiers ? '' : 'rotate-180'}`}
                      aria-hidden="true"
                    />
                    {hidden.qualifiers
                      ? direct
                        ? `Ver ${noun.many}`
                        : 'Ver clasificados'
                      : 'Ocultar'}
                  </button>
                </div>
                {!hidden.qualifiers && <div className="animate-unfold">{entrants}</div>}
              </div>
              <Card className="animate-unfold p-5">
                <BracketView
                  draw={knockout}
                  describe={describe}
                  seenKey={`${view.id}|${view.category}|llaves`}
                />
              </Card>
            </>
          )}
        </section>
      ) : (
        entrants
      )}

      {/* Pairs formed after the draw: not in the bracket until they take a bye or it's redrawn. */}
      {knockout && view.withoutBracket.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {teams
              ? `${view.withoutBracket.length === 1 ? `El equipo ${participantName(view.withoutBracket[0])} se armó` : `${String(view.withoutBracket.length)} equipos se armaron`} después de sortear la final y no ${view.withoutBracket.length === 1 ? 'está' : 'están'} en la llave.`
              : view.withoutBracket.length === 1
                ? `La pareja ${participantName(view.withoutBracket[0])} se armó después del sorteo y no está en la llave.`
                : `${String(view.withoutBracket.length)} parejas se armaron después del sorteo y no están en la llave.`}{' '}
            {knockout.hasResults
              ? 'La llave ya tiene resultados, así que ya no puede entrar.'
              : teams
                ? 'Con 3 equipos o más se juegan grupos: borra el sorteo de la llave y sortea los grupos.'
                : 'Ubícala en un bye (editar manualmente) o borra el sorteo y vuelve a sortear.'}
          </span>
        </p>
      )}

      {knockout && editing && canEdit ? (
        <Card className="p-5">
          <ManualBracketEditor
            draw={knockout}
            describe={describe}
            resolveBib={resolveBib}
            onMove={moveKnockoutSlot}
            onDone={() => {
              setEditing(false);
            }}
            direct={direct}
            seeded={settings.seeded}
            teams={teams}
          />
        </Card>
      ) : knockout ? (
        <>
          {knockout.warnings.length > 0 && (
            <ul className="flex flex-col gap-1 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
              {knockout.warnings.map((warning) => (
                <li key={warning} className="flex items-start gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {warning}
                </li>
              ))}
            </ul>
          )}
          <p className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-dashed border-white/15 px-5 py-4 text-sm text-neutral-300">
            Los partidos de la llave (resultados, horario y planillas) se cargan en Partidos ›
            Llaves.
            <ButtonLink to="../partidos/llaves" relative="path" variant="soft">
              Ir a los partidos
            </ButtonLink>
          </p>
          {printingMatch && (
            <PrintMatchModal
              start={printingMatch}
              competition={view.category}
              knockout={knockout}
              teams={teams}
              onClose={() => {
                setPrintingMatch(null);
              }}
            />
          )}
          {/* A redraw replaces the whole bracket: asked first. */}
          <Modal
            open={confirmingRedraw}
            onClose={() => {
              setConfirmingRedraw(false);
            }}
            title="¿Volver a sortear las llaves?"
            description="Se arma un cuadro nuevo y se pierden las posiciones actuales, incluidos los cambios hechos a mano."
          >
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outlined"
                onClick={() => {
                  setConfirmingRedraw(false);
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  setConfirmingRedraw(false);
                  draw();
                }}
              >
                <Shuffle className="size-4" aria-hidden="true" />
                Volver a sortear
              </Button>
            </div>
          </Modal>
          {/* Deleting the draw leaves the competition as before it (the groups stay). */}
          <Modal
            open={confirmingDelete}
            onClose={() => {
              setConfirmingDelete(false);
            }}
            title="¿Borrar el sorteo de las llaves?"
            description={
              direct
                ? 'La llave queda sin sortear y se pierden sus posiciones, horarios y tarjetas. Así se puede separar o rearmar una pareja y sortear de nuevo.'
                : 'Las llaves quedan sin sortear y se pierden sus posiciones, horarios y tarjetas. Los grupos no cambian.'
            }
          >
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outlined"
                onClick={() => {
                  setConfirmingDelete(false);
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  setConfirmingDelete(false);
                  setEditing(false);
                  deleteKnockoutDraw();
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Borrar sorteo
              </Button>
            </div>
          </Modal>
        </>
      ) : (
        <Card className="flex flex-col gap-4">
          <h3 className="title-card">Cómo se sortean las llaves</h3>
          <ul className="flex flex-col gap-2 text-sm text-neutral-300">
            {rules.map((rule) => (
              <li key={rule} className="flex items-start gap-2">
                <Info className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
                {rule}
              </li>
            ))}
          </ul>
          {!canEdit ? (
            <p className="text-sm text-neutral-400">Las llaves todavía no se han sorteado.</p>
          ) : notReady ? (
            <p className="flex items-start gap-2 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                {direct
                  ? notReady
                  : `Las llaves se sortean cuando terminan todos los grupos: así se sabe quién es 1.º y 2.º de cada uno y se separan los de la misma delegación. ${notReady}`}
              </span>
            </p>
          ) : (
            <p className="text-sm text-neutral-400">
              {direct
                ? 'Ya puedes sortear la llave. Si prefieres decidir tú cada posición, ármala manualmente.'
                : 'Los grupos terminaron: ya puedes sortear las llaves. Si prefieres decidir tú cada posición, ármalo manualmente.'}
            </p>
          )}
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={draw} disabled={notReady !== null}>
                <Shuffle className="size-4" aria-hidden="true" />
                Sortear llaves
              </Button>
              <Button variant="outlined" onClick={buildManually} disabled={notReady !== null}>
                <Pencil className="size-4" aria-hidden="true" />
                Armar manualmente
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

// The menus of the «Imprimir» split buttons: shortcuts that open the print window with a
// choice already made (or print right away when there's nothing to choose).

import type { SplitOption } from '../../components/ui/SplitButton.tsx';

/** The group's sheet, scoresheets by Match ID, or (Equipos) the lineup sheets by Match ID. */
export type GroupPrintKind = 'group' | 'ids' | 'lineups';

/** How PrintGroupsModal opens: what to print, and every group or match already ticked. */
export interface GroupPrintStart {
  kind?: GroupPrintKind;
  all?: boolean;
}

/** How PrintMatchModal opens: Equipos' lineup sheets, and a whole round already ticked. */
export interface KnockoutPrintStart {
  lineups?: boolean;
  all?: boolean;
}

/**
 * Grupos and Partidos › Grupos: one group, every group (printed right away) and, with
 * `matches`, the scoresheets; Equipos: its lineup and encounter sheets, by Match ID or all.
 * With `printEveryCompetition` (Grupos), the groups of every category, to share.
 */
export function groupPrintOptions({
  teams,
  matches,
  open,
  printAllGroups,
  printEveryCompetition,
}: {
  teams: boolean;
  /** Offer the matches' scoresheets too (Partidos), not only the group sheets (Grupos). */
  matches: boolean;
  open: (start: GroupPrintStart) => void;
  printAllGroups: () => void;
  printEveryCompetition?: () => void;
}): SplitOption[] {
  const everyCompetition: SplitOption[] = printEveryCompetition
    ? [
        {
          label: 'Grupos de todas las categorías',
          description: 'Para compartir: todos los grupos sorteados, en hojas horizontales',
          onSelect: printEveryCompetition,
        },
      ]
    : [];
  if (teams) {
    return [
      ...everyCompetition,
      {
        label: 'Planillas de inscripción',
        description: 'Las alineaciones, por Match ID',
        onSelect: () => {
          open({ kind: 'lineups' });
        },
      },
      {
        label: 'Inscripción de todos los encuentros',
        description: 'Un encuentro por hoja',
        onSelect: () => {
          open({ kind: 'lineups', all: true });
        },
      },
      {
        label: 'Planillas de encuentro',
        description: 'Sus 5 partidos, por Match ID (con el sorteo hecho)',
        onSelect: () => {
          open({ kind: 'ids' });
        },
      },
      {
        label: 'Encuentro de todos los encuentros',
        description: 'Un encuentro por hoja (con el sorteo hecho)',
        onSelect: () => {
          open({ kind: 'ids', all: true });
        },
      },
    ];
  }
  return [
    {
      label: 'Planilla de un grupo',
      description: 'La tabla y todos sus partidos',
      onSelect: () => {
        open({ kind: 'group' });
      },
    },
    {
      label: 'Todos los grupos',
      description: 'Se imprimen ya, una hoja por grupo',
      onSelect: printAllGroups,
    },
    ...everyCompetition,
    ...(matches
      ? [
          {
            label: 'Planillas por Match ID',
            description: 'Una por partido, 2 por hoja',
            onSelect: () => {
              open({ kind: 'ids' });
            },
          },
          {
            label: 'Todas las planillas de partidos',
            description: 'Los partidos de grupo, 2 por hoja',
            onSelect: () => {
              open({ kind: 'ids', all: true });
            },
          },
        ]
      : []),
  ];
}

/**
 * Llaves and Partidos › Llaves: the scoresheets by ID or of a whole round (Equipos: of the
 * lineups or of the encounter) and, with `printBracket`, the whole bracket.
 */
export function knockoutPrintOptions({
  teams,
  open,
  printBracket,
}: {
  teams: boolean;
  open: (start: KnockoutPrintStart) => void;
  /** Llaves: the whole bracket, printed right away. */
  printBracket?: () => void;
}): SplitOption[] {
  const bracket: SplitOption[] = printBracket
    ? [{ label: 'Llaves completas', description: 'El cuadro completo', onSelect: printBracket }]
    : [];
  if (teams) {
    return [
      ...bracket,
      {
        label: 'Planillas de inscripción',
        description: 'Las alineaciones, por ID del encuentro',
        onSelect: () => {
          open({ lineups: true });
        },
      },
      {
        label: 'Inscripción de una ronda',
        description: 'Todos sus encuentros, uno por hoja',
        onSelect: () => {
          open({ lineups: true, all: true });
        },
      },
      {
        label: 'Planillas de encuentro',
        description: 'Sus 5 partidos, por ID (con el sorteo hecho)',
        onSelect: () => {
          open({ lineups: false });
        },
      },
      {
        label: 'Encuentro de una ronda',
        description: 'Todos sus encuentros (con el sorteo hecho)',
        onSelect: () => {
          open({ lineups: false, all: true });
        },
      },
    ];
  }
  return [
    ...bracket,
    {
      label: 'Planillas por ID',
      description: 'Uno o varios partidos, 2 por hoja',
      onSelect: () => {
        open({});
      },
    },
    {
      label: 'Toda una ronda',
      description: 'Las planillas de sus partidos, 2 por hoja',
      onSelect: () => {
        open({ all: true });
      },
    },
  ];
}

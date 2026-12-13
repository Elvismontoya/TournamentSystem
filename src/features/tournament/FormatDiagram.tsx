// Small drawings of each tournament format, for the format cards (creation and Configuración):
// groups into a bracket, groups shrinking round by round to a final group, a bracket from the
// first match, and a league where everyone meets everyone. Lines take the text colour; the
// end of each format (the champion, the final group) is green.

import type { ComponentType } from 'react';

/** Lines of a bracket from `ys` (one per entry) starting at `x`, one round every `step`. */
function bracket(ys: number[], x: number, step: number) {
  let level = ys;
  let at = x;
  let d = '';
  while (level.length > 1) {
    const next: number[] = [];
    for (let index = 0; index < level.length; index += 2) {
      const a = level[index] ?? 0;
      const b = level[index + 1] ?? a;
      d += `M${String(at)} ${String(a)}H${String(at + step)}M${String(at)} ${String(b)}H${String(at + step)}M${String(at + step)} ${String(a)}V${String(b)}`;
      next.push((a + b) / 2);
    }
    level = next;
    at += step;
  }
  const end = level[0] ?? 0;
  d += `M${String(at)} ${String(end)}H${String(at + step)}`;
  return { d, x: at + step, y: end };
}

/** A group: a box with its players as dots. */
function Group({ x, y, width = 22 }: { x: number; y: number; width?: number }) {
  return (
    <g>
      <rect x={x} y={y - 4} width={width} height={8} rx={2.5} />
      {[0, 1, 2].map((index) => (
        <circle
          key={index}
          cx={x + 5 + index * ((width - 10) / 2)}
          cy={y}
          r={1}
          className="fill-current stroke-none"
        />
      ))}
    </g>
  );
}

const GROUP_ROWS = [9, 22, 35, 48];

function GroupsAndBracket() {
  const lines = bracket(GROUP_ROWS, 28, 16);
  return (
    <>
      {GROUP_ROWS.map((y) => (
        <Group key={y} x={6} y={y} />
      ))}
      <path d={lines.d} />
      <circle cx={lines.x + 6} cy={lines.y} r={5} className="fill-secondary-400 stroke-none" />
    </>
  );
}

function SuccessiveGroups() {
  return (
    <>
      {GROUP_ROWS.map((y) => (
        <Group key={y} x={4} y={y} width={20} />
      ))}
      <path d="M24 9L38 15.5M24 22L38 15.5M24 35L38 41.5M24 48L38 41.5M58 15.5L72 28.5M58 41.5L72 28.5" />
      <Group x={38} y={15.5} width={20} />
      <Group x={38} y={41.5} width={20} />
      <rect
        x={72}
        y={21.5}
        width={24}
        height={14}
        rx={3.5}
        className="fill-secondary-400/25 stroke-secondary-400"
      />
    </>
  );
}

function DirectBracket() {
  const lines = bracket([4, 11, 18, 25, 31, 38, 45, 52], 8, 18);
  return (
    <>
      <path d={lines.d} />
      <circle cx={lines.x + 6} cy={lines.y} r={5} className="fill-secondary-400 stroke-none" />
    </>
  );
}

function RoundRobin() {
  const points = Array.from({ length: 5 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    return { x: 50 + 22 * Math.cos(angle), y: 29 + 22 * Math.sin(angle) };
  });
  return (
    <>
      {points.flatMap((a, i) =>
        points
          .slice(i + 1)
          .map((b, j) => (
            <line key={`${String(i)}-${String(j)}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
          )),
      )}
      {points.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={3.5}
          className="fill-neutral-900 stroke-current"
        />
      ))}
    </>
  );
}

const DRAWINGS: Partial<Record<string, ComponentType>> = {
  'Grupos + eliminación': GroupsAndBracket,
  'Grupos sucesivos': SuccessiveGroups,
  'Eliminación directa': DirectBracket,
  'Todos contra todos': RoundRobin,
};

/** The drawing of a format (by its catalog name); nothing for one without a drawing. */
export function FormatDiagram({ format, className = '' }: { format: string; className?: string }) {
  const Drawing = DRAWINGS[format];
  if (!Drawing) return null;
  return (
    <svg
      viewBox="0 0 100 56"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <Drawing />
    </svg>
  );
}

import { Mars, Venus, VenusAndMars, type LucideIcon } from 'lucide-react';
import type { Division } from '../../api/types.ts';
import { DIVISION_TONE } from '../../constants/colors.ts';

const ICONS: Record<Division, LucideIcon> = {
  Masculino: Mars,
  Femenino: Venus,
  Mixto: VenusAndMars,
};

/**
 * A branch's mark: ♂ light blue, ♀ pink, ⚥ amber (constants/colors.ts). Decorative: the
 * branch's name goes beside it.
 */
export function DivisionMark({
  division,
  className = 'size-3.5',
}: {
  division: Division;
  /** Its size, e.g. "size-3". */
  className?: string;
}) {
  const Icon = ICONS[division];
  return (
    <Icon className={`shrink-0 ${DIVISION_TONE[division].text} ${className}`} aria-hidden="true" />
  );
}

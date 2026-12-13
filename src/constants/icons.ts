// Icons of the modalities and branches, in one place: the form's pills, the branch mark of
// the whole app and the tournament cards use the same ones. Their colours are in colors.ts.

import { Mars, Shield, User, Users, Venus, VenusAndMars, type LucideIcon } from 'lucide-react';
import type { Division } from '../api/types.ts';

export const DIVISION_ICONS: Record<Division, LucideIcon> = {
  Masculino: Mars,
  Femenino: Venus,
  Mixto: VenusAndMars,
};

export const MODALITY_ICONS: Partial<Record<string, LucideIcon>> = {
  Individual: User,
  Dobles: Users,
  'Dobles mixtos': VenusAndMars,
  Equipos: Shield,
};

/** A modality's or branch's icon, by its name. */
export const PILL_ICONS: Partial<Record<string, LucideIcon>> = {
  ...MODALITY_ICONS,
  ...DIVISION_ICONS,
};

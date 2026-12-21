import { CalendarDays, Eye, MapPin, Table2 } from 'lucide-react';
import { sportPhoto } from '../../components/ui/photos.ts';
import { DIVISION_BADGE } from '../../constants/colors.ts';
import type { SettingsFormValues } from './settingsFormValues.ts';
import { dateRangeText } from './settingsText.ts';

// The creation wizard's live preview: the new tournament's card as «Mis torneos» will show it
// (the sport's photo, the name, modalities and format, categories), plus its branches, dates,
// place and tables, changing as the form is filled.

export function TournamentPreview({ values }: { values: SettingsFormValues }) {
  const name = values.name.trim();
  const dates = dateRangeText(values);
  const tables = Number(values.tables);
  const photo = sportPhoto(values.sport);

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 font-display text-xs font-semibold tracking-wider text-neutral-400 uppercase">
        <Eye className="size-3.5" aria-hidden="true" />
        Así se verá tu torneo
      </p>
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-neutral-950/40">
        <div className="grain relative isolate h-28 overflow-hidden">
          <img
            key={photo}
            src={photo}
            alt=""
            className="absolute inset-0 -z-20 size-full animate-[fade-in_500ms_ease-out] object-cover motion-reduce:animate-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-linear-to-t from-neutral-900 via-neutral-900/40 to-transparent"
          />
          {values.sport && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-secondary-500 px-2.5 py-1 font-display text-[10px] font-semibold tracking-wider text-neutral-950 uppercase shadow-md shadow-secondary-500/30">
              <Table2 className="size-3" aria-hidden="true" />
              {values.sport}
            </span>
          )}
        </div>
        <div className="px-4 pt-3 pb-4">
          <p
            className={`font-poster text-2xl leading-none tracking-normal break-words uppercase ${
              name ? 'text-white' : 'text-neutral-500'
            }`}
          >
            {name || 'Nombre del torneo'}
          </p>
          <p className="mt-2 text-sm text-neutral-400">
            {[values.modalities.join(', '), values.format].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {values.categories.length > 0 ? values.categories.join(' · ') : 'Elige las categorías'}
          </p>
          {values.divisions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {values.divisions.map((division) => (
                <span
                  key={division}
                  className={`rounded-full border px-2 py-0.5 text-[11px] ${
                    DIVISION_BADGE[division] ?? 'border-white/10 text-neutral-300'
                  }`}
                >
                  {division}
                </span>
              ))}
            </div>
          )}
          <ul className="mt-4 flex flex-col gap-1.5 border-t border-white/10 pt-3 text-xs text-neutral-400">
            <li className="flex items-center gap-2">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
              {dates ?? 'Sin fecha'}
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{values.location.trim() || 'Sin lugar'}</span>
            </li>
            <li className="flex items-center gap-2">
              <Table2 className="size-3.5 shrink-0" aria-hidden="true" />
              {tables > 0 ? `${String(tables)} ${tables === 1 ? 'mesa' : 'mesas'}` : 'Sin mesas'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

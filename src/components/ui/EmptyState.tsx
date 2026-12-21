import type { LucideIcon } from 'lucide-react';
import { use, type ReactNode } from 'react';
import { EmptyStatePhotoContext } from './emptyStatePhoto.ts';
import { photo as photoFile } from './photos.ts';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  text: string;
  /**
   * The photo on top: by default the one of the page (EmptyStatePhotoContext: a tournament's
   * sport) or a general one; false for none (an error: no picture to dress it up).
   */
  photo?: string | false;
  children?: ReactNode;
}

/**
 * Nothing here yet, and what to do about it: a card with a photo on top (framed inside it, in
 * the brand's tone, fading into the card), the icon on its lower edge, then the title, the text
 * and the actions. Its title is a step below the section's (title-sub), so the section's header
 * above it still leads.
 */
export function EmptyState({
  icon: Icon,
  title,
  text,
  photo,
  children,
}: Readonly<EmptyStateProps>) {
  const pagePhoto = use(EmptyStatePhotoContext);
  const src = photo === false ? null : (photo ?? pagePhoto ?? photoFile('reflectores.jpg'));
  return (
    <div className="surface relative isolate overflow-hidden rounded-3xl border text-center">
      {src && (
        <div aria-hidden="true" className="relative m-1.5 h-36 overflow-hidden rounded-2xl sm:h-44">
          <img
            src={src}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgb(31_45_230/0.35),transparent_65%)]" />
          <div className="absolute inset-0 bg-linear-to-t from-neutral-900 via-neutral-900/45 to-neutral-950/10" />
        </div>
      )}
      <div
        className={`relative grid place-items-center gap-2 px-6 ${
          src ? '-mt-12 pb-12 sm:pb-14' : 'py-14 sm:py-20'
        }`}
      >
        <span className="mb-2 grid size-12 place-items-center rounded-2xl bg-neutral-900 bg-linear-to-b from-primary-500/25 to-primary-500/[0.08] text-primary-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_8px_20px_-8px_rgb(0_0_0/0.7)] ring-1 ring-primary-400/30">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <p className="title-sub">{title}</p>
        <p className="max-w-md text-sm leading-relaxed text-neutral-400">{text}</p>
        {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
      </div>
    </div>
  );
}

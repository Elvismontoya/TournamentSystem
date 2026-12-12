// From Uiverse.io by xXJollyHAKERXx - https://uiverse.io/xXJollyHAKERXx/lucky-falcon-75
// MIT License, Copyright (c) xXJollyHAKERXx

/** Its diameter: `lg` the original's 100px (a whole screen loading), `md` inside a page. */
const SIZES = { lg: 'size-[100px]', md: 'size-16' } as const;

/**
 * A page loading: a blurred purple-to-cyan ring spinning, with what is loading under it. The
 * centre takes the page's colour (canvas), so only the glowing ring shows on the navy
 * background.
 */
export function Loader({
  label,
  size = 'md',
  className = '',
}: {
  /** What is loading, e.g. «Cargando torneos…». */
  label: string;
  size?: keyof typeof SIZES;
  /** Its place, e.g. "py-10". */
  className?: string;
}) {
  return (
    <div role="status" className={`flex flex-col items-center gap-6 ${className}`}>
      <div
        aria-hidden="true"
        className={`${SIZES[size]} animate-[spin_1.7s_linear_infinite] rounded-full bg-[linear-gradient(rgb(186_66_255)_35%,rgb(0_225_255))] shadow-[0_-5px_20px_0_rgb(186_66_255),0_5px_20px_0_rgb(0_225_255)] blur-[1px]`}
      >
        <div className="size-full rounded-full bg-canvas blur-[10px]" />
      </div>
      <p className="text-sm text-neutral-400">{label}</p>
    </div>
  );
}

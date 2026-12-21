import type { HTMLAttributes } from 'react';
import { surfacePadding } from './cardStyles.ts';
import { withDefaults } from './classes.ts';

/**
 * A surface (cardStyles.ts), with room inside unless it is given its own padding. Given its own
 * background (or border colour), it drops the `surface` material for a plain hairline card in
 * that colour; its corners and shadow give way to the ones it is given too.
 */
export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  const own = /(^|\s)(bg|border)-(?!0\b|[0-9]\b|x\b|y\b|t\b|b\b|l\b|r\b)/.test(className);
  return (
    <div
      className={`border ${withDefaults(className, [
        [/^rounded(-|$)/, 'rounded-3xl'],
        [/^p[xytrbl]?-/, surfacePadding],
        ...(own
          ? ([
              [/^border-/, 'border-white/[0.07]'],
              [/^bg-/, 'bg-neutral-900'],
            ] as [RegExp, string][])
          : ([[/^surface$/, 'surface']] as [RegExp, string][])),
      ])}`}
      {...props}
    />
  );
}

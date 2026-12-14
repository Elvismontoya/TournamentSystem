import type { HTMLAttributes } from 'react';
import { surfacePadding, surfaceClass } from './cardStyles.ts';
import { withDefaults } from './classes.ts';

/** A surface (cardStyles.ts), with room inside unless it is given its own padding. */
export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`${surfaceClass} ${withDefaults(className, [[/^p[xytrbl]?-/, surfacePadding]])}`}
      {...props}
    />
  );
}

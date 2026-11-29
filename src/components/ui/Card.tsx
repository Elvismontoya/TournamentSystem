import type { HTMLAttributes } from 'react';

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-3xl border border-white/10 bg-neutral-900/70 p-5 backdrop-blur-sm ${className}`}
      {...props}
    />
  );
}

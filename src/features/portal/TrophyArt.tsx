/**
 * The champion's trophy drawn flat: the cup and its handles in gold on a light plinth. It stands
 * in for the 3D trophy while three.js loads, or when the device can't draw it.
 */
export function TrophyArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <g className="fill-none stroke-court-gold" strokeWidth="3" strokeLinecap="round">
        <path d="M18 14h-6v3c0 6 4 10 9 11" />
        <path d="M46 14h6v3c0 6-4 10-9 11" />
      </g>
      <path className="fill-court-gold" d="M18 8h28v14c0 9-6 16-14 16s-14-7-14-16z" />
      <path
        className="fill-none stroke-court-ink/45"
        strokeWidth="2"
        strokeLinecap="round"
        d="M23.5 12v9c0 4 1.5 7 3.5 9"
      />
      <path className="fill-court-gold" d="M29 37h6v9h-6z" />
      <path className="fill-court-gold" d="M23 45h18v3H23z" />
      <rect className="fill-court-ink" x="19" y="48" width="26" height="9" rx="1.5" />
      <rect className="fill-court-gold" x="27" y="51" width="10" height="3" rx="0.75" />
    </svg>
  );
}

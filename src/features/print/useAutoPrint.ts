import { useEffect, useRef } from 'react';

/** A print page opens the print dialog by itself, once, when its data is in (`ready`). */
export function useAutoPrint(ready: boolean): void {
  const printed = useRef(false);
  useEffect(() => {
    if (!ready || printed.current) return;
    printed.current = true;
    // Let the sheet lay out first.
    const timer = setTimeout(() => {
      window.print();
    }, 400);
    return () => {
      clearTimeout(timer);
    };
  }, [ready]);
}

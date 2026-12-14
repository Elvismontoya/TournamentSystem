import { useEffect, useRef, useState, type RefObject } from 'react';

/** The form's control in trouble: a field marked invalid, or a group of options (fieldset). */
const INVALID = '[aria-invalid="true"], [data-invalid]';

/**
 * The problem shown in a form (creation wizard, Configuración, Perfil): the field turns red,
 * shakes and gets the message under it. Shown again (another click on «Siguiente» without
 * fixing it), it shakes again. Once shown, the page scrolls to it and it gets the focus.
 */
export function useFormProblem<P extends { field: string; message: string }>(
  form: RefObject<HTMLElement | null>,
): {
  problem: P | null;
  show: (problem: P) => void;
  clear: () => void;
} {
  const [problem, setProblem] = useState<P | null>(null);
  const frame = useRef(0);

  // Scrolled to and focused once it is on the page.
  useEffect(() => {
    if (!problem) return;
    const target = form.current?.querySelector<HTMLElement>(INVALID);
    if (!target) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    // A group: its first option that can be chosen.
    const control = target.matches('input, select, textarea')
      ? target
      : target.querySelector<HTMLElement>('input:not(:disabled)');
    control?.focus({ preventScroll: true });
  }, [problem, form]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  return {
    problem,
    // Off for a frame, then on: the shake starts over even if it was the same problem.
    show: (next) => {
      cancelAnimationFrame(frame.current);
      setProblem(null);
      frame.current = requestAnimationFrame(() => {
        setProblem(next);
      });
    },
    clear: () => {
      cancelAnimationFrame(frame.current);
      setProblem(null);
    },
  };
}

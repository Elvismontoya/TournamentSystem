/* The motion (the text rises 28 px while fading in, over 700 ms) comes from:
 * From Uiverse.io by mirza_3039 - https://uiverse.io/mirza_3039/rare-cow-81
 * MIT License, Copyright (c) EcheverriaJesus (Jesus), mirza_3039 (Mirza Mahbubur Rahman) */
import { useEffect } from 'react';

const RISE = 28;
const GAP = 6;
const EDGE = 8;
/** A short wait, so sweeping the pointer over a table of titled cells doesn't flash them all. */
const DELAY = 150;

const BUBBLE_CLASS =
  'pointer-events-none fixed top-0 left-0 z-[100] max-w-72 rounded-lg border border-white/[0.12] bg-neutral-900/95 px-2.5 py-1.5 text-xs leading-snug font-medium whitespace-pre-line text-neutral-100 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_10px_28px_-8px_rgb(0_0_0/0.75)] backdrop-blur-md print:hidden';

interface Shown {
  anchor: HTMLElement | SVGElement;
  /** The title as it was, put back on leaving (pointer only: the keyboard keeps it). */
  title: string;
  byPointer: boolean;
  /** An aria-label set while the title is off, for buttons that are only an icon. */
  addedLabel: boolean;
  bubble: HTMLElement | null;
  timer: number;
}

function titled(target: EventTarget | null): HTMLElement | SVGElement | null {
  if (!(target instanceof Element)) return null;
  const anchor = target.closest('[title]');
  if (!(anchor instanceof HTMLElement || anchor instanceof SVGElement)) return null;
  return anchor.getAttribute('title')?.trim() ? anchor : null;
}

/**
 * The app's tooltips: every element with a `title` keeps it, but instead of the browser's grey
 * box its text rises into view next to the element. Mounted once; it changes no title and needs
 * nothing from the elements. In a modal (a native <dialog>, in the top layer) the text goes
 * inside it, or it would sit behind. Touch shows nothing, as before; keyboard focus shows it too.
 */
export function TooltipLayer() {
  useEffect(() => {
    let shown: Shown | null = null;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const place = (state: Shown) => {
      const { anchor } = state;
      if (!anchor.isConnected) return;
      const host = anchor.closest('dialog[open], [popover]') ?? document.body;
      const bubble = document.createElement('div');
      bubble.className = BUBBLE_CLASS;
      bubble.setAttribute('role', 'tooltip');
      bubble.textContent = state.title;
      bubble.style.visibility = 'hidden';
      host.append(bubble);

      const rect = anchor.getBoundingClientRect();
      const width = bubble.offsetWidth;
      const height = bubble.offsetHeight;
      let top = rect.top - height - GAP;
      const below = top < EDGE;
      if (below) top = rect.bottom + GAP;
      const left = Math.min(
        Math.max(rect.left + rect.width / 2 - width / 2, EDGE),
        window.innerWidth - width - EDGE,
      );
      // A host still animating in (the modal's pop) moves "fixed" with it.
      let offsetX = 0;
      let offsetY = 0;
      if (host !== document.body && getComputedStyle(host).transform !== 'none') {
        const hostRect = host.getBoundingClientRect();
        offsetX = hostRect.left;
        offsetY = hostRect.top;
      }
      bubble.style.transform = `translate(${String(left - offsetX)}px, ${String(top - offsetY)}px)`;
      bubble.style.visibility = '';

      // The Uiverse motion: from over the element, up 28 px (down when it shows below).
      // With reduced motion it only fades.
      let shift = below ? -RISE : RISE;
      if (reduceMotion.matches) shift = 0;
      bubble.animate(
        [
          { opacity: 0, translate: `0 ${String(shift)}px` },
          { opacity: 1, translate: '0 0' },
        ],
        {
          duration: reduceMotion.matches ? 300 : 700,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          fill: 'both',
        },
      );
      state.bubble = bubble;
    };

    const hide = () => {
      if (!shown) return;
      const { anchor, title, byPointer, addedLabel, bubble, timer } = shown;
      shown = null;
      window.clearTimeout(timer);
      // React may have set a new title meanwhile: that one wins.
      if (byPointer && !anchor.hasAttribute('title')) anchor.setAttribute('title', title);
      if (addedLabel) anchor.removeAttribute('aria-label');
      if (bubble) {
        const remove = () => {
          bubble.remove();
        };
        bubble
          .animate([{ opacity: 0 }], { duration: 120, fill: 'forwards' })
          .finished.then(remove, remove);
      }
    };

    const show = (anchor: HTMLElement | SVGElement, byPointer: boolean) => {
      hide();
      const title = anchor.getAttribute('title') ?? '';
      let addedLabel = false;
      if (byPointer) {
        // Off while the bubble shows, or the browser's box would show as well.
        anchor.removeAttribute('title');
        const named =
          anchor.hasAttribute('aria-label') ||
          anchor.hasAttribute('aria-labelledby') ||
          anchor.textContent.trim() !== '';
        if (!named) {
          anchor.setAttribute('aria-label', title);
          addedLabel = true;
        }
      }
      const state: Shown = { anchor, title, byPointer, addedLabel, bubble: null, timer: 0 };
      state.timer = window.setTimeout(() => {
        if (shown === state) place(state);
      }, DELAY);
      shown = state;
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (shown?.anchor.contains(event.target as Node)) return;
      const anchor = titled(event.target);
      if (anchor) show(anchor, true);
      else hide();
    };
    const onPointerOut = (event: PointerEvent) => {
      if (!shown?.byPointer) return;
      if (shown.anchor.contains(event.relatedTarget as Node | null)) return;
      hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.matches(':focus-visible')) return;
      const anchor = titled(target);
      if (anchor) show(anchor, false);
    };
    const onFocusOut = () => {
      if (shown && !shown.byPointer) hide();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };

    const options = { capture: true, passive: true } as const;
    document.addEventListener('pointerover', onPointerOver, options);
    document.addEventListener('pointerout', onPointerOut, options);
    document.addEventListener('pointerdown', hide, options);
    document.addEventListener('focusin', onFocusIn, options);
    document.addEventListener('focusout', onFocusOut, options);
    document.addEventListener('keydown', onKeyDown, options);
    window.addEventListener('scroll', hide, options);
    window.addEventListener('resize', hide, options);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      document.removeEventListener('pointerover', onPointerOver, options);
      document.removeEventListener('pointerout', onPointerOut, options);
      document.removeEventListener('pointerdown', hide, options);
      document.removeEventListener('focusin', onFocusIn, options);
      document.removeEventListener('focusout', onFocusOut, options);
      document.removeEventListener('keydown', onKeyDown, options);
      window.removeEventListener('scroll', hide, options);
      window.removeEventListener('resize', hide, options);
      window.removeEventListener('blur', hide);
    };
  }, []);

  return null;
}

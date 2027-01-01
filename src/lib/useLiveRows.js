import { useLayoutEffect, useRef } from 'react';

/**
 * Slides rows to their new place when the order changes, and flashes the ones whose score changed.
 * Rows need data-row (identity) and data-score.
 */
export function useLiveRows(ref, dep) {
  const before = useRef(new Map());
  useLayoutEffect(() => {
    const now = new Map();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rows = [...(ref.current?.querySelectorAll('[data-row]') ?? [])];
    // Measured against the parent, so scrolling does not count as movement.
    for (const el of rows) now.set(el.dataset.row, { top: el.offsetTop, score: el.dataset.score });
    if (!calm) {
      for (const el of rows) {
        const old = before.current.get(el.dataset.row);
        const { top, score } = now.get(el.dataset.row);
        if (!old) continue;
        if (old.top !== top) el.animate([{ transform: `translateY(${old.top - top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
        if (old.score !== score) el.animate([{ backgroundColor: 'rgb(251 201 12 / .38)' }, { backgroundColor: 'rgb(251 201 12 / 0)' }], { duration: 1400, easing: 'ease-out' });
      }
    }
    before.current = now;
  }, [ref, dep]);
}

import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, RefObject } from 'react';

export interface NormalizedGaze {
  x: number; // -1 to 1
  y: number; // -1 to 1
}

/**
 * Updates --mx / --my CSS custom properties on a backdrop element
 * without causing React re-renders, while exposing a RAF-throttled
 * normalized gaze vector (-1..1) for the animated interviewer avatar.
 */
export function useGlobalPointerGaze(targetRef?: RefObject<HTMLElement | null>): NormalizedGaze {
  const [gaze, setGaze] = useState<NormalizedGaze>({ x: 0, y: 0 });
  const pendingRef = useRef<{ x: number; y: number } | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mediaQuery?.matches) {
      return;
    }

    const handlePointerMove = (e: PointerEvent) => {
      const target = targetRef?.current;
      let nx = 0;
      let ny = 0;

      if (target) {
        const rect = target.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth * 0.45)));
        ny = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight * 0.45)));
      } else {
        nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      }

      pendingRef.current = { x: nx, y: ny };

      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          if (pendingRef.current) {
            setGaze(pendingRef.current);
          }
        });
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [targetRef]);

  return gaze;
}

export function handlePointerFieldMove(e: ReactMouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
  const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
  e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
}

export function handlePointerCardMove(e: ReactMouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  e.currentTarget.style.setProperty('--cx', `${x.toFixed(0)}px`);
  e.currentTarget.style.setProperty('--cy', `${y.toFixed(0)}px`);
}

import { useEffect, useState } from 'react';
import {
  ViewportLayoutState,
  resolveViewportLayout,
} from '../utils/viewportLayout';

function readWindowLayout(): ViewportLayoutState {
  if (typeof window === 'undefined') {
    return resolveViewportLayout(1280, 800);
  }
  return resolveViewportLayout(window.innerWidth, window.innerHeight);
}

/**
 * Tracks viewport orientation & breakpoint so portrait mobile uses a slim top player rail
 * while landscape mobile and desktop use a flush left player sidebar beside the square board.
 */
export function useViewportLayout(): ViewportLayoutState {
  const [layout, setLayout] = useState<ViewportLayoutState>(readWindowLayout);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => {
      const next = readWindowLayout();
      setLayout((prev) => (prev.mode === next.mode ? prev : next));
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return layout;
}

/**
 * Tracks exact viewport width and height for responsive layout and card density calculations.
 */
export function useViewportSize(): { width: number; height: number } {
  const [size, setSize] = useState<{ width: number; height: number }>(() =>
    typeof window === 'undefined'
      ? { width: 1280, height: 800 }
      : { width: window.innerWidth, height: window.innerHeight }
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      setSize((prev) => (prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }));
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return size;
}

/**
 * Returns true on mobile & tablet viewports (portrait or compact landscape).
 */
export function useIsCompactViewport(): boolean {
  return useViewportLayout().isCompact;
}

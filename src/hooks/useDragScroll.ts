import {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  computeNextDragScrollLeft,
  hasHorizontalOverflow,
  isDragScrollActivated,
} from '../utils/dragScroll';

interface UseDragScrollOptions {
  /** Prevent default on mouseDown so pressing/dragging does not blur an active input (e.g. chat textarea). */
  preventMouseDefault?: boolean;
}

/**
 * Enables press-and-drag horizontal scrolling on overflow-x containers for mouse/pen pointers,
 * while preserving native momentum touch-panning and suppressing accidental button clicks after a drag.
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>(
  options: UseDragScrollOptions = {}
) {
  const { preventMouseDefault = false } = options;
  const containerRef = useRef<T | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const suppressNextClickRef = useRef(false);

  const endDrag = useCallback(() => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const didMove = state.moved;
    state.active = false;
    state.pointerId = null;
    state.moved = false;
    setIsDragging(false);

    if (didMove) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    }
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state.active) return;
      if (state.pointerId !== null && e.pointerId !== state.pointerId) return;

      const el = containerRef.current;
      if (!el) return;

      if (!state.moved && isDragScrollActivated(state.startX, e.clientX)) {
        state.moved = true;
        setIsDragging(true);
      }

      if (state.moved) {
        const maxScrollLeft = el.scrollWidth - el.clientWidth;
        el.scrollLeft = computeNextDragScrollLeft(
          state.startScrollLeft,
          state.startX,
          e.clientX,
          maxScrollLeft
        );
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state.active) return;
      if (state.pointerId !== null && e.pointerId !== state.pointerId) return;
      endDrag();
    };

    const onNativeDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const el = containerRef.current;
    el?.addEventListener('dragstart', onNativeDragStart);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });

    return () => {
      el?.removeEventListener('dragstart', onNativeDragStart);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [endDrag]);

  const onMouseDown = useCallback(
    (e: ReactMouseEvent<T>) => {
      if (preventMouseDefault) {
        e.preventDefault();
      }
    },
    [preventMouseDefault]
  );

  const onPointerDown = useCallback((e: ReactPointerEvent<T>) => {
    // Only intercept primary mouse/pen drags; let real touch devices use silky native momentum scroll.
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;

    const el = containerRef.current;
    if (!el || !hasHorizontalOverflow(el.scrollWidth, el.clientWidth)) return;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  }, []);

  const onClickCapture = useCallback((e: ReactMouseEvent<T>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  return {
    ref: containerRef,
    isDragging,
    dragHandlers: {
      onMouseDown,
      onPointerDown,
      onClickCapture,
    },
  };
}

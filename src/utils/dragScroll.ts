export const DRAG_SCROLL_THRESHOLD_PX = 5;

export function hasHorizontalOverflow(scrollWidth: number, clientWidth: number): boolean {
  return scrollWidth > clientWidth + 1;
}

export function isDragScrollActivated(
  startX: number,
  currentX: number,
  thresholdPx: number = DRAG_SCROLL_THRESHOLD_PX
): boolean {
  return Math.abs(currentX - startX) >= thresholdPx;
}

export function computeNextDragScrollLeft(
  startScrollLeft: number,
  startX: number,
  currentX: number,
  maxScrollLeft: number
): number {
  const safeMax = Math.max(0, maxScrollLeft);
  const deltaX = currentX - startX;
  const raw = startScrollLeft - deltaX;
  return Math.min(safeMax, Math.max(0, raw));
}

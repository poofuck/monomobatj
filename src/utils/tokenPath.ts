import { getTileGridPosition, getTileTokenPositionPercent } from '../shared/boardData';

export interface BoardPointPx {
  x: number;
  y: number;
}

export interface TokenSlotPlacement {
  slotIndex: number;
  siblingCount: number;
}

/**
 * Computes the exact visual pixel center (relative to the square board's top-left corner)
 * of a player token resting on `tileIndex`, accounting for the outer colored price bar inset.
 */
export function getTokenTileCenterPx(
  tileIndex: number,
  boardSizePx: number,
  tileBarPx: number,
  slotIndex = 0,
  siblingCount = 1
): BoardPointPx {
  const normalizedIdx = ((tileIndex % 40) + 40) % 40;
  const tokenPos = getTileTokenPositionPercent(normalizedIdx, slotIndex, siblingCount);
  const { side } = getTileGridPosition(normalizedIdx);
  const barShift = tileBarPx / 2;

  const inwardShiftX =
    side === 'left' || normalizedIdx === 0 || normalizedIdx === 30
      ? barShift
      : side === 'right' || normalizedIdx === 10 || normalizedIdx === 20
      ? -barShift
      : 0;
  const inwardShiftY =
    side === 'top' || normalizedIdx === 0 || normalizedIdx === 10
      ? barShift
      : side === 'bottom' || normalizedIdx === 20 || normalizedIdx === 30
      ? -barShift
      : 0;

  return {
    x: (tokenPos.x / 100) * boardSizePx + inwardShiftX,
    y: (tokenPos.y / 100) * boardSizePx + inwardShiftY,
  };
}

/**
 * Builds the ordered list of tile indices traversed during a perimeter glide.
 */
export function buildTokenPathTileIndices(
  fromTile: number,
  steps: number,
  backward = false
): number[] {
  const start = ((fromTile % 40) + 40) % 40;
  const count = Math.max(0, Math.round(steps));
  const indices: number[] = [start];
  for (let s = 1; s <= count; s += 1) {
    const next = backward ? (start - s + 400) % 40 : (start + s) % 40;
    indices.push(next);
  }
  return indices;
}

/**
 * Builds the ordered pixel waypoints for a single continuous perimeter glide.
 * Intermediate tiles pass smoothly through each tile's white-body center so the token
 * turns corners cleanly without zig-zagging or pausing on intermediate tiles.
 */
export function buildTokenPathWaypoints(
  fromTile: number,
  steps: number,
  backward: boolean,
  boardSizePx: number,
  tileBarPx: number,
  startSlot: TokenSlotPlacement = { slotIndex: 0, siblingCount: 1 },
  endSlot: TokenSlotPlacement = { slotIndex: 0, siblingCount: 1 }
): BoardPointPx[] {
  const indices = buildTokenPathTileIndices(fromTile, steps, backward);
  const lastIdx = indices.length - 1;
  return indices.map((tileIdx, i) => {
    if (i === 0) {
      return getTokenTileCenterPx(
        tileIdx,
        boardSizePx,
        tileBarPx,
        startSlot.slotIndex,
        startSlot.siblingCount
      );
    }
    if (i === lastIdx) {
      return getTokenTileCenterPx(
        tileIdx,
        boardSizePx,
        tileBarPx,
        endSlot.slotIndex,
        endSlot.siblingCount
      );
    }
    return getTokenTileCenterPx(tileIdx, boardSizePx, tileBarPx, 0, 1);
  });
}

/**
 * C1-continuous single-journey glide easing:
 * - [0, 0.16]: smooth quadratic launch from rest
 * - [0.16, 0.70]: perfectly steady cruise across all intermediate tiles (zero pauses/dips)
 * - [0.70, 1.00]: smooth cubic deceleration to rest ONLY on the final destination tile
 */
export function easeTokenGlide(rawT: number): number {
  const t = Math.max(0, Math.min(1, rawT));
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const a = 0.16;
  const b = 0.7;
  const d = 1 - b; // 0.30
  // Exact normalizing cruise speed so f(1) === 1: b - a/2 + d/3 = 0.72
  const v = 1 / (b - a / 2 + d / 3);

  if (t <= a) {
    return (v * t * t) / (2 * a);
  }
  if (t <= b) {
    return (v * a) / 2 + v * (t - a);
  }
  const u = (t - b) / d;
  return (v * a) / 2 + v * (b - a) + v * d * ((1 - Math.pow(1 - u, 3)) / 3);
}

/**
 * Subtle continuous hover lift while gliding (lifts gently at start, glides aloft
 * with zero per-tile bouncing, and sets down softly at the final destination).
 */
export function computeTokenGlideLift(rawT: number): { scale: number; liftYRatio: number } {
  const t = Math.max(0, Math.min(1, rawT));
  let envelope = 1;
  if (t < 0.14) {
    envelope = Math.sin((t / 0.14) * (Math.PI / 2));
  } else if (t > 0.82) {
    envelope = Math.cos(((t - 0.82) / 0.18) * (Math.PI / 2));
  }
  const clamped = Math.max(0, Math.min(1, envelope));
  return {
    scale: 1 + 0.09 * clamped,
    liftYRatio: clamped <= 1e-12 ? 0 : -0.14 * clamped,
  };
}

/**
 * Samples the exact pixel position along an arc-length-parameterized polyline at progress `rawT`.
 */
export function samplePolylineAtProgress(
  waypoints: BoardPointPx[],
  rawT: number
): BoardPointPx {
  if (waypoints.length === 0) return { x: 0, y: 0 };
  if (waypoints.length === 1) return waypoints[0];

  const easedT = easeTokenGlide(rawT);
  if (easedT <= 0) return waypoints[0];
  if (easedT >= 1) return waypoints[waypoints.length - 1];

  const cumulative: number[] = [0];
  let total = 0;
  for (let i = 1; i < waypoints.length; i += 1) {
    const dx = waypoints[i].x - waypoints[i - 1].x;
    const dy = waypoints[i].y - waypoints[i - 1].y;
    total += Math.hypot(dx, dy);
    cumulative.push(total);
  }

  if (total <= 0.0001) return waypoints[waypoints.length - 1];

  const targetDist = easedT * total;
  for (let i = 1; i < cumulative.length; i += 1) {
    if (targetDist <= cumulative[i] || i === cumulative.length - 1) {
      const segStart = cumulative[i - 1];
      const segLen = cumulative[i] - segStart;
      const localT = segLen > 0.0001 ? (targetDist - segStart) / segLen : 1;
      const p0 = waypoints[i - 1];
      const p1 = waypoints[i];
      return {
        x: p0.x + (p1.x - p0.x) * localT,
        y: p0.y + (p1.y - p0.y) * localT,
      };
    }
  }

  return waypoints[waypoints.length - 1];
}

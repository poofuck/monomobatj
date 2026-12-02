import { useLayoutEffect, useMemo, useRef } from 'react';
import { Player } from '../shared/types';
import { ActiveTokenGlide } from '../hooks/useMonopolySocket';
import {
  BoardPointPx,
  TokenSlotPlacement,
  buildTokenPathWaypoints,
  computeTokenGlideLift,
  samplePolylineAtProgress,
} from '../utils/tokenPath';
import { TokenIcon } from './TokenIcon';

interface BoardTokenProps {
  player: Player;
  restPoint: BoardPointPx;
  glide: ActiveTokenGlide | null;
  startSlot: TokenSlotPlacement;
  endSlot: TokenSlotPlacement;
  boardSizePx: number;
  tileBarPx: number;
  tokenBoxPx: number;
  tokenIconPx: number;
  isActive: boolean;
}

export function BoardToken({
  player,
  restPoint,
  glide,
  startSlot,
  endSlot,
  boardSizePx,
  tileBarPx,
  tokenBoxPx,
  tokenIconPx,
  isActive,
}: BoardTokenProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const halfBox = tokenBoxPx / 2;

  const waypoints = useMemo(() => {
    if (!glide) return null;
    return buildTokenPathWaypoints(
      glide.fromTile,
      glide.steps,
      glide.backward,
      boardSizePx,
      tileBarPx,
      startSlot,
      endSlot
    );
  }, [
    glide,
    boardSizePx,
    tileBarPx,
    startSlot.slotIndex,
    startSlot.siblingCount,
    endSlot.slotIndex,
    endSlot.siblingCount,
  ]);

  // Silky 60fps continuous perimeter glide with zero per-tile stops
  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    if (!glide || !waypoints || waypoints.length === 0) {
      el.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = `translate3d(${(restPoint.x - halfBox).toFixed(2)}px, ${(
        restPoint.y - halfBox
      ).toFixed(2)}px, 0) scale(1)`;
      return;
    }

    el.style.transition = 'none';
    let rafId = 0;

    const tick = (nowMs: number) => {
      const elapsed = nowMs - glide.startAtMs;
      const rawT = glide.durationMs > 0 ? Math.max(0, Math.min(1, elapsed / glide.durationMs)) : 1;
      const pt = samplePolylineAtProgress(waypoints, rawT);
      const { scale, liftYRatio } = computeTokenGlideLift(rawT);
      const tx = pt.x - halfBox;
      const ty = pt.y - halfBox + liftYRatio * tokenBoxPx;
      el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;

      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick(performance.now());
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [glide, waypoints, restPoint.x, restPoint.y, halfBox, tokenBoxPx]);

  return (
    <div
      ref={wrapperRef}
      data-testid={`player-token-${player.id}`}
      data-gliding={glide ? 'true' : 'false'}
      style={{
        width: tokenBoxPx,
        height: tokenBoxPx,
        willChange: glide ? 'transform' : undefined,
      }}
      className="absolute top-0 left-0 flex items-center justify-center"
    >
      <div
        className={`relative rounded-full flex items-center justify-center ${
          glide
            ? 'drop-shadow-[0_6px_12px_rgba(15,23,42,0.52)]'
            : isActive
            ? 'drop-shadow-[0_3px_8px_rgba(15,23,42,0.45)]'
            : 'drop-shadow-[0_2px_4px_rgba(15,23,42,0.3)]'
        }`}
      >
        <TokenIcon name={player.name} color={player.color} size={tokenIconPx} />
      </div>
    </div>
  );
}

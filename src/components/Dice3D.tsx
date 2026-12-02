import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DEFAULT_DICE_SKIN,
  DiceSkinId,
  DiceSkinSpec,
  getDiceSkinSpec,
} from '../utils/diceSkin';

interface DiceDropOverlayProps {
  values: [number, number];
  rollKey: number;
  rollId?: string | null;
  isDouble?: boolean;
  skin?: DiceSkinId;
  compact?: boolean;
}

const playedRollTokens = new Set<string>();

const FACE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 180, y: 0 },
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DieFace({
  value,
  transform,
  spec,
}: {
  value: number;
  transform: string;
  spec: DiceSkinSpec;
}) {
  const pips = PIP_LAYOUTS[value] ?? [4];
  return (
    <div
      className="dice-face absolute inset-0 rounded-[12px] p-2.5 grid grid-cols-3 grid-rows-3 gap-0.5 place-items-center overflow-hidden"
      style={{
        transform,
        background: spec.faceBackground,
        border: `1.5px solid ${spec.faceBorder}`,
        boxShadow: spec.faceShadow,
      }}
    >
      {spec.sheenGradient && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: spec.sheenGradient }}
        />
      )}
      {Array.from({ length: 9 }).map((_, idx) => {
        const isPip = pips.includes(idx);
        const isOne = value === 1;
        return (
          <span
            key={idx}
            className={`relative z-10 rounded-full ${
              isPip ? (isOne ? 'w-3 h-3' : 'w-2.5 h-2.5') : 'opacity-0 w-2 h-2'
            }`}
            style={
              isPip
                ? {
                    backgroundColor: isOne ? spec.pipOneColor : spec.pipColor,
                    boxShadow:
                      isOne && spec.pipOneRing
                        ? `${spec.pipShadow}, ${spec.pipOneRing}`
                        : spec.pipShadow,
                  }
                : undefined
            }
          />
        );
      })}
    </div>
  );
}

/** Compact 2D front-face preview of a dice skin for Lobby and Start selectors */
export function DiceSkinPreview({
  skin,
  value = 5,
  size = 24,
  className = '',
}: {
  skin: DiceSkinId;
  value?: number;
  size?: number;
  className?: string;
}) {
  const spec = getDiceSkinSpec(skin);
  const pips = PIP_LAYOUTS[value] ?? PIP_LAYOUTS[5];
  const pipSize = Math.max(3, Math.round(size * 0.165));
  const pad = Math.max(3, Math.round(size * 0.16));
  const radius = Math.max(5, Math.round(size * 0.24));

  return (
    <span
      aria-hidden="true"
      className={`relative inline-grid shrink-0 grid-cols-3 grid-rows-3 place-items-center overflow-hidden ${className}`}
      style={{
        width: size,
        height: size,
        padding: pad,
        borderRadius: radius,
        background: spec.faceBackground,
        border: `1px solid ${spec.faceBorder}`,
        boxShadow: spec.faceShadow,
      }}
    >
      {spec.sheenGradient && (
        <span
          className="pointer-events-none absolute inset-0"
          style={{ background: spec.sheenGradient }}
        />
      )}
      {Array.from({ length: 9 }).map((_, idx) => {
        const isPip = pips.includes(idx);
        const isCenter = idx === 4 && value === 5;
        return (
          <span
            key={idx}
            className="relative z-10 rounded-full"
            style={{
              width: pipSize,
              height: pipSize,
              opacity: isPip ? 1 : 0,
              backgroundColor: isPip
                ? value === 1 || isCenter
                  ? spec.pipOneColor
                  : spec.pipColor
                : 'transparent',
            }}
          />
        );
      })}
    </span>
  );
}

function FallingDie({
  value,
  rollKey,
  side,
  spec,
}: {
  value: number;
  rollKey: number;
  side: 'left' | 'right';
  spec: DiceSkinSpec;
}) {
  const target = FACE_ROTATIONS[value] ?? FACE_ROTATIONS[1];
  const isLeft = side === 'left';
  const startX = isLeft ? -34 : 36;
  const startY = isLeft ? -165 : -185;
  const delay = isLeft ? 0 : 0.06;
  const half = 31; // 62px cube / 2

  return (
    <div className="relative flex flex-col items-center">
      {/* Falling + Bouncing 3D Cube */}
      <motion.div
        key={`drop-${side}-${rollKey}`}
        className="dice-scene w-[62px] h-[62px] relative select-none"
        initial={{
          x: startX,
          y: startY,
          scale: 1.38,
          rotateZ: isLeft ? -26 : 24,
          opacity: 0,
        }}
        animate={{
          x: [startX, isLeft ? -8 : 10, isLeft ? -2 : 3, 0],
          y: [startY, 8, -24, 3, -7, 0],
          scale: [1.38, 0.96, 1.05, 0.99, 1.01, 1],
          rotateZ: [isLeft ? -26 : 24, isLeft ? 8 : -9, isLeft ? -3 : 4, 0],
          opacity: [0, 1, 1, 1, 1, 1],
        }}
        transition={{
          duration: 0.68,
          delay,
          times: [0, 0.42, 0.62, 0.78, 0.9, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <motion.div
          className="dice-cube w-full h-full relative"
          initial={{
            rotateX: target.x - 540,
            rotateY: target.y - (isLeft ? 360 : 540),
          }}
          animate={{
            rotateX: target.x,
            rotateY: target.y,
          }}
          transition={{
            duration: 0.66,
            delay,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          <DieFace value={1} spec={spec} transform={`rotateY(0deg) translateZ(${half}px)`} />
          <DieFace value={6} spec={spec} transform={`rotateY(180deg) translateZ(${half}px)`} />
          <DieFace value={3} spec={spec} transform={`rotateY(90deg) translateZ(${half}px)`} />
          <DieFace value={4} spec={spec} transform={`rotateY(-90deg) translateZ(${half}px)`} />
          <DieFace value={2} spec={spec} transform={`rotateX(90deg) translateZ(${half}px)`} />
          <DieFace value={5} spec={spec} transform={`rotateX(-90deg) translateZ(${half}px)`} />
        </motion.div>
      </motion.div>
    </div>
  );
}

export function DiceDropOverlay({
  values,
  rollKey,
  rollId,
  isDouble,
  skin = DEFAULT_DICE_SKIN,
  compact = false,
}: DiceDropOverlayProps) {
  const [visibleKey, setVisibleKey] = useState(0);
  const spec = getDiceSkinSpec(skin);

  useEffect(() => {
    if (rollKey <= 0) {
      setVisibleKey(0);
      return;
    }
    const token = rollId ? `${rollId}:${rollKey}` : `k:${rollKey}`;
    if (playedRollTokens.has(token)) {
      setVisibleKey(0);
      return;
    }
    playedRollTokens.add(token);
    if (playedRollTokens.size > 60) {
      const oldest = playedRollTokens.values().next().value;
      if (oldest) playedRollTokens.delete(oldest);
    }

    setVisibleKey(rollKey);
    const timer = setTimeout(() => {
      setVisibleKey((prev) => (prev === rollKey ? 0 : prev));
    }, 1750);
    return () => clearTimeout(timer);
  }, [rollKey, rollId]);

  const isVisible = visibleKey > 0 && visibleKey === rollKey;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key={`dice-overlay-${rollKey}`}
          data-testid="dice-drop-overlay"
          data-dice-skin={spec.id}
          aria-live="polite"
          aria-label={`Выпало: ${values[0]} и ${values[1]}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.28, ease: 'easeOut' } }}
          transition={{ duration: 0.14 }}
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center"
        >
          <div className={`flex flex-col items-center ${compact ? 'scale-[0.68] sm:scale-[0.82]' : ''}`}>
          <div className="flex items-center gap-7">
            <FallingDie value={values[0]} rollKey={rollKey} side="left" spec={spec} />
            <FallingDie value={values[1]} rollKey={rollKey} side="right" spec={spec} />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ delay: 0.44, duration: 0.22 }}
            className="mt-3.5 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold font-mono-num"
            style={{
              backgroundColor: spec.badgeBg,
              color: spec.badgeText,
              border: spec.badgeBorder ? `1px solid ${spec.badgeBorder}` : undefined,
            }}
          >
            <span>{values[0] + values[1]}</span>
            {isDouble && <span style={{ color: spec.badgeDoubleText }}>Дубль</span>}
          </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

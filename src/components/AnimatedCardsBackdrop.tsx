import { memo, useMemo } from 'react';
import { CARD_TIER_META, GROUP_META, getCardCatalog } from '../shared/boardData';
import { buildBackdropColumns } from '../utils/backdropColumns';
import { BrandLogo } from './BrandLogo';

const BACKDROP_COLUMNS = [
  { animation: 'title-marquee-up', durationSec: 56, delaySec: -9, visibility: 'flex' },
  { animation: 'title-marquee-down', durationSec: 64, delaySec: -26, visibility: 'flex' },
  { animation: 'title-marquee-up', durationSec: 60, delaySec: -17, visibility: 'hidden sm:flex' },
  { animation: 'title-marquee-down', durationSec: 68, delaySec: -39, visibility: 'hidden md:flex' },
  { animation: 'title-marquee-up', durationSec: 58, delaySec: -22, visibility: 'hidden lg:flex' },
  { animation: 'title-marquee-down', durationSec: 62, delaySec: -7, visibility: 'hidden xl:flex' },
] as const;

const CARDS_PER_COLUMN = 7;

/**
 * Full-viewport non-interactive ambient backdrop displaying SSS-tier global corporations.
 * Memoized and GPU-isolated so foreground UI transitions (tab switching, typing, chat) stay 60fps.
 */
export const AnimatedCardsBackdrop = memo(function AnimatedCardsBackdrop() {
  const sssCards = useMemo(
    () => getCardCatalog().filter((card) => card.tier === 'SSS'),
    []
  );

  const columns = useMemo(
    () => buildBackdropColumns(sssCards, BACKDROP_COLUMNS.length, CARDS_PER_COLUMN),
    [sssCards]
  );

  const sssMeta = CARD_TIER_META.SSS;

  return (
    <div
      aria-hidden="true"
      data-testid="sss-cards-backdrop"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <div className="absolute -inset-x-3 -inset-y-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 px-3 sm:px-6">
        {columns.map((colCards, colIdx) => {
          const cfg = BACKDROP_COLUMNS[colIdx];
          const looped = [...colCards, ...colCards];
          return (
            <div
              key={colIdx}
              data-testid={`sss-col-${colIdx}`}
              className={`${cfg.visibility} title-marquee-col relative h-full flex-col overflow-hidden`}
            >
              <div
                className="title-marquee-track flex flex-col gap-4 pb-4"
                style={{
                  animation: `${cfg.animation} ${cfg.durationSec}s linear infinite`,
                  animationDelay: `${cfg.delaySec}s`,
                }}
              >
                {looped.map((card, itemIdx) => {
                  const color = GROUP_META[card.group]?.color ?? '#3E4A5C';
                  const sectorLabel = GROUP_META[card.group]?.label ?? card.sector;
                  return (
                    <div
                      key={`sss-${colIdx}-${card.brandId}-${itemIdx}`}
                      data-brand-id={card.brandId}
                      className="relative w-full min-h-[116px] rounded-2xl border border-white/15 bg-white/95 shadow-[0_12px_28px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col"
                    >
                      <div
                        className="absolute inset-x-0 top-0 h-[4px] opacity-90"
                        style={{
                          background: `linear-gradient(to bottom, ${color} 0%, ${color}CC 55%, transparent 100%)`,
                        }}
                      />

                      <div className="relative z-10 flex-1 p-3.5 sm:p-4 pt-4 sm:pt-4.5 flex flex-col justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <div className="shrink-0">
                            <BrandLogo brandId={card.brandId} name={card.name} size={30} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[12.5px] sm:text-[13.5px] font-bold text-slate-900 truncate">
                                {card.name}
                              </span>
                              <span
                                className="shrink-0 text-[10px] font-extrabold tracking-tight"
                                style={{ color: sssMeta.color }}
                              >
                                SSS
                              </span>
                            </div>
                            <div className="text-[10.5px] sm:text-[11px] text-slate-500 truncate mt-0.5">
                              {card.sector}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-2.5 border-t border-slate-100">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full opacity-85"
                            style={{ backgroundColor: color }}
                          />
                          <span className="text-[10.5px] font-medium text-slate-500 truncate">
                            {sectorLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Zero-cost top & bottom edge fades + slate-charcoal center radial vignette */}
      <div
        className="absolute inset-x-0 top-0 h-20"
        style={{ background: 'linear-gradient(to bottom, #181C24 0%, rgba(24,28,36,0) 100%)' }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-20"
        style={{ background: 'linear-gradient(to top, #181C24 0%, rgba(24,28,36,0) 100%)' }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 62% 70% at 50% 50%, rgba(24,28,36,0.84) 0%, rgba(24,28,36,0.62) 54%, rgba(24,28,36,0.28) 100%)',
        }}
      />
    </div>
  );
});

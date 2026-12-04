import { CSSProperties } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Compass,
  Dices,
  Landmark,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  GROUP_META,
  MORTGAGE_EXPIRY_TURNS,
  type StartTileCountdown,
  formatMoney,
  getTileGridPosition,
} from '../shared/boardData';
import { Player, PropertyGroup, PropertyState, TileDefinition } from '../shared/types';
import { type TileDisplayAmount } from '../game/engine';
import { type BoardScaleMetrics } from '../utils/boardScale';
import { type TileTradeVisualState } from '../utils/tradePreview';
import { BrandLogo } from './BrandLogo';

interface BoardTileProps {
  tile: TileDefinition;
  metrics: BoardScaleMetrics;
  property?: PropertyState;
  owner?: Player;
  displayAmount?: TileDisplayAmount | null;
  startCountdown?: StartTileCountdown | null;
  isHighlighted: boolean;
  isSelected: boolean;
  isGroupHighlighted: boolean;
  tradeState?: TileTradeVisualState | null;
  tradeTargetColor?: string | null;
  onSelect: (tileIndex: number) => void;
  onHoverGroup: (group: PropertyGroup | null) => void;
}

export function BoardTile({
  tile,
  metrics,
  property,
  owner,
  displayAmount,
  startCountdown = null,
  isHighlighted,
  isSelected,
  isGroupHighlighted,
  tradeState = null,
  tradeTargetColor = null,
  onSelect,
  onHoverGroup,
}: BoardTileProps) {
  const { row, col, side } = getTileGridPosition(tile.index);
  const groupMeta = tile.group ? GROUP_META[tile.group] : null;
  const isCorner = side === 'corner';
  const isHorizontalBar = side === 'bottom' || side === 'top';
  const houses = property?.houses ?? 0;
  const mortgaged = property?.mortgaged ?? false;
  const isCorporateCard =
    tile.kind === 'property' || tile.kind === 'transport' || tile.kind === 'utility';
  const hasPriceBar = !isCorner && (isCorporateCard || tile.taxAmount !== undefined);

  const isTradeMode = tradeState !== null;
  const isTradeSelected = tradeState === 'selected_offer' || tradeState === 'selected_request';
  const isTradeEligible = tradeState === 'eligible_mine' || tradeState === 'eligible_partner';
  const isTradeMuted = tradeState === 'inactive' || tradeState === 'locked';

  const mortgageTurnsLeft = property?.mortgageTurnsLeft ?? MORTGAGE_EXPIRY_TURNS;

  const priceBarText = mortgaged
    ? ''
    : displayAmount
    ? displayAmount.text
    : tile.price !== undefined
    ? formatMoney(tile.price)
    : tile.taxAmount !== undefined
    ? `−${formatMoney(tile.taxAmount)}`
    : null;

  const isLongPriceText = (priceBarText?.length ?? 0) >= 7;

  const priceBarBg = mortgaged
    ? '#262C36'
    : groupMeta
    ? tile.group === 'amber'
      ? '#C9972C'
      : groupMeta.color
    : '#475569';

  // Inset corners and non-price side tiles (Chance/Chest) by exact integer tileBarPx
  // so all 40 white card bodies form a razor-sharp aligned square ring
  const bar = metrics.tileBarPx;
  const outerInsetStyle: CSSProperties = isCorner
    ? tile.index === 0
      ? { paddingTop: bar, paddingLeft: bar }
      : tile.index === 10
      ? { paddingTop: bar, paddingRight: bar }
      : tile.index === 20
      ? { paddingBottom: bar, paddingRight: bar }
      : { paddingBottom: bar, paddingLeft: bar }
    : !hasPriceBar
    ? side === 'top'
      ? { paddingTop: bar }
      : side === 'bottom'
      ? { paddingBottom: bar }
      : side === 'left'
      ? { paddingLeft: bar }
      : { paddingRight: bar }
    : {};

  const cardFlexDir = !hasPriceBar
    ? 'flex-col'
    : side === 'top'
    ? 'flex-col'
    : side === 'bottom'
    ? 'flex-col-reverse'
    : side === 'left'
    ? 'flex-row'
    : 'flex-row-reverse';

  const cornerPad = Math.max(2, Math.round(6 * metrics.scale));
  const cornerGap = Math.max(1, Math.round(4 * metrics.scale));

  const renderCornerContent = () => {
    const iconStyle: CSSProperties = {
      width: metrics.cornerIconPx,
      height: metrics.cornerIconPx,
      marginBottom: cornerGap,
    };
    const titleStyle: CSSProperties = {
      fontSize: `${metrics.cornerTitleFontPx}px`,
    };
    const subStyle: CSSProperties = {
      fontSize: `${metrics.cornerSubFontPx}px`,
      marginTop: Math.max(1, Math.round(3 * metrics.scale)),
    };

    if (tile.kind === 'go') {
      return (
        <div
          style={{ padding: cornerPad }}
          className="flex flex-col items-center justify-center h-full w-full text-center"
        >
          <ArrowRight style={iconStyle} className="text-[#2E7D63] shrink-0" strokeWidth={2.4} />
          <span
            style={titleStyle}
            className="font-extrabold tracking-tight text-slate-900 leading-none"
          >
            СТАРТ
          </span>
          {startCountdown && (
            <span
              data-testid="start-tile-countdown"
              data-countdown-kind={startCountdown.kind}
              title={
                startCountdown.kind === 'go_cutoff'
                  ? 'До отключения бонуса «Старта»'
                  : 'До начала кризисного налога'
              }
              style={subStyle}
              className={`font-mono-num font-semibold tracking-tight leading-none select-none whitespace-nowrap ${
                startCountdown.kind === 'tax_start' ? 'text-[#B24A4A]/85' : 'text-slate-500'
              }`}
            >
              {startCountdown.kind === 'tax_start' ? 'налог ' : 'бонус '}
              {startCountdown.formatted}
            </span>
          )}
        </div>
      );
    }
    if (tile.kind === 'jail') {
      return (
        <div
          style={{ padding: cornerPad }}
          className="flex flex-col items-center justify-center h-full w-full text-center"
        >
          <Lock style={iconStyle} className="text-slate-600 shrink-0" strokeWidth={2.1} />
          <span
            style={titleStyle}
            className="font-extrabold tracking-tight text-slate-800 leading-none"
          >
            ТЮРЬМА
          </span>
          <span style={subStyle} className="font-semibold text-slate-400 leading-none">
            Визит
          </span>
        </div>
      );
    }
    if (tile.kind === 'dice_bet') {
      return (
        <div
          style={{ padding: cornerPad }}
          className="flex flex-col items-center justify-center h-full w-full text-center"
        >
          <Dices style={iconStyle} className="text-[#B8793A] shrink-0" strokeWidth={2.1} />
          <span
            style={titleStyle}
            className="font-extrabold tracking-tight text-slate-900 leading-none"
          >
            ДЖЕКПОТ
          </span>
        </div>
      );
    }
    return (
      <div
        style={{ padding: cornerPad }}
        className="flex flex-col items-center justify-center h-full w-full text-center"
      >
        <Compass style={iconStyle} className="text-[#B24A4A] shrink-0" strokeWidth={2.1} />
        <span
          style={titleStyle}
          className="font-extrabold leading-tight tracking-[0.01em] text-[#B24A4A]"
        >
          В ТЮРЬМУ
        </span>
      </div>
    );
  };

  const renderHouses = () => {
    if (houses <= 0) return null;

    // Houses dock along the INNER edge of the white body (opposite the outer colored price bar)
    const dockClasses =
      side === 'bottom'
        ? 'top-[2px] left-0 right-0 flex-row'
        : side === 'top'
        ? 'bottom-[2px] left-0 right-0 flex-row'
        : side === 'left'
        ? 'right-[2px] top-0 bottom-0 flex-col'
        : 'left-[2px] top-0 bottom-0 flex-col';

    if (houses === 5) {
      const starPx = Math.max(5, Math.round(metrics.holdingShortPx * 0.64));
      return (
        <div
          className={`pointer-events-none absolute ${dockClasses} z-20 flex items-center justify-center`}
          title="Холдинг"
        >
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 460, damping: 22 }}
            style={{
              width: isHorizontalBar ? metrics.holdingLongPx : metrics.holdingShortPx,
              height: isHorizontalBar ? metrics.holdingShortPx : metrics.holdingLongPx,
            }}
            className="inline-flex items-center justify-center rounded-full bg-[#C95B5B] border border-white shadow-[0_1px_2px_rgba(15,23,42,0.28)]"
          >
            <svg
              viewBox="0 0 12 12"
              style={{ width: starPx, height: starPx }}
              className="text-[#FDE68A] fill-current"
              aria-hidden="true"
            >
              <path d="M6 0.8l1.55 3.14 3.46.5-2.5 2.44.59 3.45L6 8.7l-3.1 1.63.59-3.45-2.5-2.44 3.46-.5L6 0.8z" />
            </svg>
          </motion.span>
        </div>
      );
    }

    return (
      <div
        style={{ gap: Math.max(1, Math.round(2 * metrics.scale)) }}
        className={`pointer-events-none absolute ${dockClasses} z-20 flex items-center justify-center`}
        title={`Филиалов: ${houses}`}
      >
        {Array.from({ length: houses }).map((_, idx) => (
          <motion.span
            key={idx}
            initial={{ scale: 0, y: -2 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22, delay: idx * 0.03 }}
            className="inline-flex items-center justify-center"
          >
            <svg
              viewBox="0 0 14 14"
              style={{ width: metrics.housePx, height: metrics.housePx }}
              aria-hidden="true"
            >
              <path
                d="M7 1.3L12.5 5.8V12.5H1.5V5.8L7 1.3Z"
                fill="#3D9473"
                stroke="#FFFFFF"
                strokeWidth="1.45"
                strokeLinejoin="round"
              />
              <rect x="5.6" y="7.8" width="2.8" height="3.3" rx="0.6" fill="#FFFFFF" />
            </svg>
          </motion.span>
        ))}
      </div>
    );
  };

  const renderNonCorporateIcon = () => {
    const iconStyle: CSSProperties = {
      width: metrics.nonCorpIconPx,
      height: metrics.nonCorpIconPx,
    };
    if (tile.kind === 'chance') {
      return <Sparkles style={iconStyle} className="shrink-0 text-[#B8793A]" strokeWidth={2} />;
    }
    if (tile.kind === 'chest') {
      return <Landmark style={iconStyle} className="shrink-0 text-[#4B74C4]" strokeWidth={2} />;
    }
    if (tile.kind === 'tax') {
      return <Building2 style={iconStyle} className="shrink-0 text-slate-600" strokeWidth={2} />;
    }
    return null;
  };

  const tradeHighlightColor = tradeTargetColor ?? '#242F40';

  const cardDynamicStyle: CSSProperties = {
    borderRadius: metrics.tileRadiusPx,
    ...(isTradeSelected
      ? {
          boxShadow: `inset 0 0 0 2px ${tradeHighlightColor}, 0 2px 10px -2px ${tradeHighlightColor}44`,
        }
      : isGroupHighlighted && !isSelected && !isTradeMode && groupMeta
      ? {
          boxShadow: `inset 0 0 0 2px ${groupMeta.color}99, inset 0 0 16px ${groupMeta.color}28`,
        }
      : {}),
  };

  // Pure flat native-DPI price bar typography: zero text-shadow, zero outline/stroke, zero filter blur
  const priceTextStyle: CSSProperties = {
    fontSize: `${isLongPriceText ? metrics.longPriceFontPx : metrics.priceFontPx}px`,
    textShadow: 'none',
    WebkitTextStroke: '0px transparent',
    ...(side === 'right'
      ? { writingMode: 'vertical-rl' }
      : side === 'left'
      ? { writingMode: 'vertical-rl', transform: 'rotate(180deg)' }
      : {}),
  };

  return (
    <div
      style={{
        gridRow: row,
        gridColumn: col,
        ...outerInsetStyle,
      }}
      className="relative h-full w-full min-h-0 min-w-0"
    >
      <button
        type="button"
        data-testid={`board-tile-${tile.index}`}
        data-trade-state={tradeState ?? undefined}
        onClick={(e) => {
          if (e.detail > 0) {
            e.currentTarget.blur();
          }
          onSelect(tile.index);
        }}
        onMouseEnter={() => onHoverGroup(tile.group ?? null)}
        onMouseLeave={() => onHoverGroup(null)}
        aria-pressed={isTradeMode ? isTradeSelected : undefined}
        aria-label={`${tile.name}${groupMeta ? ` (${groupMeta.label})` : ''}${
          displayAmount
            ? `, ${displayAmount.ariaLabel}`
            : tile.price
            ? `, цена ${tile.price} долларов`
            : ''
        }${owner ? `, владелец ${owner.name}` : ''}${
          houses === 5 ? ', холдинг' : houses > 0 ? `, филиалов: ${houses}` : ''
        }${isTradeSelected ? ', выбрано для обмена' : ''}`}
        style={cardDynamicStyle}
        className={`group relative flex ${cardFlexDir} h-full w-full overflow-hidden bg-white text-left transition-[opacity,background-color,box-shadow] duration-200 outline-none focus:outline-none focus-visible:outline-none ${
          isTradeMode
            ? isTradeSelected
              ? 'z-20 cursor-pointer opacity-100'
              : isTradeEligible
              ? 'z-10 cursor-pointer opacity-100 hover:ring-1 hover:ring-slate-400/70'
              : isTradeMuted
              ? 'opacity-45 cursor-default'
              : 'opacity-100 cursor-pointer'
            : `opacity-100 cursor-pointer ${
                isSelected
                  ? 'z-20'
                  : isGroupHighlighted
                  ? 'z-10'
                  : isHighlighted
                  ? 'ring-2 ring-[#4B74C4] z-10'
                  : 'hover:z-10'
              }`
        }`}
      >
        {/* Outer Colored Price Bar — razor-sharp flat 1:1 native DPI text */}
        {hasPriceBar && priceBarText !== null && (
          <div
            data-testid={`tile-price-bar-${tile.index}`}
            style={{
              backgroundColor: priceBarBg,
              ...(isHorizontalBar ? { height: bar, width: '100%' } : { width: bar, height: '100%' }),
            }}
            className="relative z-20 shrink-0 flex items-center justify-center overflow-hidden select-none"
          >
            <span
              data-testid={`tile-amount-${tile.index}`}
              data-amount-kind={displayAmount?.kind ?? (tile.taxAmount !== undefined ? 'tax' : 'price')}
              style={priceTextStyle}
              className="font-sans tabular-nums font-bold leading-none whitespace-nowrap text-white tracking-[-0.015em]"
            >
              {priceBarText}
            </span>
          </div>
        )}

        {/* White Interior Body */}
        <div className="relative flex flex-1 min-h-0 min-w-0 items-center justify-center overflow-hidden bg-white">
          {/* Landed tile pulse */}
          {isHighlighted && !isTradeMode && (
            <motion.span
              className="pointer-events-none absolute inset-0 z-[1] bg-[#4B74C4]/16"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            />
          )}

          {/* Trade selection swap indicator on real board */}
          {isTradeSelected && (
            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.15 }}
              aria-hidden="true"
              style={{
                backgroundColor: tradeHighlightColor,
                width: Math.max(12, Math.round(20 * metrics.scale)),
                height: Math.max(12, Math.round(20 * metrics.scale)),
              }}
              className="pointer-events-none absolute top-1 right-1 z-30 flex items-center justify-center rounded-full text-white shadow-xs"
            >
              <ArrowLeftRight
                style={{
                  width: Math.max(7, Math.round(12 * metrics.scale)),
                  height: Math.max(7, Math.round(12 * metrics.scale)),
                }}
                strokeWidth={2.6}
              />
            </motion.span>
          )}

          {isCorner ? (
            renderCornerContent()
          ) : (
            <>
              {/* Full-body 100% opaque owner color fill strictly BEHIND logo and text */}
              {owner && (
                <motion.span
                  key={owner.id}
                  data-testid={`owner-bar-${tile.index}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.24 }}
                  className="pointer-events-none absolute inset-0 z-0"
                  style={{
                    backgroundColor: owner.color,
                  }}
                />
              )}

              {/* Architectural branch / holding indicators */}
              {tile.kind === 'property' && renderHouses()}

              {/* Centered Brand Logo & Name — uniform rectangular stack on ALL 4 sides */}
              <div
                className={`relative z-10 flex h-full w-full items-center justify-center overflow-hidden ${
                  mortgaged ? 'saturate-[0.45] opacity-85' : ''
                }`}
              >
                {isCorporateCard ? (
                  <div
                    style={{
                      width: metrics.brandBoxWidthPx,
                      height: metrics.brandBoxHeightPx,
                      gap: metrics.brandGapPx,
                    }}
                    className={`flex flex-col items-center justify-center shrink-0 ${
                      isHorizontalBar ? '-rotate-90' : ''
                    }`}
                  >
                    <BrandLogo
                      brandId={tile.brandId}
                      name={tile.name}
                      size={metrics.brandLogoPx}
                      className="shrink-0"
                    />
                    <span
                      style={{
                        fontSize: `${metrics.brandNameFontPx}px`,
                        maxWidth: Math.max(20, metrics.brandBoxWidthPx - 2),
                      }}
                      className={`font-extrabold tracking-[-0.025em] leading-none text-center truncate antialiased ${
                        owner ? 'text-slate-950' : 'text-slate-900'
                      }`}
                    >
                      {tile.shortName}
                    </span>
                  </div>
                ) : (
                  <div
                    style={{ gap: metrics.brandGapPx }}
                    className="flex flex-col items-center justify-center px-0.5"
                  >
                    {renderNonCorporateIcon()}
                    <span
                      style={{
                        fontSize: `${metrics.nonCorpFontPx}px`,
                        maxWidth: Math.max(20, metrics.brandBoxWidthPx - 2),
                      }}
                      className="font-extrabold text-slate-800 truncate leading-none text-center antialiased"
                    >
                      {tile.shortName}
                    </span>
                  </div>
                )}
              </div>

              {/* Mortgaged dark scrim + compact inner-corner lock countdown badge (leaves logo recognizable) */}
              {mortgaged && (
                <>
                  <span
                    data-testid={`tile-mortgage-scrim-${tile.index}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-[15] bg-[#090D14]/68"
                  />
                  <div
                    data-testid={`tile-mortgage-lock-${tile.index}`}
                    title={`В залоге: станет нейтральным через ${mortgageTurnsLeft}`}
                    style={{
                      paddingInline: Math.max(3, Math.round(5 * metrics.scale)),
                      paddingBlock: Math.max(1.5, Math.round(2.5 * metrics.scale)),
                      gap: Math.max(2, Math.round(3 * metrics.scale)),
                    }}
                    className={`pointer-events-none absolute z-20 inline-flex items-center justify-center rounded-[5px] bg-[#0F141E]/95 border border-white/25 text-slate-100 shadow-[0_2px_6px_rgba(0,0,0,0.55)] leading-none ${
                      side === 'bottom'
                        ? 'top-[3px] right-[3px]'
                        : side === 'top'
                        ? 'bottom-[3px] right-[3px]'
                        : side === 'left'
                        ? 'top-[3px] right-[3px]'
                        : 'top-[3px] left-[3px]'
                    }`}
                  >
                    <Lock
                      style={{
                        width: Math.max(8, Math.round(11 * metrics.scale)),
                        height: Math.max(8, Math.round(11 * metrics.scale)),
                      }}
                      className="text-amber-300 shrink-0"
                      strokeWidth={2.5}
                    />
                    <span
                      style={{
                        fontSize: `${Math.max(8, Number((11 * metrics.scale).toFixed(1)))}px`,
                      }}
                      className="font-mono-num font-bold tracking-tight text-white"
                    >
                      {mortgageTurnsLeft}
                    </span>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </button>
    </div>
  );
}

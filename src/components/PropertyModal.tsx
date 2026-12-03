import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BellRing,
  Clock,
  Dices,
  Pause,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DICE_BET_REWARDS,
  DICE_BET_STAKE,
  ECONOMY_SCALE,
  GO_BONUS_CUTOFF_MS,
  GO_EXACT_BONUS,
  GO_SALARY,
  GROUP_META,
  JAIL_BAIL,
  LATE_GAME_TAX_BASE,
  LATE_GAME_TAX_INCREMENT,
  LATE_GAME_TAX_START_MS,
  LATE_GAME_TAX_STEP_MS,
  UTILITY_BOTH_MULTIPLIER,
  UTILITY_SINGLE_MULTIPLIER,
  formatMoney,
  getBoardTiles,
  getLateGameEconomyStatus,
} from '../shared/boardData';
import { RoomState } from '../shared/types';
import {
  computeNetWorth,
  getTileActionInfo,
} from '../game/engine';
import { SoundMode } from '../utils/sound';
import { BrandLogo } from './BrandLogo';
import { TokenIcon } from './TokenIcon';

const SOUND_MODE_META: Record<SoundMode, { label: string; title: string }> = {
  all: {
    label: 'Звук: всё',
    title: 'Звук: все события (нажмите — только мой ход)',
  },
  turn_only: {
    label: 'Звук: мой ход',
    title: 'Звук: только уведомление о начале хода (нажмите — выключить)',
  },
  muted: {
    label: 'Звук: выкл',
    title: 'Звук выключен (нажмите — включить всё)',
  },
};

function formatElapsed(startedAt: number | null, nowMs: number): string {
  if (!startedAt) return '00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatTurnsRu(turns: number): string {
  const abs = Math.abs(turns) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 19) return `${turns} ходов`;
  if (mod10 === 1) return `${turns} ход`;
  if (mod10 >= 2 && mod10 <= 4) return `${turns} хода`;
  return `${turns} ходов`;
}

interface PropertyModalProps {
  room: RoomState;
  playerId: string;
  tileIndex: number | null;
  soundMode: SoundMode;
  onCycleSoundMode: () => void;
  onClose: () => void;
  onBuildHouse: (tileIndex: number) => void;
  onSellHouse: (tileIndex: number) => void;
  onMortgage: (tileIndex: number) => void;
  onUnmortgage: (tileIndex: number) => void;
  onBuyCurrent: () => void;
  onStartAuction: () => void;
  onOpenPause?: () => void;
}

export function PropertyModal({
  room,
  playerId,
  tileIndex,
  soundMode,
  onCycleSoundMode,
  onClose,
  onBuildHouse,
  onSellHouse,
  onMortgage,
  onUnmortgage,
  onBuyCurrent,
  onStartAuction,
  onOpenPause,
}: PropertyModalProps) {
  const tiles = getBoardTiles(room.deckId);
  const tile = tileIndex !== null ? tiles[tileIndex] : null;
  const prop = tileIndex !== null ? room.properties[tileIndex] : undefined;
  const owner = prop?.ownerId ? room.players.find((p) => p.id === prop.ownerId) : null;
  const groupMeta = tile?.group ? GROUP_META[tile.group] : null;
  const info = tileIndex !== null ? getTileActionInfo(room, playerId, tileIndex) : null;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const isGoTile = tile?.kind === 'go';
  const isDiceBetTile = tile?.kind === 'dice_bet';
  const soundMeta = SOUND_MODE_META[soundMode];

  useEffect(() => {
    if (!isGoTile) {
      return;
    }
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isGoTile]);

  const currentPlayer = room.players[room.currentTurnIndex];
  const me = room.players.find((p) => p.id === playerId);
  const canBuyDirectlyHere =
    Boolean(tile?.price) &&
    !owner &&
    room.status === 'playing' &&
    room.turnPhase === 'awaiting_decision' &&
    currentPlayer?.id === playerId &&
    currentPlayer.position === tileIndex;

  const headerBg = isGoTile
    ? '#3D9473'
    : isDiceBetTile
    ? '#B8793A'
    : tile?.kind === 'go_to_jail'
    ? '#B24A4A'
    : tile?.kind === 'chance'
    ? '#B8793A'
    : tile?.kind === 'chest'
    ? '#4B74C4'
    : tile?.kind === 'jail'
    ? '#4A5668'
    : groupMeta?.color ?? '#3E4A5C';

  const isLightHeader = tile?.group === 'amber';

  return (
    <AnimatePresence>
      {tile && (
        <motion.div
          key="prop-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          data-testid="property-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-transparent p-2.5 sm:p-4"
        >
          <motion.div
            key={tile.index}
            role="dialog"
            aria-modal="true"
            aria-label={`Карточка корпорации: ${tile.name}`}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`flex max-h-[70dvh] sm:max-h-[86dvh] w-full flex-col overflow-hidden rounded-[16px] sm:rounded-[22px] bg-[#212733] border border-white/14 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.62)] ${
              isGoTile ? 'max-w-[356px] sm:max-w-[468px]' : 'max-w-[274px] sm:max-w-[388px]'
            }`}
          >
            {/* Unified Header Band */}
            <div
              className={`relative shrink-0 px-3 py-2 sm:px-5 sm:py-3.5 ${
                isLightHeader ? 'text-slate-900' : 'text-white'
              }`}
              style={{ backgroundColor: headerBg }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть карточку"
                className={`absolute right-2 top-2 sm:right-3 sm:top-3 p-1 sm:p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isLightHeader
                    ? 'text-slate-900/70 hover:text-slate-950 hover:bg-black/10'
                    : 'text-white/75 hover:text-white hover:bg-black/15'
                }`}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 sm:gap-3 pr-7">
                {tile.brandId && (
                  <div className="rounded-lg sm:rounded-xl bg-white/95 p-0.5 sm:p-1 shadow-xs shrink-0">
                    <BrandLogo brandId={tile.brandId} name={tile.name} size={24} />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-[14.5px] sm:text-[19px] font-extrabold tracking-tight leading-tight truncate">
                    {tile.name}
                  </h3>
                  <div
                    className={`text-[10.5px] sm:text-[11.5px] font-medium truncate mt-0.5 ${
                      isLightHeader ? 'text-slate-900/70' : 'text-white/80'
                    }`}
                  >
                    {isGoTile
                      ? 'Сводка партии'
                      : isDiceBetTile
                      ? 'Ставка на кубик'
                      : tile.kind === 'jail'
                      ? 'Визит или арест'
                      : tile.kind === 'go_to_jail'
                      ? 'Мгновенный арест'
                      : tile.kind === 'tax'
                      ? 'Сбор в банк'
                      : tile.kind === 'chance'
                      ? 'Случайное событие'
                      : tile.kind === 'chest'
                      ? 'Событие казны'
                      : groupMeta?.label ?? 'Актив'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto minimal-scroll">
            {tile.price !== undefined && info ? (
              (() => {
                const isMortgaged = Boolean(prop?.mortgaged);
                const heroLabel = isMortgaged
                  ? 'В залоге'
                  : owner
                  ? 'Текущая аренда'
                  : 'Стоимость покупки';
                const heroValue = isMortgaged
                  ? typeof prop?.mortgageTurnsLeft === 'number'
                    ? `Ост. ${formatTurnsRu(prop.mortgageTurnsLeft)}`
                    : 'Аренда $0'
                  : owner
                  ? tile.kind === 'utility'
                    ? `${formatMoney(
                        info.activeSectorOwnedCount >= 2
                          ? UTILITY_BOTH_MULTIPLIER
                          : UTILITY_SINGLE_MULTIPLIER
                      )}× кубики`
                    : formatMoney(info.currentRent)
                  : formatMoney(tile.price);
                const heroSubline = isMortgaged
                  ? `Выкуп ${formatMoney(info.unmortgageCost)}`
                  : owner
                  ? prop && prop.houses === 5
                    ? 'Холдинг'
                    : prop && prop.houses > 0
                    ? `Филиалов: ${prop.houses}`
                    : info.hasMonopoly
                    ? 'Монополия ×2'
                    : tile.kind === 'property'
                    ? `Отрасль ${info.sectorOwnedCount}/${info.sectorTotalCount}`
                    : tile.kind === 'transport'
                    ? `Авиакомпаний: ${info.activeSectorOwnedCount}/${info.sectorTotalCount}`
                    : `Объектов: ${info.activeSectorOwnedCount}/${info.sectorTotalCount}`
                  : null;

                return (
                  <div className="p-2.5 sm:p-5 space-y-2 sm:space-y-4">
                    {/* TIER 1: Hero Metric + Owner/Price Anchor */}
                    <div className="flex items-start justify-between gap-2 sm:gap-3 pb-2 sm:pb-3.5 border-b border-white/[0.08]">
                      <div className="min-w-0">
                        <span className="block text-[10px] sm:text-[11px] font-medium text-slate-400">
                          {heroLabel}
                        </span>
                        <div
                          className={`mt-0.5 text-[17px] sm:text-[24px] font-extrabold font-mono-num tracking-tight leading-none ${
                            isMortgaged ? 'text-[#FCA5A5]' : 'text-white'
                          }`}
                        >
                          {heroValue}
                        </div>
                        {heroSubline && (
                          <div
                            className={`mt-1 text-[11px] sm:text-[11.5px] font-semibold ${
                              isMortgaged
                                ? 'text-[#FCA5A5]/85'
                                : info.hasMonopoly && owner
                                ? 'text-[#6EE7B7]'
                                : 'text-slate-400'
                            }`}
                          >
                            {heroSubline}
                          </div>
                        )}
                      </div>

                      {owner && (
                        <div className="text-right shrink-0">
                          <span className="block text-[10px] sm:text-[11px] font-medium text-slate-400">
                            Стоимость
                          </span>
                          <div className="mt-0.5 text-[13px] sm:text-[14px] font-bold font-mono-num text-slate-200">
                            {formatMoney(tile.price)}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* TIER 2: Compact Rent Grid (2-col on mobile, 1-col ladder on sm+) */}
                    {tile.kind === 'property' && tile.rents && (
                      <div className="grid grid-cols-2 sm:grid-cols-1 gap-1 sm:gap-0.5 text-[10.5px] sm:text-xs">
                        {[
                          {
                            label: 'База',
                            desktopLabel: 'Базовая аренда',
                            val: tile.rents[0],
                            active: prop?.houses === 0 && !info.hasMonopoly,
                          },
                          {
                            label: 'Монополия ×2',
                            desktopLabel: 'Монополия ×2',
                            val: tile.rents[0] * 2,
                            active: prop?.houses === 0 && info.hasMonopoly,
                          },
                          { label: '1 фил.', desktopLabel: '1 филиал', val: tile.rents[1], active: prop?.houses === 1 },
                          { label: '2 фил.', desktopLabel: '2 филиала', val: tile.rents[2], active: prop?.houses === 2 },
                          { label: '3 фил.', desktopLabel: '3 филиала', val: tile.rents[3], active: prop?.houses === 3 },
                          { label: '4 фил.', desktopLabel: '4 филиала', val: tile.rents[4], active: prop?.houses === 4 },
                          {
                            label: 'Холдинг',
                            desktopLabel: 'Холдинг',
                            val: tile.rents[5],
                            active: prop?.houses === 5,
                            fullSpan: true,
                          },
                        ].map((row) => {
                          const isLive = row.active && Boolean(owner) && !isMortgaged;
                          return (
                            <div
                              key={row.desktopLabel}
                              className={`flex items-center justify-between px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg transition-colors ${
                                row.fullSpan ? 'col-span-2 sm:col-span-1' : ''
                              } ${
                                isLive
                                  ? 'bg-slate-100 text-slate-950 font-semibold'
                                  : 'bg-white/[0.04] sm:bg-transparent text-slate-400'
                              }`}
                            >
                              <span className={isLive ? 'text-slate-950' : 'text-slate-400'}>
                                <span className="sm:hidden">{row.label}</span>
                                <span className="hidden sm:inline">{row.desktopLabel}</span>
                              </span>
                              <span
                                className={`font-mono-num ${
                                  isLive ? 'text-slate-950 font-bold' : 'text-slate-200 font-semibold sm:font-medium'
                                }`}
                              >
                                {formatMoney(row.val)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {tile.kind === 'transport' && tile.rents && (
                      <div className="grid grid-cols-2 sm:grid-cols-1 gap-1 sm:gap-0.5 text-[11px] sm:text-xs">
                        {tile.rents.map((r, i) => {
                          const isLive =
                            Boolean(owner) && !isMortgaged && info.activeSectorOwnedCount === i + 1;
                          return (
                            <div
                              key={i}
                              className={`flex items-center justify-between px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg ${
                                isLive
                                  ? 'bg-slate-100 text-slate-950 font-semibold'
                                  : 'bg-white/[0.04] sm:bg-transparent text-slate-400'
                              }`}
                            >
                              <span>
                                <span className="sm:hidden">{i + 1} шт.</span>
                                <span className="hidden sm:inline">
                                  {['1 авиакомпания', '2 авиакомпании', '3 авиакомпании', '4 авиакомпании'][
                                    i
                                  ] ?? `${i + 1} авиакомпании`}
                                </span>
                              </span>
                              <span
                                className={`font-mono-num ${
                                  isLive ? 'text-slate-950 font-bold' : 'text-slate-200 font-semibold sm:font-medium'
                                }`}
                              >
                                {formatMoney(r)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {tile.kind === 'utility' && (
                      <div className="space-y-1 sm:space-y-0.5 text-[11px] sm:text-xs">
                        {[
                          {
                            label: '1 инфраструктура',
                            val: `${formatMoney(UTILITY_SINGLE_MULTIPLIER)}× кубики`,
                            desktopVal: `${formatMoney(UTILITY_SINGLE_MULTIPLIER)}× сумма кубиков`,
                            live: Boolean(owner) && !isMortgaged && info.activeSectorOwnedCount === 1,
                          },
                          {
                            label: '2 инфраструктуры',
                            val: `${formatMoney(UTILITY_BOTH_MULTIPLIER)}× кубики`,
                            desktopVal: `${formatMoney(UTILITY_BOTH_MULTIPLIER)}× сумма кубиков`,
                            live: Boolean(owner) && !isMortgaged && info.activeSectorOwnedCount >= 2,
                          },
                        ].map((row) => (
                          <div
                            key={row.label}
                            className={`flex items-center justify-between px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg ${
                              row.live
                                ? 'bg-slate-100 text-slate-950 font-semibold'
                                : 'bg-white/[0.04] sm:bg-transparent text-slate-400'
                            }`}
                          >
                            <span>{row.label}</span>
                            <span
                              className={`font-mono-num ${
                                row.live ? 'text-slate-950 font-bold' : 'text-slate-200 font-semibold sm:font-medium'
                              }`}
                            >
                              <span className="sm:hidden">{row.val}</span>
                              <span className="hidden sm:inline">{row.desktopVal}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Primary Gameplay Actions (placed right after rent, before reference metadata) */}
                    {canBuyDirectlyHere && (
                      <div className="flex items-center gap-1.5 sm:gap-2 pt-0.5">
                        <button
                          type="button"
                          disabled={(me?.balance ?? 0) < (tile.price ?? 0)}
                          onClick={() => {
                            onBuyCurrent();
                            onClose();
                          }}
                          className="flex-1 py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl bg-[#2E7D63] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#266B54] disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          Купить за {formatMoney(tile.price)}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onStartAuction();
                            onClose();
                          }}
                          className="py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] sm:text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                        >
                          Аукцион
                        </button>
                      </div>
                    )}

                    {info.isOwner && prop && (
                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex flex-wrap gap-1.5 sm:gap-2">
                          {tile.kind === 'property' &&
                            tile.houseCost &&
                            !prop.mortgaged &&
                            prop.houses < 5 && (
                              <button
                                type="button"
                                disabled={!info.canBuild}
                                onClick={() => onBuildHouse(tile.index)}
                                className="flex-1 py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl bg-slate-100 text-slate-950 text-[11px] sm:text-xs font-bold hover:bg-white disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                + {prop.houses === 4 ? 'Холдинг' : 'Филиал'} (
                                {formatMoney(tile.houseCost)})
                              </button>
                            )}
                          {prop.houses > 0 && tile.houseCost && (
                            <button
                              type="button"
                              disabled={!info.canSell}
                              onClick={() => onSellHouse(tile.index)}
                              className="py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 text-[11px] sm:text-xs font-semibold hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Продать (+{formatMoney(Math.floor(tile.houseCost / 2))})
                            </button>
                          )}
                          {!prop.mortgaged && (
                            <button
                              type="button"
                              disabled={!info.canMortgage}
                              onClick={() => onMortgage(tile.index)}
                              className="py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 text-[11px] sm:text-xs font-semibold hover:bg-white/10 hover:text-white disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Заложить (+{formatMoney(info.mortgageValue)})
                            </button>
                          )}
                          {prop.mortgaged && (
                            <button
                              type="button"
                              disabled={!info.canUnmortgage}
                              onClick={() => onUnmortgage(tile.index)}
                              className="flex-1 py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-xl bg-[#2E7D63] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#266B54] disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Выкупить ({formatMoney(info.unmortgageCost)})
                            </button>
                          )}
                        </div>

                        {!prop.mortgaged &&
                          !info.canBuild &&
                          info.buildReason &&
                          tile.kind === 'property' && (
                            <p className="text-[10.5px] sm:text-[11px] text-slate-400">{info.buildReason}</p>
                          )}
                        {prop.mortgaged && !info.canUnmortgage && info.unmortgageReason && (
                          <p className="text-[10.5px] sm:text-[11px] text-[#FCA5A5]">{info.unmortgageReason}</p>
                        )}
                        {prop.mortgaged && typeof prop.mortgageTurnsLeft === 'number' && (
                          <p className="text-[10.5px] sm:text-[11px] text-slate-400">
                            Невыкупленная за {formatTurnsRu(prop.mortgageTurnsLeft)} карточка
                            вернётся в банк.
                          </p>
                        )}
                      </div>
                    )}

                    {/* TIER 3: Quiet Reference Metadata */}
                    <div className="pt-2 sm:pt-3 border-t border-white/[0.08]">
                      <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400">
                        <span>
                          Залог{' '}
                          <strong className="font-mono-num font-semibold text-slate-200">
                            {formatMoney(info.mortgageValue)}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Выкуп{' '}
                          <strong className="font-mono-num font-semibold text-slate-200">
                            {formatMoney(info.unmortgageCost)}
                          </strong>
                        </span>
                        {tile.houseCost && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              Филиал{' '}
                              <strong className="font-mono-num font-semibold text-slate-200">
                                {formatMoney(tile.houseCost)}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : isGoTile ? (
              (() => {
                const propEntries = Object.values(room.properties);
                const rankedPlayers = [...room.players]
                  .map((p) => ({
                    player: p,
                    assets: propEntries.filter((pr) => pr.ownerId === p.id).length,
                    netWorth: p.bankrupt ? 0 : computeNetWorth(room, p.id),
                    laps: p.stats.lapsPassed ?? 0,
                  }))
                  .sort(
                    (a, b) =>
                      Number(a.player.bankrupt) - Number(b.player.bankrupt) ||
                      b.netWorth - a.netWorth
                  );

                const lateGameEnabled = room.settings?.lateGameEconomy ?? true;
                const econ = getLateGameEconomyStatus(room.startedAt, nowMs, lateGameEnabled);
                const cutoffMin = Math.round(GO_BONUS_CUTOFF_MS / 60_000);
                const taxStartMin = Math.round(LATE_GAME_TAX_START_MS / 60_000);
                const taxStepMin = Math.round(LATE_GAME_TAX_STEP_MS / 60_000);
                const nextTaxStepMin = Math.max(1, Math.ceil(econ.msUntilNextTaxStep / 60_000));

                return (
                  <>
                    <div className="p-2.5 sm:p-5 space-y-2 sm:space-y-4">
                      {/* TIER 1: Live Economy Hero + Match Clock */}
                      <div className="flex items-start justify-between gap-2 sm:gap-3 pb-2 sm:pb-3.5 border-b border-white/[0.08]">
                        <div className="min-w-0">
                          {econ.taxActive ? (
                            <>
                              <span className="block text-[10px] sm:text-[11px] font-semibold text-[#FCA5A5]">
                                Кризисный налог
                              </span>
                              <div className="mt-0.5 text-[17px] sm:text-[24px] font-extrabold font-mono-num text-[#FCA5A5] leading-none">
                                −{formatMoney(econ.taxAmount)}
                                <span className="text-xs font-semibold text-[#FCA5A5]/75">/ход</span>
                              </div>
                              <div className="mt-1 text-[10.5px] sm:text-[11px] text-slate-400">
                                +{formatMoney(LATE_GAME_TAX_INCREMENT)} через ~{nextTaxStepMin} мин ·
                                Старт $0
                              </div>
                            </>
                          ) : econ.goBonusActive ? (
                            <>
                              <span className="block text-[10.5px] sm:text-[11px] font-medium text-slate-400">
                                Бонус за круг
                              </span>
                              <div className="mt-0.5 text-[17px] sm:text-[24px] font-extrabold font-mono-num text-[#6EE7B7] leading-none">
                                +{formatMoney(GO_SALARY)}
                              </div>
                              <div className="mt-1 text-[11px] sm:text-[11.5px] font-medium text-slate-400">
                                на старте{' '}
                                <strong className="font-mono-num font-bold text-[#6EE7B7]">
                                  +{formatMoney(GO_EXACT_BONUS)}
                                </strong>
                              </div>
                            </>
                          ) : (
                            <>
                              <span className="block text-[10.5px] sm:text-[11px] font-semibold text-[#FBBF24]">
                                Бонус «Старта» выкл. ({cutoffMin}+ мин)
                              </span>
                              <div className="mt-0.5 text-[17px] sm:text-[24px] font-extrabold font-mono-num text-slate-500 leading-none">
                                $0
                              </div>
                              <div className="mt-1 text-[10.5px] sm:text-[11px] text-slate-400">
                                Налог с {taxStartMin} мин ({formatMoney(LATE_GAME_TAX_BASE)}/ход)
                              </div>
                            </>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <div className="inline-flex items-center justify-end gap-1 text-[10.5px] sm:text-[11px] font-medium text-slate-400">
                            <Clock className="w-3 h-3" />
                            <span>Время</span>
                          </div>
                          <div className="mt-0.5 text-[18px] sm:text-[20px] font-extrabold font-mono-num text-slate-100 leading-none">
                            {formatElapsed(room.startedAt, nowMs)}
                          </div>
                        </div>
                      </div>

                      {/* TIER 2: Ranked Players Table with Completed Laps on All Viewports */}
                      <div
                        data-testid="start-players-table"
                        className="rounded-xl border border-white/[0.08] overflow-hidden"
                      >
                        <div className="grid grid-cols-[minmax(68px,1fr)_36px_30px_54px_62px] sm:grid-cols-[1fr_48px_42px_64px_76px] gap-1 bg-white/[0.04] px-2 sm:px-3 py-1.5 text-[10px] font-semibold text-slate-400 border-b border-white/[0.08]">
                          <span>Игрок</span>
                          <span data-testid="start-table-laps-header" className="text-right">
                            Круги
                          </span>
                          <span className="text-right">Акт.</span>
                          <span className="text-right">Аренда</span>
                          <span className="text-right">Капитал</span>
                        </div>
                        <div className="divide-y divide-white/[0.06]">
                          {rankedPlayers.map(({ player, assets, netWorth, laps }) => (
                            <div
                              key={player.id}
                              data-testid={`start-table-row-${player.id}`}
                              className={`grid grid-cols-[minmax(68px,1fr)_36px_30px_54px_62px] sm:grid-cols-[1fr_48px_42px_64px_76px] gap-1 items-center px-2 sm:px-3 py-1.5 sm:py-2 text-[10.5px] sm:text-xs ${
                                player.bankrupt ? 'opacity-45' : ''
                              }`}
                            >
                              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                <TokenIcon name={player.name} color={player.color} size={15} />
                                <span className="font-bold text-slate-100 truncate">
                                  {player.name}
                                </span>
                              </div>
                              <span
                                data-testid={`start-table-laps-${player.id}`}
                                className="text-right font-mono-num font-semibold text-slate-200"
                              >
                                {laps}
                              </span>
                              <span className="text-right font-mono-num text-slate-400">
                                {assets}
                              </span>
                              <span className="text-right font-mono-num text-[#6EE7B7] font-medium">
                                +{formatMoney(player.stats.rentCollected)}
                              </span>
                              <span className="text-right font-mono-num font-extrabold text-white">
                                {player.bankrupt ? 'Банкрот' : formatMoney(netWorth)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* TIER 3: Quiet Late-Game Schedule Reference (desktop only to keep mobile compact) */}
                      {!econ.taxActive && econ.goBonusActive && (
                        <p className="hidden sm:block text-[11px] text-slate-500 leading-relaxed">
                          {lateGameEnabled ? (
                            <>
                              С <span className="font-mono-num font-semibold text-slate-300">{cutoffMin} мин</span>{' '}
                              бонус «Старта» отключается · с{' '}
                              <span className="font-mono-num font-semibold text-slate-300">{taxStartMin} мин</span>{' '}
                              налог {formatMoney(LATE_GAME_TAX_BASE)}/ход (+{formatMoney(LATE_GAME_TAX_INCREMENT)} каждые{' '}
                              {taxStepMin} мин).
                            </>
                          ) : (
                            <>Кризисный налог отключён · бонус «Старта» активен всю партию.</>
                          )}
                        </p>
                      )}
                    </div>

                    {/* Dedicated Utility Footer: Sound Mode + Pause/Rules */}
                    <div className="flex items-center gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 bg-white/[0.03] border-t border-white/[0.08]">
                      <button
                        type="button"
                        data-testid="sound-mode-button"
                        data-sound-mode={soundMode}
                        onClick={onCycleSoundMode}
                        title={soundMeta.title}
                        aria-label={soundMeta.label}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          soundMode === 'turn_only'
                            ? 'bg-[#4B74C4]/20 border-[#4B74C4]/40 text-[#93C5FD] hover:bg-[#4B74C4]/30'
                            : soundMode === 'muted'
                            ? 'bg-white/[0.03] border-white/[0.08] text-slate-500 hover:bg-white/[0.08] hover:text-slate-300'
                            : 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {soundMode === 'all' && <Volume2 className="w-3.5 h-3.5 shrink-0" />}
                        {soundMode === 'turn_only' && <BellRing className="w-3.5 h-3.5 shrink-0" />}
                        {soundMode === 'muted' && <VolumeX className="w-3.5 h-3.5 shrink-0" />}
                        <span className="truncate">{soundMeta.label}</span>
                      </button>

                      {onOpenPause && (
                        <button
                          type="button"
                          onClick={onOpenPause}
                          className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl border border-white/10 bg-white/[0.05] text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
                        >
                          <Pause className="w-3.5 h-3.5 shrink-0" />
                          <span>Пауза</span>
                        </button>
                      )}
                    </div>
                  </>
                );
              })()
            ) : isDiceBetTile ? (
              <div className="p-2.5 sm:p-5 space-y-2.5 sm:space-y-4">
                <div>
                  <span className="block text-[10.5px] sm:text-[11px] font-medium text-slate-400 mb-1.5 sm:mb-2">
                    Выигрыш при совпадении
                  </span>
                  <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-white/[0.03] py-2 sm:py-2.5 text-center">
                    {[
                      { picks: '1 число', chance: '1 из 6', reward: DICE_BET_REWARDS[1] },
                      { picks: '2 числа', chance: '2 из 6', reward: DICE_BET_REWARDS[2] },
                      { picks: '3 числа', chance: '3 из 6', reward: DICE_BET_REWARDS[3] },
                    ].map((opt) => (
                      <div key={opt.picks} className="px-1.5 sm:px-2">
                        <div className="text-[10.5px] sm:text-[11px] font-semibold text-slate-300">{opt.picks}</div>
                        <div className="mt-1 text-sm sm:text-base font-extrabold font-mono-num text-[#6EE7B7] leading-none">
                          +{formatMoney(opt.reward)}
                        </div>
                        <div className="mt-0.5 text-[9.5px] sm:text-[10px] text-slate-500">{opt.chance}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.08] text-xs">
                  <span className="font-medium text-slate-300">Промах</span>
                  <span className="text-sm font-extrabold font-mono-num text-[#FCA5A5]">
                    −{formatMoney(DICE_BET_STAKE)}
                  </span>
                </div>

                <div className="hidden sm:flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed pt-2 border-t border-white/[0.08]">
                  <Dices className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500" />
                  <span>
                    Участие добровольное — можно нажать «Пас». Требуется минимум{' '}
                    <span className="font-mono-num font-semibold text-slate-200">
                      {formatMoney(DICE_BET_STAKE)}
                    </span>{' '}
                    на балансе.
                  </span>
                </div>
              </div>
            ) : tile.kind === 'jail' ? (
              (() => {
                const jailedPlayers = room.players.filter((p) => !p.bankrupt && p.inJail);
                return (
                  <div className="p-2.5 sm:p-5 space-y-2.5 sm:space-y-4">
                    <div className="pb-2 sm:pb-3.5 border-b border-white/[0.08]">
                      <span className="block text-[10px] sm:text-[11px] font-medium text-slate-400">
                        Сейчас под арестом
                      </span>
                      {jailedPlayers.length > 0 ? (
                        <div className="mt-1.5 space-y-1.5">
                          {jailedPlayers.map((jp) => (
                            <div
                              key={jp.id}
                              className="flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <TokenIcon name={jp.name} color={jp.color} size={18} />
                                <span className="font-bold text-slate-100 truncate">
                                  {jp.name}
                                </span>
                              </div>
                              <span className="font-mono-num text-[11px] font-semibold text-[#FCA5A5] shrink-0">
                                {Math.min(3, (jp.jailTurns ?? 0) + 1)}/3
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-1 text-xs sm:text-sm font-bold text-slate-100">
                          Никого · обычный визит
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 text-[11px] sm:text-xs">
                      <div className="flex items-center justify-between py-0.5">
                        <span className="text-slate-400">Дубль на кубиках</span>
                        <span className="font-semibold text-[#6EE7B7]">Бесплатно</span>
                      </div>
                      <div className="flex items-center justify-between py-0.5 border-t border-white/[0.06]">
                        <span className="text-slate-400">Залог</span>
                        <span className="font-mono-num font-bold text-slate-100">
                          {formatMoney(JAIL_BAIL)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-0.5 border-t border-white/[0.06]">
                        <span className="text-slate-400">Карта свободы</span>
                        <span className="font-semibold text-slate-200">Сразу</span>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : tile.kind === 'go_to_jail' ? (
              <div className="p-2.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="text-sm sm:text-lg font-extrabold text-[#FCA5A5] leading-snug">
                  Переход в «Тюрьму»
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  Бонус «Старта» не начисляется. Выход в следующий ход: дубль, залог{' '}
                  {formatMoney(JAIL_BAIL)} или карта.
                </p>
              </div>
            ) : tile.kind === 'tax' ? (
              <div className="p-2.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <span className="block text-[10px] sm:text-[11px] font-medium text-slate-400">
                  Сумма налога
                </span>
                <div className="text-[20px] sm:text-[28px] font-extrabold font-mono-num text-[#FCA5A5] leading-none">
                  −{formatMoney(tile.taxAmount ?? 100 * ECONOMY_SCALE)}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  Списывается полностью при остановке.
                </p>
              </div>
            ) : (
              <div className="p-2.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <span className="block text-[10px] sm:text-[11px] font-medium text-slate-400">
                  Возможные события
                </span>
                <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-semibold text-slate-200">
                  {tile.kind === 'chance' ? (
                    <>
                      <span>· Денежные бонусы</span>
                      <span>· Перелёты по полю</span>
                      <span>· Штрафы и ремонт</span>
                      <span>· Карта свободы</span>
                    </>
                  ) : (
                    <>
                      <span>· Выплаты из казны</span>
                      <span>· Сборы с игроков</span>
                      <span>· Расходы на филиалы</span>
                      <span>· Карта свободы</span>
                    </>
                  )}
                </div>
              </div>
            )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

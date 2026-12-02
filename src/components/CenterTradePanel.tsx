import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import {
  GROUP_META,
  formatMoney,
  getBoardTiles,
} from '../shared/boardData';
import { Player, RoomState, TileDefinition, TradeOffer } from '../shared/types';
import {
  computePostTradePreview,
  evaluateTradeBalance,
  getTileTradeValue,
} from '../utils/tradePreview';
import { BrandLogo } from './BrandLogo';
import { TokenIcon } from './TokenIcon';

export interface CenterTradePanelProps {
  room: RoomState;
  playerId: string;
  partnerId: string;
  offerCash: number;
  requestCash: number;
  offerProps: number[];
  requestProps: number[];
  boardHint: string | null;
  onSelectPartner: (partnerId: string) => void;
  onChangeOfferCash: (amount: number) => void;
  onChangeRequestCash: (amount: number) => void;
  onToggleOfferProp: (tileIndex: number) => void;
  onToggleRequestProp: (tileIndex: number) => void;
  onReset: () => void;
  onClose: () => void;
  onPropose: () => void;
}

function getTileAccent(tile: TileDefinition): string {
  if (tile.group) return GROUP_META[tile.group].color;
  if (tile.kind === 'transport') return '#55667B';
  return '#68798E';
}

interface TradeSideSectionProps {
  sideLabel: string;
  player: Player | undefined;
  cash: number;
  maxCash: number;
  cashInputId: string;
  readOnly?: boolean;
  onChangeCash?: (next: number) => void;
  selectedTiles: TileDefinition[];
  onRemoveTile?: (idx: number) => void;
  mortgagedTurns: Map<number, number | undefined>;
  room: RoomState;
}

function TradeSideSection({
  sideLabel,
  player,
  cash,
  maxCash,
  cashInputId,
  readOnly = false,
  onChangeCash,
  selectedTiles,
  onRemoveTile,
  mortgagedTurns,
  room,
}: TradeSideSectionProps) {
  const safeMax = Math.max(0, maxCash);
  const clampedCash = readOnly ? Math.max(0, cash) : Math.min(cash, safeMax);

  return (
    <div className="flex flex-col min-w-0 sm:min-h-0">
      {/* Side Label + Cash */}
      <div className="flex items-center justify-between gap-2 pb-1.5 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {player && (
            <TokenIcon name={player.name} color={player.color} size={18} />
          )}
          <span className="text-[12px] sm:text-[13px] font-extrabold text-slate-100 truncate leading-tight">
            {sideLabel}
          </span>
        </div>

        {readOnly ? (
          <div className="w-[88px] sm:w-[104px] h-7 rounded-lg bg-[#161B24] border border-white/10 px-2 flex items-center justify-end text-xs font-extrabold font-mono-num text-slate-100 shrink-0">
            {formatMoney(clampedCash)}
          </div>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            <div className="relative flex items-center">
              <label htmlFor={cashInputId} className="sr-only">
                Доплата: {sideLabel}
              </label>
              <span className="pointer-events-none absolute left-2 text-[11px] font-bold font-mono-num text-slate-500">
                $
              </span>
              <input
                id={cashInputId}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={clampedCash === 0 ? '' : String(clampedCash)}
                placeholder="0"
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D+/g, '');
                  const parsed = digits ? Math.min(safeMax, Number(digits)) : 0;
                  onChangeCash?.(parsed);
                }}
                className="w-[88px] sm:w-[104px] h-7 rounded-lg bg-[#161B24] border border-white/10 pl-5 pr-2 text-right text-xs font-extrabold font-mono-num text-slate-100 placeholder:text-slate-600 focus:bg-[#1D2430] focus:border-white/25 focus:outline-none"
              />
            </div>
            {clampedCash > 0 && (
              <button
                type="button"
                onClick={() => onChangeCash?.(0)}
                aria-label="Очистить сумму"
                className="flex h-7 w-6 items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Player Name + Available Cash Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/[0.08] text-[10.5px] sm:text-[11px] shrink-0">
        <span className="font-semibold text-slate-400 truncate">
          {player?.name ?? '—'}
        </span>
        <span
          data-testid={`trade-balance-${cashInputId}`}
          className="font-mono-num font-bold text-slate-300 shrink-0"
        >
          Баланс: {formatMoney(safeMax)}
        </span>
      </div>

      {/* Selected Board Assets Only */}
      <div className="sm:flex-1 sm:min-h-0 sm:overflow-y-auto minimal-scroll">
        {selectedTiles.length > 0 && (
          <div className="grid grid-cols-1 gap-1">
            {selectedTiles.map((tile) => {
              const isMortgaged = mortgagedTurns.has(tile.index);
              const mortgageTurnsLeft = mortgagedTurns.get(tile.index);
              const accent = getTileAccent(tile);
              const tradeVal = getTileTradeValue(room, tile.index);

              const content = (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-[5px] sm:w-[6px]"
                    style={{
                      background: `linear-gradient(to right, ${accent} 0%, ${accent}E6 44%, ${accent}30 76%, transparent 100%)`,
                    }}
                  />
                  <div className="relative z-10 shrink-0 rounded bg-white/95 p-[1px]">
                    <BrandLogo brandId={tile.brandId} name={tile.name} size={16} />
                  </div>
                  <span className="relative z-10 text-[11px] sm:text-[11.5px] font-bold truncate flex-1 leading-tight">
                    {tile.shortName}
                  </span>
                  {isMortgaged && (
                    <span className="relative z-10 text-[9px] font-bold font-mono-num uppercase text-amber-300 shrink-0">
                      {typeof mortgageTurnsLeft === 'number' ? `Зал·${mortgageTurnsLeft}` : 'Залог'}
                    </span>
                  )}
                  <span className="relative z-10 text-[10px] sm:text-[10.5px] font-mono-num font-semibold text-slate-300 shrink-0">
                    {formatMoney(tradeVal)}
                  </span>
                  {!readOnly && <X className="relative z-10 w-3 h-3 text-slate-400 shrink-0" />}
                </>
              );

              return readOnly ? (
                <div
                  key={tile.index}
                  data-testid={`trade-asset-${tile.index}`}
                  className="relative flex items-center gap-1.5 sm:gap-2 overflow-hidden rounded-lg border border-white/10 bg-[#1D2430] pl-2.5 sm:pl-3 pr-2 py-1 sm:py-1.5 text-left text-slate-100"
                >
                  {content}
                </div>
              ) : (
                <button
                  key={tile.index}
                  type="button"
                  data-testid={`trade-asset-${tile.index}`}
                  onClick={() => onRemoveTile?.(tile.index)}
                  title={`Убрать «${tile.name}» из обмена`}
                  className="relative flex items-center gap-1.5 sm:gap-2 overflow-hidden rounded-lg border border-white/10 bg-[#1D2430] pl-2.5 sm:pl-3 pr-2 py-1 sm:py-1.5 text-left text-slate-100 hover:bg-[#252D3C] transition-colors cursor-pointer"
                >
                  {content}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function CenterTradePanel({
  room,
  playerId,
  partnerId,
  offerCash,
  requestCash,
  offerProps,
  requestProps,
  boardHint,
  onChangeOfferCash,
  onChangeRequestCash,
  onToggleOfferProp,
  onToggleRequestProp,
  onReset,
  onClose,
  onPropose,
}: CenterTradePanelProps) {
  const [submitWarning, setSubmitWarning] = useState<string | null>(null);
  const tiles = getBoardTiles(room.deckId);
  const me = room.players.find((p) => p.id === playerId);
  const partner = room.players.find((p) => p.id === partnerId);

  useEffect(() => {
    setSubmitWarning(null);
  }, [partnerId, offerCash, requestCash, offerProps, requestProps]);

  const mortgagedTurns = useMemo(() => {
    const map = new Map<number, number | undefined>();
    for (const [idxStr, prop] of Object.entries(room.properties)) {
      if (prop.mortgaged) map.set(Number(idxStr), prop.mortgageTurnsLeft);
    }
    return map;
  }, [room.properties]);

  const selectedOfferTiles = useMemo(
    () =>
      offerProps
        .map((idx) => tiles[idx])
        .filter((t): t is TileDefinition => Boolean(t)),
    [offerProps, tiles]
  );

  const selectedRequestTiles = useMemo(
    () =>
      requestProps
        .map((idx) => tiles[idx])
        .filter((t): t is TileDefinition => Boolean(t)),
    [requestProps, tiles]
  );

  const postPreview = useMemo(
    () => computePostTradePreview(room, playerId, partnerId, offerProps, requestProps),
    [room, playerId, partnerId, offerProps, requestProps]
  );

  const balanceEval = useMemo(
    () => evaluateTradeBalance(room, offerCash, requestCash, offerProps, requestProps),
    [room, offerCash, requestCash, offerProps, requestProps]
  );

  const hasContent = !balanceEval.isEmpty;
  const canAttemptSubmit = Boolean(partnerId && hasContent);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canAttemptSubmit) return;
    if (!balanceEval.isValid) {
      setSubmitWarning(
        balanceEval.reason ?? 'Разница в сумме обмена не должна превышать ×2.'
      );
      return;
    }
    setSubmitWarning(null);
    onPropose();
  };

  return (
    <form
      data-testid="center-trade-panel"
      aria-label="Обмен активами"
      onSubmit={handleSubmit}
      className="flex h-full w-full flex-col overflow-hidden bg-transparent select-text"
    >
      {/* Warning Strip — Appears Only When a Clicked Tile Is Locked */}
      {boardHint && (
        <div className="px-2.5 sm:px-3.5 py-1.5 border-b bg-[#CC8B45]/15 border-[#CC8B45]/30 text-[#FCD34D] text-[10.5px] sm:text-[11px] font-semibold shrink-0 truncate">
          {boardHint}
        </div>
      )}

      {/* Single-Page Deal Body: Stacked on Mobile (No Tabs!), Side-by-Side on Desktop */}
      <div className="flex-1 min-h-0 overflow-y-auto minimal-scroll flex flex-col gap-3 p-2.5 sm:overflow-hidden sm:grid sm:grid-cols-[1fr_1px_1fr] sm:gap-3 sm:p-3.5">
        <TradeSideSection
          sideLabel="Отдаёте"
          player={me}
          cash={offerCash}
          maxCash={me?.balance ?? 0}
          cashInputId="offer-cash"
          onChangeCash={onChangeOfferCash}
          selectedTiles={selectedOfferTiles}
          onRemoveTile={onToggleOfferProp}
          mortgagedTurns={mortgagedTurns}
          room={room}
        />

        {/* Clean Divider Without Icon Badge */}
        <div className="sm:hidden h-px w-full bg-white/[0.07] shrink-0" />
        <div className="hidden sm:block w-px bg-white/[0.07]" />

        <TradeSideSection
          sideLabel="Получаете"
          player={partner}
          cash={requestCash}
          maxCash={partner?.balance ?? 0}
          cashInputId="request-cash"
          onChangeCash={onChangeRequestCash}
          selectedTiles={selectedRequestTiles}
          onRemoveTile={onToggleRequestProp}
          mortgagedTurns={mortgagedTurns}
          room={room}
        />
      </div>

      {/* Compact Monopoly Formation Callout (only when trade completes a sector) */}
      {(postPreview.newMonopoliesForMe.length > 0 ||
        postPreview.newMonopoliesForPartner.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 sm:px-3.5 py-1 border-t border-white/[0.07] bg-transparent shrink-0">
          {postPreview.newMonopoliesForMe.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#3D9473]/20 border border-[#3D9473]/40 px-2 py-0.5 text-[10px] font-bold text-[#6EE7B7]">
              Монополия: {postPreview.newMonopoliesForMe.map((g) => GROUP_META[g].label).join(', ')}
            </span>
          )}
          {postPreview.newMonopoliesForPartner.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#CC8B45]/20 border border-[#CC8B45]/40 px-2 py-0.5 text-[10px] font-bold text-[#FCD34D]">
              У партнёра: {postPreview.newMonopoliesForPartner.map((g) => GROUP_META[g].label).join(', ')}
            </span>
          )}
        </div>
      )}

      {/* 2x Warning — Shown ONLY When Attempting to Submit an Imbalanced Deal */}
      {submitWarning && (
        <div
          role="alert"
          data-testid="trade-2x-warning"
          className="px-2.5 sm:px-3.5 py-1.5 border-t bg-[#C95B5B]/15 border-[#C95B5B]/35 text-[#FCA5A5] text-[10.5px] sm:text-[11px] font-semibold shrink-0"
        >
          {submitWarning}
        </div>
      )}

      {/* Centered Deal Total Strip */}
      <div
        data-testid="trade-total-summary"
        className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 border-t border-white/[0.08] bg-white/[0.02] text-[11px] sm:text-xs shrink-0"
      >
        <span className="text-slate-400 font-semibold shrink-0">Итого:</span>
        <div className="flex items-center gap-1.5 min-w-0">
          <strong className="font-mono-num font-extrabold text-slate-100 whitespace-nowrap">
            {formatMoney(balanceEval.totalOffer)}
          </strong>
          <span className="text-slate-500 shrink-0" aria-hidden="true">
            ⇄
          </span>
          <strong className="font-mono-num font-extrabold text-slate-100 whitespace-nowrap">
            {formatMoney(balanceEval.totalRequest)}
          </strong>
        </div>
      </div>

      {/* Submit & Close Footer */}
      <div className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 border-t border-white/[0.06] bg-transparent shrink-0">
        {hasContent && (
          <button
            type="button"
            onClick={onReset}
            title="Сбросить условия"
            aria-label="Сбросить условия"
            className="inline-flex items-center justify-center h-7 w-7 sm:h-8 sm:w-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть обмен"
          title="Закрыть обмен"
          className="inline-flex items-center justify-center h-7 w-7 sm:h-8 sm:w-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
        <button
          type="submit"
          disabled={!canAttemptSubmit}
          className="flex-1 sm:flex-none sm:min-w-[132px] h-7 sm:h-8 px-3 sm:px-4 rounded-lg bg-[#2E7D63] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#266B54] disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap"
        >
          Предложить
        </button>
      </div>
    </form>
  );
}

export interface IncomingTradePanelProps {
  room: RoomState;
  playerId: string;
  trade: TradeOffer;
  onRespond: (tradeId: string, accept: boolean) => void;
}

export function IncomingTradePanel({
  room,
  playerId,
  trade,
  onRespond,
}: IncomingTradePanelProps) {
  const tiles = getBoardTiles(room.deckId);
  const me = room.players.find((p) => p.id === playerId);
  const fromPlayer = room.players.find((p) => p.id === trade.fromPlayerId);

  const mortgagedTurns = useMemo(() => {
    const map = new Map<number, number | undefined>();
    for (const [idxStr, prop] of Object.entries(room.properties)) {
      if (prop.mortgaged) map.set(Number(idxStr), prop.mortgageTurnsLeft);
    }
    return map;
  }, [room.properties]);

  // Receiver gives `requestProperties` + `requestCash`, receives `offerProperties` + `offerCash`
  const myGivingTiles = useMemo(
    () =>
      trade.requestProperties
        .map((idx) => tiles[idx])
        .filter((t): t is TileDefinition => Boolean(t)),
    [trade.requestProperties, tiles]
  );

  const myReceivingTiles = useMemo(
    () =>
      trade.offerProperties
        .map((idx) => tiles[idx])
        .filter((t): t is TileDefinition => Boolean(t)),
    [trade.offerProperties, tiles]
  );

  const postPreview = useMemo(
    () =>
      computePostTradePreview(
        room,
        playerId,
        trade.fromPlayerId,
        trade.requestProperties,
        trade.offerProperties
      ),
    [room, playerId, trade.fromPlayerId, trade.requestProperties, trade.offerProperties]
  );

  const balanceEval = useMemo(
    () =>
      evaluateTradeBalance(
        room,
        trade.requestCash,
        trade.offerCash,
        trade.requestProperties,
        trade.offerProperties
      ),
    [room, trade.requestCash, trade.offerCash, trade.requestProperties, trade.offerProperties]
  );

  return (
    <div
      data-testid="incoming-trade-panel"
      aria-label="Входящее предложение обмена"
      className="flex h-full w-full flex-col overflow-hidden bg-transparent select-text"
    >
      {/* Identical Two-Column Deal Body */}
      <div className="flex-1 min-h-0 overflow-y-auto minimal-scroll flex flex-col gap-3 p-2.5 sm:overflow-hidden sm:grid sm:grid-cols-[1fr_1px_1fr] sm:gap-3 sm:p-3.5">
        <TradeSideSection
          sideLabel="Отдаёте"
          player={me}
          cash={trade.requestCash}
          maxCash={me?.balance ?? 0}
          cashInputId="incoming-give-cash"
          readOnly
          selectedTiles={myGivingTiles}
          mortgagedTurns={mortgagedTurns}
          room={room}
        />

        <div className="sm:hidden h-px w-full bg-white/[0.08] shrink-0" />
        <div className="hidden sm:block w-px bg-white/[0.08]" />

        <TradeSideSection
          sideLabel="Получаете"
          player={fromPlayer}
          cash={trade.offerCash}
          maxCash={fromPlayer?.balance ?? 0}
          cashInputId="incoming-get-cash"
          readOnly
          selectedTiles={myReceivingTiles}
          mortgagedTurns={mortgagedTurns}
          room={room}
        />
      </div>

      {/* Compact Monopoly Formation Callout */}
      {(postPreview.newMonopoliesForMe.length > 0 ||
        postPreview.newMonopoliesForPartner.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 px-2.5 sm:px-3.5 py-1 border-t border-white/[0.08] bg-transparent shrink-0">
          {postPreview.newMonopoliesForMe.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#3D9473]/20 border border-[#3D9473]/40 px-2 py-0.5 text-[10px] font-bold text-[#6EE7B7]">
              Монополия: {postPreview.newMonopoliesForMe.map((g) => GROUP_META[g].label).join(', ')}
            </span>
          )}
          {postPreview.newMonopoliesForPartner.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#CC8B45]/20 border border-[#CC8B45]/40 px-2 py-0.5 text-[10px] font-bold text-[#FCD34D]">
              У партнёра: {postPreview.newMonopoliesForPartner.map((g) => GROUP_META[g].label).join(', ')}
            </span>
          )}
        </div>
      )}

      {/* Centered Deal Total Strip */}
      <div
        data-testid="trade-total-summary"
        className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 border-t border-white/[0.08] bg-white/[0.02] text-[11px] sm:text-xs shrink-0"
      >
        <span className="text-slate-400 font-semibold shrink-0">Итого:</span>
        <div className="flex items-center gap-1.5 min-w-0">
          <strong className="font-mono-num font-extrabold text-slate-100 whitespace-nowrap">
            {formatMoney(balanceEval.totalOffer)}
          </strong>
          <span className="text-slate-500 shrink-0" aria-hidden="true">
            ⇄
          </span>
          <strong className="font-mono-num font-extrabold text-slate-100 whitespace-nowrap">
            {formatMoney(balanceEval.totalRequest)}
          </strong>
        </div>
      </div>

      {/* Decline / Accept Footer */}
      <div className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 border-t border-white/[0.06] bg-transparent shrink-0">
        <button
          type="button"
          onClick={() => onRespond(trade.id, false)}
          className="flex-1 sm:flex-none sm:min-w-[116px] inline-flex items-center justify-center gap-1 h-7 sm:h-8 px-3 sm:px-3.5 rounded-lg bg-[#B24A4A] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#993E3E] transition-colors cursor-pointer whitespace-nowrap"
        >
          <X className="w-3.5 h-3.5" />
          Отклонить
        </button>
        <button
          type="button"
          onClick={() => onRespond(trade.id, true)}
          className="flex-1 sm:flex-none sm:min-w-[116px] inline-flex items-center justify-center gap-1 h-7 sm:h-8 px-3 sm:px-3.5 rounded-lg bg-[#2E7D63] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#266B54] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5" />
          Принять
        </button>
      </div>
    </div>
  );
}


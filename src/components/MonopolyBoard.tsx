import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Clock,
  Dices,
  Gavel,
  KeyRound,
  Landmark,
  Sparkles,
  UserX,
  Wallet,
  X,
} from 'lucide-react';
import {
  AUCTION_BID_STEP,
  BOARD_CORNER_FR,
  DICE_BET_STAKE,
  GROUP_META,
  JAIL_BAIL,
  formatMoney,
  getBoardTiles,
  getDiceBetReward,
  getStartTileCountdown,
} from '../shared/boardData';
import { Player, PropertyGroup, RoomState } from '../shared/types';
import { AnimatedPositions } from '../hooks/useMonopolySocket';
import { useViewportLayout } from '../hooks/useIsCompactViewport';
import {
  resolveCardNotificationStyle,
  resolveDiceBetNotificationStyle,
  resolveRentNotificationStyle,
} from '../utils/notificationTone';
import { computeLiquidationPotential, getTileTradeVisualState } from '../utils/tradePreview';
import { computeBoardScaleMetrics } from '../utils/boardScale';
import { getTokenTileCenterPx } from '../utils/tokenPath';
import { getTileDisplayAmount, isTileTradable } from '../game/engine';
import { BoardTile } from './BoardTile';
import { BoardToken } from './BoardToken';
import { BrandLogo } from './BrandLogo';
import { CenterHub } from './CenterHub';
import { CenterTradePanel, IncomingTradePanel } from './CenterTradePanel';
import { DiceDropOverlay } from './Dice3D';

export interface ActiveBoardTrade {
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

interface MonopolyBoardProps {
  room: RoomState;
  playerId: string;
  anim: AnimatedPositions;
  selectedTileIndex: number | null;
  activeTrade: ActiveBoardTrade | null;
  chatRecipientId: string | null;
  onSelectChatRecipient: (recipientId: string | null) => void;
  onSelectTile: (tileIndex: number) => void;
  onRoll: () => void;
  onBuy: () => void;
  onStartAuction: () => void;
  onAuctionBid: (amount: number) => void;
  onAuctionPass: () => void;
  onPlayDiceBet: (picks: number[]) => void;
  onSkipDiceBet: () => void;
  onPayJail: () => void;
  onUseJailCard: () => void;
  onPayDebt: () => void;
  onDeclareBankruptcy: () => void;
  onCastKickVote: (vote: 'yes' | 'no') => void;
  onCancelKickVote: () => void;
  onSendChat: (text: string, recipientId?: string | null) => void;
  onRespondTrade: (tradeId: string, accept: boolean) => void;
  onOpenPause?: () => void;
}

export function MonopolyBoard({
  room,
  playerId,
  anim,
  selectedTileIndex,
  activeTrade,
  chatRecipientId,
  onSelectChatRecipient,
  onSelectTile,
  onRoll,
  onBuy,
  onStartAuction,
  onAuctionBid,
  onAuctionPass,
  onPlayDiceBet,
  onSkipDiceBet,
  onPayJail,
  onUseJailCard,
  onPayDebt,
  onDeclareBankruptcy,
  onCastKickVote,
  onCancelKickVote,
  onSendChat,
  onRespondTrade,
  onOpenPause,
}: MonopolyBoardProps) {
  const layout = useViewportLayout();
  const boardHostRef = useRef<HTMLDivElement | null>(null);
  const [hostSize, setHostSize] = useState<{ width: number; height: number }>(() => {
    if (typeof window === 'undefined') return { width: 880, height: 880 };
    return {
      width: Math.max(320, window.innerWidth - (layout.isSidebarLeft ? 126 : 4)),
      height: Math.max(320, window.innerHeight - (layout.isSidebarLeft ? 20 : 52)),
    };
  });

  useLayoutEffect(() => {
    const el = boardHostRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setHostSize((prev) =>
          Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
            ? prev
            : { width: rect.width, height: rect.height }
        );
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [layout.mode]);

  const boardMetrics = computeBoardScaleMetrics(hostSize.width, hostSize.height);
  const isCompact = boardMetrics.isCompactCenter;
  const [hoveredGroup, setHoveredGroup] = useState<PropertyGroup | null>(null);
  const [confirmBankruptcyOpen, setConfirmBankruptcyOpen] = useState(false);
  const [dismissedNoticeKey, setDismissedNoticeKey] = useState<string | null>(null);
  const [diceBetPicks, setDiceBetPicks] = useState<number[]>([]);
  const [clockNowMs, setClockNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (room.status !== 'playing' || !room.startedAt || room.pause) return;
    setClockNowMs(Date.now());
    const id = setInterval(() => setClockNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [room.status, room.startedAt, room.turnDeadlineAt, room.pause]);

  const effectiveNowMs = room.pause ? room.pause.pausedAt : clockNowMs;
  const lateGameEnabled = room.settings?.lateGameEconomy ?? true;
  const startTileCountdown =
    room.status === 'playing'
      ? getStartTileCountdown(room.startedAt, effectiveNowMs, lateGameEnabled)
      : null;

  const tiles = getBoardTiles(room.deckId);
  const currentPlayer = room.players[room.currentTurnIndex] ?? null;
  const isMyTurn = currentPlayer?.id === playerId && room.status === 'playing';
  const me = room.players.find((p) => p.id === playerId) ?? null;
  const tradePartner = activeTrade
    ? room.players.find((p) => p.id === activeTrade.partnerId) ?? null
    : null;

  const ownerByTile: Record<number, Player | undefined> = {};
  for (const [idxStr, prop] of Object.entries(room.properties)) {
    if (prop.ownerId) {
      ownerByTile[Number(idxStr)] = room.players.find((p) => p.id === prop.ownerId);
    }
  }

  const playersByTile = new Map<number, Player[]>();
  for (const p of room.players) {
    if (p.bankrupt) continue;
    const pos = anim.positions[p.id] ?? p.position;
    const list = playersByTile.get(pos) ?? [];
    list.push(p);
    playersByTile.set(pos, list);
  }

  const currentTile = currentPlayer ? tiles[currentPlayer.position] : null;
  const canAffordCurrent =
    Boolean(currentTile?.price) && Boolean(me) && (me?.balance ?? 0) >= (currentTile?.price ?? 0);
  const debt = room.pendingDebt;
  const isMyDebt = debt?.debtorId === playerId;
  const canPayFullDebt = Boolean(debt && (me?.balance ?? 0) >= debt.amount);
  const debtShortfall = debt ? Math.max(0, debt.amount - (me?.balance ?? 0)) : 0;
  const isAnimating = anim.isDiceRolling || anim.hoppingPlayerId !== null || anim.isMoveInProgress;
  const isDouble = room.dice[0] === room.dice[1];
  const liquidation = isMyDebt ? computeLiquidationPotential(room, playerId) : null;

  useEffect(() => {
    if (!isMyDebt && confirmBankruptcyOpen) {
      setConfirmBankruptcyOpen(false);
    }
  }, [isMyDebt, confirmBankruptcyOpen]);

  useEffect(() => {
    if (room.turnPhase !== 'awaiting_dice_bet' && diceBetPicks.length > 0) {
      setDiceBetPicks([]);
    }
  }, [room.turnPhase, diceBetPicks.length]);

  useEffect(() => {
    if (!confirmBankruptcyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setConfirmBankruptcyOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [confirmBankruptcyOpen]);

  const toggleDiceBetPick = (face: number) => {
    setDiceBetPicks((prev) => {
      if (prev.includes(face)) {
        return prev.filter((n) => n !== face);
      }
      if (prev.length >= 3) return prev;
      return [...prev, face].sort((a, b) => a - b);
    });
  };

  // Auction helpers
  const auction = room.auction;
  const auctionTile = auction ? tiles[auction.tileIndex] : null;
  const isMyAuctionTurn = auction?.currentTurnBidderId === playerId;
  const nextAuctionBid = auction ? auction.highestBid + AUCTION_BID_STEP : AUCTION_BID_STEP;
  const highestBidder = auction?.highestBidderId
    ? room.players.find((p) => p.id === auction.highestBidderId)
    : null;
  const activeBidder = auction
    ? room.players.find((p) => p.id === auction.currentTurnBidderId)
    : null;

  // Pending incoming & outgoing trades involving current player
  const incomingTrade =
    room.trades.find((t) => t.status === 'pending' && t.toPlayerId === playerId) ?? null;
  const outgoingTrade =
    room.trades.find((t) => t.status === 'pending' && t.fromPlayerId === playerId) ?? null;

  // Rent receipt info
  const rentNotice = room.lastRentEvent;
  const rentTile = rentNotice ? tiles[rentNotice.tileIndex] : null;
  const rentOwner = rentNotice ? room.players.find((p) => p.id === rentNotice.ownerId) : null;
  const rentPayer = rentNotice ? room.players.find((p) => p.id === rentNotice.payerId) : null;

  // Sector progress for buyable tile
  const currentSectorIndices = currentTile?.group
    ? tiles.filter((t) => t.group === currentTile.group).map((t) => t.index)
    : [];
  const myOwnedInCurrentSector = currentSectorIndices.filter(
    (idx) => room.properties[idx]?.ownerId === playerId
  ).length;

  const showAuction = Boolean(
    room.turnPhase === 'awaiting_auction' && auction && auctionTile && !isAnimating
  );
  const showBuyOffer = Boolean(
    room.turnPhase === 'awaiting_decision' && isMyTurn && currentTile && !isAnimating
  );
  const showDiceBet = Boolean(
    room.turnPhase === 'awaiting_dice_bet' && isMyTurn && !isAnimating
  );
  const showIncomingTradeCenter = Boolean(!activeTrade && incomingTrade && !showAuction);
  const showOutgoingTradePrompt = Boolean(
    outgoingTrade && !incomingTrade && !showAuction && !showBuyOffer && !showDiceBet && !isMyDebt
  );
  const canRollNow = Boolean(
    isMyTurn &&
      room.turnPhase === 'awaiting_roll' &&
      !isAnimating &&
      !debt &&
      !showAuction &&
      !showBuyOffer &&
      !showDiceBet
  );
  const otherDebtor =
    debt && !isMyDebt && !isAnimating
      ? room.players.find((p) => p.id === debt.debtorId && !p.bankrupt) ?? null
      : null;
  const showJailRollCard = Boolean(canRollNow && me?.inJail);
  const showPlainRollButton = Boolean(canRollNow && !me?.inJail);

  const activeCardKey = room.activeCard ? `card-${room.activeCard.drawnAt}` : null;
  const rentNoticeKey = rentNotice ? `rent-${rentNotice.id}` : null;
  const diceBetResult = room.lastDiceBetResult;
  const diceBetNoticeKey = diceBetResult ? `dicebet-${diceBetResult.id}` : null;
  const diceBetPlayer = diceBetResult
    ? room.players.find((p) => p.id === diceBetResult.playerId) ?? null
    : null;

  const showActiveCard = Boolean(
    room.activeCard &&
      anim.cardRevealed &&
      !showAuction &&
      !showDiceBet &&
      dismissedNoticeKey !== activeCardKey
  );
  const showRentReceipt = Boolean(
    !room.activeCard &&
      rentNotice &&
      rentTile &&
      rentOwner &&
      rentPayer &&
      !isAnimating &&
      !showAuction &&
      !showBuyOffer &&
      !showDiceBet &&
      dismissedNoticeKey !== rentNoticeKey
  );
  const showDiceBetResult = Boolean(
    !room.activeCard &&
      diceBetResult &&
      diceBetPlayer &&
      !isAnimating &&
      !showAuction &&
      !showBuyOffer &&
      !showDiceBet &&
      dismissedNoticeKey !== diceBetNoticeKey
  );

  const activeCardDrawer = room.activeCard
    ? room.players.find((p) => p.id === room.activeCard?.drawnByPlayerId) ?? null
    : null;
  const activeCardStyle = room.activeCard
    ? resolveCardNotificationStyle(room.activeCard, playerId, room.recentDeltas)
    : null;
  const rentNoticeStyle = rentNotice
    ? resolveRentNotificationStyle(rentNotice, playerId)
    : null;
  const diceBetStyle = diceBetResult
    ? resolveDiceBetNotificationStyle(diceBetResult, playerId)
    : null;

  // Outgoing trade summary when player proposed a deal and waits for answer
  const outgoingTradeMeta = outgoingTrade
    ? (() => {
        const to = room.players.find((p) => p.id === outgoingTrade.toPlayerId);
        const offerParts: string[] = [];
        if (outgoingTrade.offerCash > 0) offerParts.push(formatMoney(outgoingTrade.offerCash));
        for (const idx of outgoingTrade.offerProperties) {
          if (tiles[idx]) offerParts.push(tiles[idx].shortName);
        }
        const reqParts: string[] = [];
        if (outgoingTrade.requestCash > 0) reqParts.push(formatMoney(outgoingTrade.requestCash));
        for (const idx of outgoingTrade.requestProperties) {
          if (tiles[idx]) reqParts.push(tiles[idx].shortName);
        }
        return { to, offerParts, reqParts };
      })()
    : null;

  const hasInlineNotificationBanner = Boolean(
    (showActiveCard && room.activeCard && activeCardStyle) ||
      (showRentReceipt && rentNotice && rentTile && rentOwner && rentPayer && rentNoticeStyle) ||
      (showDiceBetResult && diceBetResult && diceBetPlayer && diceBetStyle)
  );
  const attachRollToNotification = Boolean(showPlainRollButton && hasInlineNotificationBanner);
  const primaryBtnSize = isCompact
    ? 'h-8.5 px-2.5 text-[12px]'
    : 'h-11 px-4 text-[14px]';
  const cardPad = isCompact ? 'px-2.5 py-1.5' : 'px-3 py-2.5';
  const cardFooterPad = isCompact ? 'px-2 py-1.5' : 'px-2.5 py-2';

  const turnSecondsLeft =
    room.status === 'playing' && !isAnimating
      ? room.pause && typeof room.pause.remainingTurnMs === 'number'
        ? Math.max(0, Math.ceil(room.pause.remainingTurnMs / 1000))
        : typeof room.turnDeadlineAt === 'number'
        ? Math.max(0, Math.ceil((room.turnDeadlineAt - clockNowMs) / 1000))
        : null
      : null;
  const isTurnTimerUrgent = turnSecondsLeft !== null && turnSecondsLeft <= 10;

  const renderTurnTimerBadge = (tone: 'dark' | 'light' = 'dark') => {
    if (turnSecondsLeft === null) return null;
    const urgentClass =
      tone === 'light'
        ? 'bg-[#B24A4A] text-white'
        : 'bg-[#C95B5B]/25 text-[#FCA5A5] border border-[#C95B5B]/45';
    const normalClass =
      tone === 'light'
        ? 'bg-slate-900/12 text-slate-700'
        : 'bg-white/[0.08] text-slate-300 border border-white/10';
    return (
      <span
        data-testid="turn-timer-badge"
        className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 font-mono-num text-[11px] font-bold leading-none shrink-0 ${
          isTurnTimerUrgent ? urgentClass : normalClass
        }`}
      >
        <Clock className="w-3 h-3 shrink-0" />
        <span>{turnSecondsLeft}с</span>
      </span>
    );
  };

  const renderRollButton = (label = 'Бросить кубики', extraClass = 'w-full', withTimer = true) => (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      onClick={onRoll}
      title={
        me?.inJail
          ? 'Бросить кубики: дубль сразу выпустит из тюрьмы бесплатно'
          : 'Бросить кубики'
      }
      className={`${extraClass} ${primaryBtnSize} inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 text-slate-950 font-extrabold hover:bg-white disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shadow-[0_2px_12px_rgba(0,0,0,0.3)]`}
    >
      <span className="truncate">{label}</span>
      {withTimer && renderTurnTimerBadge('light')}
    </motion.button>
  );

  // Standalone top button ONLY when rolling normally with no notification card to attach to
  const actionSlot =
    showPlainRollButton && !attachRollToNotification ? renderRollButton('Бросить кубики') : null;

  const hasAnyActionContext = Boolean(
    isMyDebt ||
      otherDebtor ||
      (showAuction && auction && auctionTile) ||
      (showBuyOffer && currentTile) ||
      showDiceBet ||
      showJailRollCard ||
      (showOutgoingTradePrompt && outgoingTrade && outgoingTradeMeta)
  );

  // Unified notification + action cards (action buttons joined inside their context card)
  const actionContext = hasAnyActionContext ? (
    <AnimatePresence initial={false}>
      {isMyDebt && (
        <motion.div
          key="dock-debt"
          data-testid="unified-action-card"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto shrink-0 overflow-hidden rounded-2xl border border-[#C95B5B]/55 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          <div className={cardPad}>
            <div className="flex items-center justify-between gap-2 text-xs lg:text-[13.5px] font-bold text-[#FCA5A5]">
              <span className="truncate">{debt?.reason ? `Оплата: ${debt.reason}` : 'Долг'}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {renderTurnTimerBadge('dark')}
                <span className="font-mono-num">−{formatMoney(debt?.amount ?? 0)}</span>
              </div>
            </div>
            <div
              className={`mt-1 text-[11px] lg:text-xs leading-snug ${
                debt?.requireFullPayment && canPayFullDebt
                  ? 'text-[#6EE7B7] font-semibold'
                  : 'text-slate-300'
              }`}
            >
              {debt?.requireFullPayment
                ? canPayFullDebt
                  ? 'На балансе достаточно средств — нажмите «Оплатить»'
                  : `Нужно ещё ${formatMoney(debtShortfall)}: заложите активы, продайте филиалы или предложите обмен`
                : 'Заложите актив или продайте филиал'}
            </div>
          </div>
          <div className={`flex items-center gap-2 border-t border-white/[0.08] bg-white/[0.03] ${cardFooterPad}`}>
            {debt?.requireFullPayment ? (
              <>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  disabled={!canPayFullDebt}
                  onClick={onPayDebt}
                  className={`flex-1 min-w-0 ${primaryBtnSize} rounded-xl bg-[#2E7D63] text-white font-bold font-mono-num hover:bg-[#266B54] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap truncate`}
                >
                  Оплатить {formatMoney(debt.amount)}
                </motion.button>
                <button
                  type="button"
                  onClick={() => setConfirmBankruptcyOpen(true)}
                  className={`${primaryBtnSize} rounded-xl bg-[#B24A4A] text-white font-bold hover:bg-[#993E3E] transition-colors cursor-pointer whitespace-nowrap shrink-0`}
                >
                  Банкротство
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBankruptcyOpen(true)}
                className={`w-full ${primaryBtnSize} rounded-xl bg-[#B24A4A] text-white font-bold hover:bg-[#993E3E] transition-colors cursor-pointer whitespace-nowrap`}
              >
                Банкротство
              </button>
            )}
          </div>
        </motion.div>
      )}

      {otherDebtor && debt && (
        <motion.div
          key={`dock-other-debt-${otherDebtor.id}`}
          data-testid="other-debt-banner"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto shrink-0 overflow-hidden rounded-2xl border border-[#C95B5B]/40 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          <div className={`${cardPad} flex items-center justify-between gap-2 text-xs lg:text-[13px]`}>
            <span className="truncate font-semibold text-slate-200">
              Ожидание оплаты долга: <strong className="text-white">{otherDebtor.name}</strong>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {renderTurnTimerBadge('dark')}
              <span className="font-mono-num font-bold text-[#FCA5A5]">
                −{formatMoney(debt.amount)}
              </span>
            </div>
          </div>
        </motion.div>
      )}

      {showAuction && auction && auctionTile && (
        <motion.div
          key={`dock-auction-${auctionTile.index}`}
          data-testid="unified-action-card"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto shrink-0 relative overflow-hidden rounded-2xl border border-white/12 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          {auctionTile.group && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[5px]"
              style={{
                background: `linear-gradient(to bottom, ${GROUP_META[auctionTile.group].color} 0%, ${GROUP_META[auctionTile.group].color}E6 45%, transparent 100%)`,
              }}
            />
          )}
          <div className={`relative z-10 ${cardPad} flex items-center justify-between gap-2`}>
            <div className="flex items-center gap-2 min-w-0">
              <BrandLogo brandId={auctionTile.brandId} name={auctionTile.name} size={isCompact ? 22 : 26} />
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-xs lg:text-[13.5px] font-bold text-slate-100 truncate">
                  <Gavel className="w-3.5 h-3.5 text-[#D69B66] shrink-0" />
                  <span className="truncate">{auctionTile.name}</span>
                </div>
                <div className="text-[10.5px] lg:text-xs text-slate-400 truncate">
                  {highestBidder ? `Лидер: ${highestBidder.name}` : 'стартовая ставка'}
                  {!isMyAuctionTurn && activeBidder ? ` · ход ${activeBidder.name}` : ''}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {renderTurnTimerBadge('dark')}
              <span className="text-sm lg:text-base font-extrabold font-mono-num text-white">
                {formatMoney(auction.highestBid)}
              </span>
            </div>
          </div>
          {isMyAuctionTurn && (
            <div className={`relative z-10 flex items-center gap-2 border-t border-white/[0.08] bg-white/[0.03] ${cardFooterPad}`}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                disabled={(me?.balance ?? 0) < nextAuctionBid}
                onClick={() => onAuctionBid(nextAuctionBid)}
                title={`Поднять ставку до ${formatMoney(nextAuctionBid)}`}
                className={`flex-1 min-w-0 ${primaryBtnSize} rounded-xl bg-[#8C5A3C] text-white font-bold font-mono-num hover:bg-[#764B31] disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap truncate`}
              >
                Ставка {formatMoney(nextAuctionBid)}
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={onAuctionPass}
                className={`${primaryBtnSize} rounded-xl bg-[#5A6B80] text-white font-bold hover:bg-[#4A5A6E] transition-colors cursor-pointer whitespace-nowrap shrink-0`}
              >
                Пас
              </motion.button>
            </div>
          )}
        </motion.div>
      )}

      {showBuyOffer && currentTile && (
        <motion.div
          key={`dock-buy-${currentTile.index}`}
          data-testid="unified-action-card"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto shrink-0 relative overflow-hidden rounded-2xl border border-white/12 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          {currentTile.group && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[5px]"
              style={{
                background: `linear-gradient(to bottom, ${GROUP_META[currentTile.group].color} 0%, ${GROUP_META[currentTile.group].color}E6 45%, transparent 100%)`,
              }}
            />
          )}
          <div className={`relative z-10 ${cardPad} flex items-center gap-2`}>
            <BrandLogo brandId={currentTile.brandId} name={currentTile.name} size={isCompact ? 22 : 26} />
            <div className="min-w-0 flex-1">
              <div className="text-xs lg:text-[13.5px] font-bold text-slate-100 leading-tight truncate">
                {currentTile.name}
              </div>
              <div className="text-[10.5px] lg:text-xs text-slate-400 truncate mt-0.5">
                {currentSectorIndices.length > 0 &&
                myOwnedInCurrentSector === currentSectorIndices.length - 1 ? (
                  <span className="font-bold text-[#6EE7B7]">
                    Соберёт монополию ({currentSectorIndices.length}/{currentSectorIndices.length})
                  </span>
                ) : (
                  <>
                    {currentTile.group ? GROUP_META[currentTile.group].label : 'Актив'}
                    {currentSectorIndices.length > 0
                      ? ` · ${myOwnedInCurrentSector}/${currentSectorIndices.length}`
                      : ''}
                  </>
                )}
              </div>
            </div>
            {renderTurnTimerBadge('dark')}
          </div>
          <div className={`relative z-10 flex items-center gap-2 border-t border-white/[0.08] bg-white/[0.03] ${cardFooterPad}`}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={!canAffordCurrent}
              onClick={onBuy}
              className={`flex-1 min-w-0 ${primaryBtnSize} rounded-xl bg-[#2E7D63] text-white font-bold hover:bg-[#266B54] disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap truncate`}
            >
              Купить {formatMoney(currentTile.price ?? 0)}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={onStartAuction}
              aria-label="Аукцион"
              className={`${primaryBtnSize} rounded-xl bg-[#8C5A3C] hover:bg-[#764B31] text-white font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0`}
            >
              {isCompact ? 'Торги' : 'Аукцион'}
            </motion.button>
          </div>
        </motion.div>
      )}

      {showDiceBet && (
        <motion.div
          key="dock-dice-bet"
          data-testid="dice-bet-picker"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto shrink-0 relative overflow-hidden rounded-2xl border border-white/12 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[5px]"
            style={{
              background: 'linear-gradient(to bottom, #B8793A 0%, #B8793AE6 45%, transparent 100%)',
            }}
          />
          <div className="relative z-10 px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-100">
                <Dices className="w-4 h-4 text-[#D69B66]" />
                Джекпот
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {renderTurnTimerBadge('dark')}
                <span className="font-mono-num font-bold text-slate-400">
                  {diceBetPicks.length}/3
                </span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((face) => {
                const picked = diceBetPicks.includes(face);
                const disabled = !picked && diceBetPicks.length >= 3;
                return (
                  <button
                    key={face}
                    type="button"
                    aria-pressed={picked}
                    disabled={disabled}
                    onClick={() => toggleDiceBetPick(face)}
                    className={`h-8 lg:h-9 rounded-lg border text-xs lg:text-sm font-extrabold font-mono-num transition-colors cursor-pointer ${
                      picked
                        ? 'border-slate-100 bg-slate-100 text-slate-950'
                        : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/25 disabled:opacity-35 disabled:cursor-not-allowed'
                    }`}
                  >
                    {face}
                  </button>
                );
              })}
            </div>

            {diceBetPicks.length > 0 && (
              <div className="flex items-center justify-between text-[11px] lg:text-xs font-semibold">
                <span className="text-[#6EE7B7] font-mono-num">
                  Угадал: +{formatMoney(getDiceBetReward(diceBetPicks.length))}
                </span>
                <span className="text-[#FCA5A5] font-mono-num">
                  Промах: −{formatMoney(DICE_BET_STAKE)}
                </span>
              </div>
            )}
          </div>
          <div className="relative z-10 flex items-center gap-2 border-t border-white/[0.08] bg-white/[0.03] px-2.5 py-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={diceBetPicks.length === 0 || (me?.balance ?? 0) < DICE_BET_STAKE}
              onClick={() => onPlayDiceBet(diceBetPicks)}
              className={`flex-1 min-w-0 ${primaryBtnSize} rounded-xl bg-[#2E7D63] text-white font-bold hover:bg-[#266B54] disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap truncate`}
            >
              {diceBetPicks.length > 0
                ? isCompact
                  ? `Бросить (+${formatMoney(getDiceBetReward(diceBetPicks.length))})`
                  : `Бросить (+${formatMoney(getDiceBetReward(diceBetPicks.length))})`
                : isCompact
                ? 'Выберите 1–3'
                : 'Выберите 1–3 числа'}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={onSkipDiceBet}
              className={`${primaryBtnSize} rounded-xl bg-[#5A6B80] text-white font-bold hover:bg-[#4A5A6E] transition-colors cursor-pointer whitespace-nowrap shrink-0`}
            >
              Пас
            </motion.button>
          </div>
        </motion.div>
      )}

      {showJailRollCard && me && (
        <motion.div
          key="dock-jail-options"
          data-testid="jail-exit-controls"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto shrink-0 overflow-hidden rounded-2xl border border-white/12 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] lg:text-xs">
            <span className="font-bold text-slate-100">Выход из тюрьмы</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {renderTurnTimerBadge('dark')}
              <span className="font-mono-num text-slate-400">
                Попытка {Math.min(3, (me.jailTurns ?? 0) + 1)}/3
              </span>
            </div>
          </div>
          <div
            data-testid="jail-roll-row"
            className={`flex items-center gap-2 border-t border-white/[0.08] bg-white/[0.03] ${cardFooterPad}`}
          >
            <button
              type="button"
              disabled={me.balance < JAIL_BAIL}
              onClick={onPayJail}
              title={`Заплатить ${formatMoney(JAIL_BAIL)} и сразу выйти из тюрьмы`}
              className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 ${primaryBtnSize} rounded-xl bg-[#8C5A3C] text-white font-bold hover:bg-[#764B31] disabled:opacity-35 shadow-xs transition-colors cursor-pointer whitespace-nowrap truncate`}
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isCompact ? `Выйти ${formatMoney(JAIL_BAIL)}` : `Выйти за ${formatMoney(JAIL_BAIL)}`}
              </span>
            </button>
            {me.jailFreeCards > 0 && (
              <button
                type="button"
                onClick={onUseJailCard}
                title="Использовать карту освобождения из тюрьмы"
                className={`inline-flex items-center justify-center gap-1.5 ${primaryBtnSize} rounded-xl bg-[#2E7D63] text-white font-bold hover:bg-[#266B54] shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0`}
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>По карте</span>
              </button>
            )}
            {renderRollButton(isCompact ? 'Бросить' : 'Бросить кубики', 'flex-1 min-w-0 truncate', false)}
          </div>
        </motion.div>
      )}

      {showOutgoingTradePrompt && outgoingTrade && outgoingTradeMeta && (
        <motion.div
          key={`dock-trade-${outgoingTrade.id}`}
          data-testid="unified-action-card"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto shrink-0 overflow-hidden rounded-2xl border border-white/12 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
        >
          <div className="px-3 py-2.5 space-y-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-xs font-bold text-slate-100 truncate">
                Ожидание ответа: {outgoingTradeMeta.to?.name}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {outgoingTradeMeta.offerParts.join(', ') || '—'} ⇄{' '}
              {outgoingTradeMeta.reqParts.join(', ') || '—'}
            </div>
          </div>
          <div className="border-t border-white/[0.08] bg-white/[0.03] px-2.5 py-2">
            <button
              type="button"
              onClick={() => onRespondTrade(outgoingTrade.id, false)}
              className={`w-full ${primaryBtnSize} rounded-xl bg-[#5A6B80] text-white font-bold hover:bg-[#4A5A6E] transition-colors cursor-pointer`}
            >
              Отменить сделку
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  ) : null;

  const kickVote = room.kickVote;
  const kickTarget = kickVote
    ? room.players.find((p) => p.id === kickVote.targetPlayerId) ?? null
    : null;
  const kickInitiator = kickVote
    ? room.players.find((p) => p.id === kickVote.initiatorPlayerId) ?? null
    : null;
  const kickYesCount = kickVote
    ? kickVote.eligibleVoterIds.filter((id) => kickVote.votes[id] === 'yes').length
    : 0;
  const myKickVote = kickVote ? kickVote.votes[playerId] : undefined;
  const canICastKickVote = Boolean(
    kickVote && kickVote.eligibleVoterIds.includes(playerId) && !myKickVote
  );
  const canICancelKickVote = Boolean(
    kickVote && kickVote.initiatorPlayerId === playerId
  );

  const renderKickVoteBanner = (inTradeLayout = false) => {
    if (!kickVote || !kickTarget) return null;
    return (
      <motion.div
        key={`ctx-kick-${kickVote.id}`}
        data-testid="kick-vote-banner"
        initial={{ opacity: 0, y: -12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.985 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`pointer-events-auto relative overflow-hidden rounded-2xl border border-[#C95B5B]/70 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)] ${
          inTradeLayout ? 'shrink-0 mx-1.5 mt-1.5 lg:mx-2.5 lg:mt-2' : ''
        }`}
      >
        <div className="px-3 py-2.5 flex items-center justify-between gap-2 lg:gap-3">
          <div className="flex items-center gap-2 lg:gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#C95B5B]/20 text-[#FCA5A5]">
              <UserX className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs lg:text-[13.5px] font-extrabold text-slate-100 leading-tight">
                <span className="truncate">Кик: {kickTarget.name}</span>
                <span className="font-mono-num text-[10.5px] lg:text-xs font-bold text-[#FCA5A5] shrink-0">
                  За {kickYesCount}/{kickVote.requiredYes}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] lg:text-xs font-semibold text-slate-400 truncate leading-tight">
                {kickVote.targetPlayerId === playerId
                  ? 'Игроки голосуют за ваше исключение (карточки освободятся)'
                  : myKickVote
                  ? `Ваш голос учтён: ${myKickVote === 'yes' ? 'За кик' : 'Против'}`
                  : `Инициатор: ${kickInitiator?.name ?? 'игрок'} · карточки освободятся`}
              </div>
            </div>
          </div>

          {canICastKickVote ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="kick-vote-yes"
                onClick={() => onCastKickVote('yes')}
                className="h-9 px-3 rounded-xl bg-[#B24A4A] text-white text-xs font-bold hover:bg-[#993E3E] transition-colors cursor-pointer whitespace-nowrap"
              >
                За кик
              </button>
              <button
                type="button"
                data-testid="kick-vote-no"
                onClick={() => onCastKickVote('no')}
                className="h-9 px-3 rounded-xl bg-[#5A6B80] text-white text-xs font-bold hover:bg-[#4A5A6E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Против
              </button>
            </div>
          ) : canICancelKickVote ? (
            <button
              type="button"
              data-testid="kick-vote-cancel"
              onClick={onCancelKickVote}
              className="h-9 px-3 rounded-xl border border-white/10 bg-white/[0.05] text-slate-300 text-xs font-bold hover:bg-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Отменить
            </button>
          ) : null}
        </div>
      </motion.div>
    );
  };

  const hasVisibleContextualBanner = Boolean(kickVote && kickTarget) || hasInlineNotificationBanner;

  // Event notifications (Chance, Chest, Rent, Dice Bet) — seamlessly joined with Roll Dice button when it's your turn
  const contextualBanner = hasVisibleContextualBanner ? (
    <AnimatePresence initial={false}>
      {renderKickVoteBanner(false)}
      {showActiveCard && room.activeCard && activeCardStyle && (
        <motion.div
          key={`ctx-card-${room.activeCard.drawnAt}`}
          data-testid="chance-notification-banner"
          data-tone={activeCardStyle.tone}
          initial={{ opacity: 0, y: -12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.985 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className={`pointer-events-auto shrink-0 relative overflow-hidden rounded-2xl border-2 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)] ${activeCardStyle.borderClass}`}
        >
          <div className={`${cardPad} flex items-start gap-2`}>
            <div
              className={`mt-0.5 flex ${isCompact ? 'h-6 w-6' : 'h-7 w-7'} shrink-0 items-center justify-center rounded-lg ${activeCardStyle.iconBgClass} ${activeCardStyle.iconTextClass}`}
            >
              {room.activeCard.deck === 'chance' ? (
                <Sparkles className="w-3.5 h-3.5 stroke-[2.2]" />
              ) : (
                <Landmark className="w-3.5 h-3.5 stroke-[2.2]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className={`${isCompact ? 'text-[11px]' : 'text-xs lg:text-[13.5px]'} font-extrabold tracking-[-0.01em] text-slate-100 leading-snug`}>
                {activeCardDrawer && activeCardDrawer.id !== playerId
                  ? `${activeCardDrawer.name} · `
                  : ''}
                {room.activeCard.deck === 'chance' ? 'Шанс' : 'Казна'}: {room.activeCard.title}
              </div>
              <div className={`mt-0.5 ${isCompact ? 'text-[10.5px]' : 'text-[11px] lg:text-[12.5px]'} font-semibold text-slate-300 leading-snug`}>
                {room.activeCard.description}
              </div>
            </div>
            <div className="flex items-start gap-1.5 shrink-0">
              {activeCardStyle.signedAmount !== null && activeCardStyle.signedAmount !== 0 && (
                <span
                  className={`mt-0.5 text-xs lg:text-[14px] font-extrabold font-mono-num ${activeCardStyle.amountClass}`}
                >
                  {activeCardStyle.signedAmount > 0
                    ? `+${formatMoney(activeCardStyle.signedAmount)}`
                    : `−${formatMoney(Math.abs(activeCardStyle.signedAmount))}`}
                </span>
              )}
              <button
                type="button"
                aria-label="Скрыть уведомление"
                onClick={() => setDismissedNoticeKey(activeCardKey)}
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {attachRollToNotification && (
            <div className={`border-t border-white/[0.08] bg-white/[0.03] ${cardFooterPad}`}>
              {renderRollButton('Бросить кубики')}
            </div>
          )}
        </motion.div>
      )}

      {showRentReceipt &&
        rentNotice &&
        rentTile &&
        rentOwner &&
        rentPayer &&
        rentNoticeStyle && (
          <motion.div
            key={`ctx-rent-${rentNotice.id}`}
            data-testid="rent-notification-banner"
            data-tone={rentNoticeStyle.tone}
            initial={{ opacity: 0, y: -12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-auto shrink-0 relative overflow-hidden rounded-2xl border-2 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)] ${rentNoticeStyle.borderClass}`}
          >
            <div className={`${cardPad} flex items-center justify-between gap-2`}>
              <div className="flex items-center gap-2 min-w-0">
                <div className="rounded-lg bg-white/[0.06] border border-white/10 p-0.5 shrink-0">
                  <BrandLogo brandId={rentTile.brandId} name={rentTile.name} size={22} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs lg:text-[13.5px] font-extrabold text-slate-100 truncate leading-tight">
                    Аренда: {rentTile.name}
                  </div>
                  <div className="text-[10.5px] lg:text-xs font-semibold text-slate-400 truncate leading-tight mt-0.5">
                    {rentPayer.name} → {rentOwner.name}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`text-xs lg:text-[14px] font-extrabold font-mono-num ${rentNoticeStyle.amountClass}`}
                >
                  {rentNoticeStyle.tone === 'gain'
                    ? `+${formatMoney(rentNotice.amount)}`
                    : rentNoticeStyle.tone === 'loss'
                    ? `−${formatMoney(rentNotice.amount)}`
                    : formatMoney(rentNotice.amount)}
                </span>
                <button
                  type="button"
                  aria-label="Скрыть уведомление"
                  onClick={() => setDismissedNoticeKey(rentNoticeKey)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {attachRollToNotification && !showActiveCard && (
              <div className={`border-t border-white/[0.08] bg-white/[0.03] ${cardFooterPad}`}>
                {renderRollButton('Бросить кубики')}
              </div>
            )}
          </motion.div>
        )}

      {showDiceBetResult && diceBetResult && diceBetPlayer && diceBetStyle && (
        <motion.div
          key={`ctx-dicebet-${diceBetResult.id}`}
          data-testid="dice-bet-notification-banner"
          data-tone={diceBetStyle.tone}
          initial={{ opacity: 0, y: -12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.985 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className={`pointer-events-auto shrink-0 relative overflow-hidden rounded-2xl border-2 bg-[#212733]/95 backdrop-blur-sm shadow-[0_12px_32px_rgba(0,0,0,0.4)] ${diceBetStyle.borderClass}`}
        >
          <div className={`${cardPad} flex items-center justify-between gap-2`}>
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${diceBetStyle.iconBgClass} ${diceBetStyle.iconTextClass}`}
              >
                <Dices className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs lg:text-[13.5px] font-extrabold text-slate-100 truncate leading-tight">
                  {diceBetPlayer.id !== playerId ? `${diceBetPlayer.name} · ` : ''}
                  Джекпот: выпало {diceBetResult.rolled}
                </div>
                <div className="text-[10.5px] lg:text-xs font-semibold text-slate-400 truncate leading-tight mt-0.5">
                  Выбор: [{diceBetResult.picks.join(', ')}] ·{' '}
                  {diceBetResult.won ? 'угадано' : 'промах'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`text-xs lg:text-[14px] font-extrabold font-mono-num ${diceBetStyle.amountClass}`}
              >
                {diceBetResult.delta > 0
                  ? `+${formatMoney(diceBetResult.delta)}`
                  : `−${formatMoney(Math.abs(diceBetResult.delta))}`}
              </span>
              <button
                type="button"
                aria-label="Скрыть уведомление"
                onClick={() => setDismissedNoticeKey(diceBetNoticeKey)}
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {attachRollToNotification && !showActiveCard && !showRentReceipt && (
            <div className={`border-t border-white/[0.08] bg-white/[0.03] ${cardFooterPad}`}>
              {renderRollButton('Бросить кубики')}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  ) : null;

  const activeDiceSkin =
    (
      room.players.find((p) => p.id === (room.lastMove?.playerId ?? currentPlayer?.id)) ??
      currentPlayer
    )?.diceSkin ?? 'classic';

  const incomingTradePartner = incomingTrade
    ? room.players.find((p) => p.id === incomingTrade.fromPlayerId) ?? null
    : null;

  const boardElement = (
    <div
      ref={boardHostRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
    >
      <div
        data-testid="monopoly-board"
        data-board-scale={boardMetrics.scale.toFixed(4)}
        style={{
          width: boardMetrics.boardSizePx,
          height: boardMetrics.boardSizePx,
        }}
        className="relative shrink-0 bg-transparent select-none overflow-hidden"
      >
        {/* Native 1:1 DPI Perimeter Grid (Identical Proportions Everywhere, Zero Transform Blur) */}
        <div
          className="relative grid h-full w-full bg-transparent"
          style={{
            gap: `${boardMetrics.gridGapPx}px`,
            gridTemplateColumns: `${BOARD_CORNER_FR}fr repeat(9, 1fr) ${BOARD_CORNER_FR}fr`,
            gridTemplateRows: `${BOARD_CORNER_FR}fr repeat(9, 1fr) ${BOARD_CORNER_FR}fr`,
          }}
        >
          {/* 40 Perimeter Tiles */}
          {tiles.map((tile) => {
            const isGroupHighlighted =
              !activeTrade &&
              !showIncomingTradeCenter &&
              hoveredGroup !== null &&
              tile.group === hoveredGroup;
            const tradeState = activeTrade
              ? getTileTradeVisualState(
                  room,
                  playerId,
                  activeTrade.partnerId,
                  activeTrade.offerProps,
                  activeTrade.requestProps,
                  tile.index,
                  isTileTradable
                )
              : showIncomingTradeCenter && incomingTrade
              ? getTileTradeVisualState(
                  room,
                  playerId,
                  incomingTrade.fromPlayerId,
                  incomingTrade.requestProperties,
                  incomingTrade.offerProperties,
                  tile.index,
                  isTileTradable
                )
              : null;
            const tradeTargetColor = activeTrade
              ? tradeState === 'selected_offer'
                ? tradePartner?.color ?? '#242F40'
                : tradeState === 'selected_request'
                ? me?.color ?? '#242F40'
                : null
              : showIncomingTradeCenter && incomingTrade
              ? tradeState === 'selected_offer'
                ? incomingTradePartner?.color ?? '#242F40'
                : tradeState === 'selected_request'
                ? me?.color ?? '#242F40'
                : null
              : null;

            return (
              <BoardTile
                key={tile.index}
                tile={tile}
                metrics={boardMetrics}
                property={room.properties[tile.index]}
                owner={ownerByTile[tile.index]}
                displayAmount={getTileDisplayAmount(room, tile.index)}
                startCountdown={tile.index === 0 ? startTileCountdown : null}
                isHighlighted={anim.trailTileIndex === tile.index}
                isSelected={
                  !activeTrade && !showIncomingTradeCenter && selectedTileIndex === tile.index
                }
                isGroupHighlighted={isGroupHighlighted}
                tradeState={tradeState}
                tradeTargetColor={tradeTargetColor}
                onSelect={onSelectTile}
                onHoverGroup={setHoveredGroup}
              />
            );
          })}
        </div>

        {/* Continuous Smoothly Gliding Player Tokens (No Intermediate Stops) */}
        <div className="pointer-events-none absolute inset-0 z-30">
          {room.players
            .filter((p) => !p.bankrupt)
            .map((player) => {
              const displayedTile = anim.positions[player.id] ?? player.position;
              const siblings = playersByTile.get(displayedTile) ?? [player];
              const slotIdx = Math.max(
                0,
                siblings.findIndex((s) => s.id === player.id)
              );
              const playerGlide =
                anim.glide && anim.glide.playerId === player.id ? anim.glide : null;

              // Pre-compute final resting slot at destination tile so glide lands cleanly without snapping
              let endSlot = { slotIndex: slotIdx, siblingCount: siblings.length };
              if (playerGlide) {
                const destOthers = room.players.filter(
                  (other) =>
                    !other.bankrupt &&
                    other.id !== player.id &&
                    (anim.positions[other.id] ?? other.position) === playerGlide.toTile
                );
                const destGroup = [...destOthers, player].sort(
                  (a, b) =>
                    room.players.findIndex((x) => x.id === a.id) -
                    room.players.findIndex((x) => x.id === b.id)
                );
                endSlot = {
                  slotIndex: Math.max(
                    0,
                    destGroup.findIndex((x) => x.id === player.id)
                  ),
                  siblingCount: destGroup.length,
                };
              }

              const restPoint = getTokenTileCenterPx(
                displayedTile,
                boardMetrics.boardSizePx,
                boardMetrics.tileBarPx,
                slotIdx,
                siblings.length
              );
              const isActive = currentPlayer?.id === player.id;

              return (
                <BoardToken
                  key={player.id}
                  player={player}
                  restPoint={restPoint}
                  glide={playerGlide}
                  startSlot={{ slotIndex: slotIdx, siblingCount: siblings.length }}
                  endSlot={endSlot}
                  boardSizePx={boardMetrics.boardSizePx}
                  tileBarPx={boardMetrics.tileBarPx}
                  tokenBoxPx={boardMetrics.tokenBoxPx}
                  tokenIconPx={isActive ? boardMetrics.tokenActivePx : boardMetrics.tokenIdlePx}
                  isActive={isActive}
                />
              );
            })}
        </div>

        {/* Unscaled 1:1 Crisp Center Court Area (Chat, Action Cards, Trade Panel, 3D Dice) */}
        <div
          data-testid="board-center-court"
          className="absolute z-20 bg-transparent overflow-hidden"
          style={{
            top: boardMetrics.centerInsetPx,
            right: boardMetrics.centerInsetPx,
            bottom: boardMetrics.centerInsetPx,
            left: boardMetrics.centerInsetPx,
          }}
        >
          {activeTrade ? (
            <div className="flex h-full w-full flex-col">
              <AnimatePresence initial={false}>{renderKickVoteBanner(true)}</AnimatePresence>
              <div className="min-h-0 flex-1">
                <CenterTradePanel
                  room={room}
                  playerId={playerId}
                  partnerId={activeTrade.partnerId}
                  offerCash={activeTrade.offerCash}
                  requestCash={activeTrade.requestCash}
                  offerProps={activeTrade.offerProps}
                  requestProps={activeTrade.requestProps}
                  boardHint={activeTrade.boardHint}
                  onSelectPartner={activeTrade.onSelectPartner}
                  onChangeOfferCash={activeTrade.onChangeOfferCash}
                  onChangeRequestCash={activeTrade.onChangeRequestCash}
                  onToggleOfferProp={activeTrade.onToggleOfferProp}
                  onToggleRequestProp={activeTrade.onToggleRequestProp}
                  onReset={activeTrade.onReset}
                  onClose={activeTrade.onClose}
                  onPropose={activeTrade.onPropose}
                />
              </div>
            </div>
          ) : showIncomingTradeCenter && incomingTrade ? (
            <div className="flex h-full w-full flex-col">
              <AnimatePresence initial={false}>{renderKickVoteBanner(true)}</AnimatePresence>
              <div className="min-h-0 flex-1">
                <IncomingTradePanel
                  room={room}
                  playerId={playerId}
                  trade={incomingTrade}
                  onRespond={onRespondTrade}
                />
              </div>
            </div>
          ) : (
            <CenterHub
              room={room}
              playerId={playerId}
              recipientId={chatRecipientId}
              onSelectRecipient={onSelectChatRecipient}
              actionSlot={actionSlot}
              actionContext={actionContext}
              contextualBanner={contextualBanner}
              compactMobile={isCompact}
              overlay={
                <DiceDropOverlay
                  values={room.dice}
                  rollKey={anim.diceOverlayKey}
                  rollId={room.lastMove?.id ?? null}
                  isDouble={isDouble && room.lastMove !== null}
                  skin={activeDiceSkin}
                  compact={isCompact}
                />
              }
              onSendChat={onSendChat}
              onOpenPause={onOpenPause}
            />
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {boardElement}

      {/* Bankruptcy Confirmation Warning Dialog */}
      <AnimatePresence>
        {confirmBankruptcyOpen && isMyDebt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setConfirmBankruptcyOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Подтверждение банкротства"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[292px] sm:max-w-[356px] rounded-[16px] sm:rounded-[20px] bg-[#212733] border border-white/12 p-4 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.6)] select-text"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C95B5B]/20 text-[#FCA5A5]">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-100 leading-snug">
                    Объявить банкротство?
                  </h3>
                  <p className="mt-1.5 text-xs font-medium text-slate-400 leading-relaxed">
                    Вы ещё можете продать филиалы, заложить свои активы или предложить обмен, чтобы
                    погасить долг и продолжить игру.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Сумма долга</span>
                  <strong className="font-mono-num text-[#FCA5A5]">
                    {formatMoney(room.pendingDebt?.amount ?? 0)}
                  </strong>
                </div>
                {liquidation && liquidation.estimatedCash > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">
                      Можно выручить ({liquidation.sellableBranches > 0 ? `${liquidation.sellableBranches} фил., ` : ''}
                      {liquidation.mortgageableAssets} акт.)
                    </span>
                    <strong className="font-mono-num text-[#6EE7B7]">
                      +{formatMoney(liquidation.estimatedCash)}
                    </strong>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmBankruptcyOpen(false)}
                  className="flex-1 h-9 rounded-xl bg-slate-100 text-slate-950 text-xs font-bold hover:bg-white transition-colors cursor-pointer"
                >
                  Продолжить
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmBankruptcyOpen(false);
                    onDeclareBankruptcy();
                  }}
                  className="flex-1 h-9 rounded-xl bg-[#B24A4A] text-white text-xs font-bold hover:bg-[#993E3E] transition-colors cursor-pointer"
                >
                  Сдаться
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeftRight, UserX } from 'lucide-react';
import { formatMoney } from '../shared/boardData';
import { RoomState } from '../shared/types';
import { canNominateKick } from '../game/engine';
import { useViewportLayout, useViewportSize } from '../hooks/useIsCompactViewport';
import { computePlayerCardsLayout } from '../utils/playerCardsLayout';
import { TokenIcon } from './TokenIcon';

interface PlayerSidebarProps {
  room: RoomState;
  playerId: string;
  animPositions: Record<string, number>;
  placement?: 'default' | 'portrait-bottom';
  onStartTradeWith: (targetPlayerId: string) => void;
  onNominateKick: (targetPlayerId: string) => void;
}

export function PlayerSidebar({
  room,
  playerId,
  animPositions: _animPositions,
  placement = 'default',
  onStartTradeWith,
  onNominateKick,
}: PlayerSidebarProps) {
  const layout = useViewportLayout();
  const viewport = useViewportSize();
  const [kickConfirmTargetId, setKickConfirmTargetId] = useState<string | null>(null);
  const currentTurnPlayer = room.players[room.currentTurnIndex];
  const me = room.players.find((p) => p.id === playerId) ?? null;
  const kickConfirmTarget = kickConfirmTargetId
    ? room.players.find((p) => p.id === kickConfirmTargetId && !p.bankrupt) ?? null
    : null;

  useEffect(() => {
    if (!kickConfirmTargetId) return;
    if (room.status !== 'playing' || !kickConfirmTarget || room.kickVote) {
      setKickConfirmTargetId(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setKickConfirmTargetId(null);
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [kickConfirmTargetId, kickConfirmTarget, room.status, room.kickVote]);

  const isSidebarLeft = layout.isSidebarLeft;
  const isLandscapeCompact = layout.isLandscapeCompact;
  const cardsLayout = computePlayerCardsLayout(
    room.players.length,
    viewport.width,
    viewport.height,
    isSidebarLeft
  );

  // In portrait mobile with 4+ players, split cards cleanly across top (default) and bottom (portrait-bottom)
  const visiblePlayers = isSidebarLeft
    ? placement === 'portrait-bottom'
      ? []
      : room.players
    : placement === 'portrait-bottom'
    ? room.players.slice(cardsLayout.topCount)
    : room.players.slice(0, cardsLayout.topCount);

  if (visiblePlayers.length === 0) {
    return null;
  }

  const isMobilePortrait = !isSidebarLeft;
  const { density, sidebarColumns } = cardsLayout;
  const isTwoColSidebar = isSidebarLeft && sidebarColumns === 2;
  const isTight = density === 'tight';
  const isCompact = density === 'compact';

  const avatarBoxCls = isTight || isLandscapeCompact
    ? 'h-5 w-5'
    : isCompact
    ? 'h-6 w-6'
    : 'h-8 w-8';
  const tokenSize = isTight || isLandscapeCompact ? 14 : isCompact ? 17 : 22;
  const cardPadCls = isTight || isLandscapeCompact
    ? 'px-1 py-1 gap-0.5'
    : isCompact
    ? 'px-1 py-1.5 gap-0.5'
    : 'px-1.5 py-2 gap-1';
  const nameCls = isTight || isLandscapeCompact
    ? 'text-[9px]'
    : isCompact
    ? 'text-[10px]'
    : 'text-[11px]';
  const balanceCls = isTight || isLandscapeCompact
    ? 'text-[10px]'
    : isCompact
    ? 'text-[11px]'
    : 'text-[13px] mt-0.5';
  const tradeBtnCls = isTight || isLandscapeCompact
    ? 'h-4.5 px-1 text-[8.5px]'
    : isCompact
    ? 'h-5 px-1 text-[9px]'
    : 'h-5.5 px-1.5 text-[9.5px]';
  const showTradeText = !isLandscapeCompact && !(isTwoColSidebar && isTight);

  return (
    <aside
      data-testid={placement === 'portrait-bottom' ? 'player-sidebar-bottom' : 'player-sidebar'}
      data-card-density={density}
      data-sidebar-cols={sidebarColumns}
      className={
        isSidebarLeft
          ? `flex shrink-0 h-full flex-col justify-center ${
              isTwoColSidebar
                ? isLandscapeCompact
                  ? 'w-[144px] max-h-[calc(100dvh-8px)]'
                  : 'w-[196px] max-h-[calc(100vh-20px)]'
                : isLandscapeCompact
                ? 'w-[76px] max-h-[calc(100dvh-8px)]'
                : 'w-[106px] max-h-[calc(100vh-20px)]'
            }`
          : 'flex w-full shrink-0 flex-col'
      }
    >
      {/* Portrait Mobile: Compact proportional top/bottom strips | Left Sidebar: 1 or 2 auto-scaled columns */}
      <div
        data-testid={placement === 'portrait-bottom' ? 'player-rail-bottom' : 'player-rail'}
        className={
          isSidebarLeft
            ? isTwoColSidebar
              ? `grid grid-cols-2 ${isLandscapeCompact ? 'gap-1' : 'gap-1.5'} max-h-full overflow-hidden`
              : `flex flex-col ${isTight || isLandscapeCompact ? 'gap-1' : 'gap-1.5'} max-h-full overflow-hidden`
            : `flex w-full flex-row items-stretch justify-center gap-1 px-1.5 ${
                placement === 'portrait-bottom' ? 'pb-1 pt-0.5' : 'pt-1 pb-0.5'
              } overflow-hidden select-none`
        }
      >
        {visiblePlayers.map((player) => {
          const isTurn = currentTurnPlayer?.id === player.id && room.status === 'playing';
          const isActiveCard = isTurn && !player.bankrupt;
          const isMe = player.id === playerId;
          const isOfflineHuman = !player.isBot && !player.connected && !player.bankrupt;
          const kickCheck =
            !player.bankrupt && !isMe && room.status === 'playing' && !me?.bankrupt
              ? canNominateKick(room, playerId, player.id)
              : null;

          return (
            <div
              key={player.id}
              data-testid={`player-card-${player.id}`}
              data-active-turn={isActiveCard ? 'true' : 'false'}
              style={
                isActiveCard
                  ? {
                      backgroundColor: player.color,
                      borderColor: player.color,
                      boxShadow: `0 4px 12px -6px ${player.color}88`,
                    }
                  : undefined
              }
              className={`relative overflow-hidden border transition-colors ${
                isSidebarLeft
                  ? `w-full ${isTight ? 'rounded-lg' : 'rounded-xl'}`
                  : 'flex-1 min-w-0 max-w-[100px] rounded-lg'
              } ${
                player.bankrupt
                  ? 'bg-[#1B202B] border-white/[0.05] opacity-45'
                  : isActiveCard
                  ? 'text-white'
                  : 'bg-[#212733] border-white/[0.09] text-slate-100'
              }`}
            >
              {/* Slim Bottom Player Color Line (for waiting cards) */}
              {!isActiveCard && (
                <span
                  aria-hidden="true"
                  data-testid={`player-color-line-${player.id}`}
                  className={`pointer-events-none absolute inset-x-0 bottom-0 ${
                    isMobilePortrait || isTight ? 'h-[2px]' : 'h-[3.5px]'
                  }`}
                  style={{
                    background: `linear-gradient(to top, ${player.color} 0%, ${player.color}D8 55%, transparent 100%)`,
                  }}
                />
              )}

              {isMobilePortrait ? (
                /* Compact Proportional 2-Row Card on Portrait Mobile (fits cleanly above/below board) */
                <div className="relative z-10 flex flex-col justify-between gap-0.5 px-1.5 py-1">
                  <div className="flex items-center gap-1 min-w-0">
                    {kickCheck && kickCheck.ok ? (
                      <button
                        type="button"
                        data-testid={`kick-player-${player.id}`}
                        onClick={() => setKickConfirmTargetId(player.id)}
                        title={`Выставить ${player.name} на кик`}
                        aria-label={`Выставить ${player.name} на кик`}
                        className="relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full cursor-pointer"
                        style={{
                          backgroundColor: isActiveCard ? 'rgba(255,255,255,0.22)' : `${player.color}20`,
                        }}
                      >
                        <TokenIcon name={player.name} color={player.color} size={11} />
                      </button>
                    ) : (
                      <div
                        className="relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: isActiveCard ? 'rgba(255,255,255,0.22)' : `${player.color}20`,
                        }}
                      >
                        <TokenIcon name={player.name} color={player.color} size={11} />
                      </div>
                    )}
                    <span
                      className={`min-w-0 flex-1 text-[9.5px] font-bold truncate leading-none ${
                        isActiveCard ? 'text-white' : 'text-slate-100'
                      }`}
                    >
                      {player.name}
                    </span>
                    {(isOfflineHuman || player.inJail) && !player.bankrupt && (
                      <span
                        className={`shrink-0 text-[7.5px] font-semibold leading-none ${
                          isOfflineHuman
                            ? isActiveCard
                              ? 'text-amber-100'
                              : 'text-[#FCD34D]'
                            : isActiveCard
                            ? 'text-rose-100'
                            : 'text-[#FCA5A5]'
                        }`}
                      >
                        {isOfflineHuman ? 'Офл' : 'Тюр'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <motion.div
                      key={player.balance}
                      initial={{ scale: 1.04 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.16 }}
                      className={`text-[10px] font-extrabold font-mono-num leading-none whitespace-nowrap ${
                        isActiveCard
                          ? 'text-white'
                          : player.balance < 0
                          ? 'text-[#FCA5A5]'
                          : 'text-white'
                      }`}
                    >
                      {player.bankrupt ? 'Банкр.' : formatMoney(player.balance)}
                    </motion.div>

                    {!player.bankrupt && !isMe && room.status === 'playing' && (
                      <button
                        type="button"
                        onClick={() => onStartTradeWith(player.id)}
                        title={`Предложить обмен: ${player.name}`}
                        aria-label={`Предложить обмен: ${player.name}`}
                        className={`inline-flex h-4 w-5 shrink-0 items-center justify-center rounded transition-colors cursor-pointer ${
                          isActiveCard
                            ? 'bg-white/22 text-white hover:bg-white/32'
                            : 'bg-white/[0.08] text-slate-300 hover:bg-white/[0.14] hover:text-white'
                        }`}
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Desktop & Landscape Left Sidebar Vertical Card (Auto-scaled by density tier) */
                <div
                  className={`relative z-10 flex h-full flex-col items-center text-center ${cardPadCls}`}
                >
                  {/* Token Avatar Circle (clicking opponent avatar triggers kick nomination) */}
                  {kickCheck && kickCheck.ok ? (
                    <button
                      type="button"
                      data-testid={`kick-player-${player.id}`}
                      onClick={() => setKickConfirmTargetId(player.id)}
                      title={`Выставить ${player.name} на кик`}
                      aria-label={`Выставить ${player.name} на кик`}
                      className={`relative flex shrink-0 items-center justify-center rounded-full cursor-pointer transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B24A4A] ${avatarBoxCls}`}
                      style={{
                        backgroundColor: isActiveCard ? 'rgba(255,255,255,0.22)' : `${player.color}16`,
                        boxShadow: isActiveCard ? 'inset 0 0 0 1.5px rgba(255,255,255,0.55)' : undefined,
                      }}
                    >
                      <TokenIcon name={player.name} color={player.color} size={tokenSize} />
                    </button>
                  ) : (
                    <div
                      className={`relative flex shrink-0 items-center justify-center rounded-full ${avatarBoxCls}`}
                      style={{
                        backgroundColor: isActiveCard ? 'rgba(255,255,255,0.22)' : `${player.color}16`,
                        boxShadow: isActiveCard ? 'inset 0 0 0 1.5px rgba(255,255,255,0.55)' : undefined,
                      }}
                    >
                      <TokenIcon name={player.name} color={player.color} size={tokenSize} />
                    </div>
                  )}

                  {/* Name */}
                  <div
                    className={`w-full font-bold truncate leading-tight ${nameCls} ${
                      isActiveCard ? 'text-white' : 'text-slate-100'
                    }`}
                  >
                    {player.name}
                  </div>

                  {/* Critical Status Only */}
                  {!isTight && (isOfflineHuman || player.inJail) && !player.bankrupt && (
                    <div
                      className={`w-full text-[8.5px] truncate leading-none ${
                        isActiveCard ? 'text-white/85' : 'text-slate-400'
                      }`}
                    >
                      {isOfflineHuman ? (
                        <span className={isActiveCard ? 'text-amber-100 font-semibold' : 'text-[#FCD34D] font-medium'}>
                          Офлайн
                        </span>
                      ) : (
                        <span className={isActiveCard ? 'text-rose-100 font-semibold' : 'text-[#FCA5A5] font-medium'}>
                          Тюрьма
                        </span>
                      )}
                    </div>
                  )}

                  {/* Balance */}
                  <motion.div
                    key={player.balance}
                    initial={{ scale: 1.06 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.18 }}
                    className={`font-extrabold font-mono-num leading-none whitespace-nowrap ${balanceCls} ${
                      isActiveCard
                        ? 'text-white'
                        : player.balance < 0
                        ? 'text-[#FCA5A5]'
                        : 'text-white'
                    }`}
                  >
                    {player.bankrupt ? 'Банкрот' : formatMoney(player.balance)}
                  </motion.div>

                  {/* Opponent Trade Action */}
                  {!player.bankrupt && !isMe && room.status === 'playing' && (
                    <div
                      className={`w-full flex items-center justify-center mt-auto ${
                        isTight ? 'pt-0.5' : 'pt-1 border-t'
                      } ${isActiveCard ? 'border-white/20' : 'border-white/[0.07]'}`}
                    >
                      <button
                        type="button"
                        onClick={() => onStartTradeWith(player.id)}
                        title={`Предложить обмен: ${player.name}`}
                        aria-label={`Предложить обмен: ${player.name}`}
                        className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md font-semibold transition-colors cursor-pointer ${tradeBtnCls} ${
                          isActiveCard
                            ? 'bg-white/20 text-white hover:bg-white/30'
                            : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
                        }`}
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5 shrink-0" />
                        {showTradeText && <span>Обмен</span>}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Kick Nomination Confirmation Modal (mounted once per sidebar instance) */}
      <AnimatePresence>
        {kickConfirmTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setKickConfirmTargetId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`Выставить ${kickConfirmTarget.name} на кик`}
              data-testid="kick-confirm-modal"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[288px] sm:max-w-[348px] rounded-[18px] sm:rounded-[20px] bg-[#212733] border border-white/12 p-4 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C95B5B]/20 text-[#FCA5A5]">
                  <UserX className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-100 leading-snug">
                    Выставить {kickConfirmTarget.name} на кик?
                  </h3>
                  <p className="mt-1.5 text-xs font-medium text-slate-400 leading-relaxed">
                    При исключении игрок выбывает из партии, а все его карточки и филиалы
                    освобождаются и возвращаются в банк.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setKickConfirmTargetId(null)}
                  className="flex-1 h-9 rounded-xl border border-white/10 bg-white/[0.06] text-slate-200 text-xs font-bold hover:bg-white/[0.12] transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  data-testid="confirm-kick-nominate"
                  onClick={() => {
                    const targetId = kickConfirmTarget.id;
                    setKickConfirmTargetId(null);
                    onNominateKick(targetId);
                  }}
                  className="flex-1 h-9 rounded-xl bg-[#B24A4A] text-white text-xs font-bold hover:bg-[#993E3E] transition-colors cursor-pointer"
                >
                  Выставить на кик
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}

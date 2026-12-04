import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useMonopolySocket } from './hooks/useMonopolySocket';
import { TitleScreen } from './components/TitleScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { PlayerSidebar } from './components/PlayerSidebar';
import { ActiveBoardTrade, MonopolyBoard } from './components/MonopolyBoard';
import { PropertyModal } from './components/PropertyModal';
import { PauseModal, VictoryModal } from './components/GameModals';
import { ECONOMY_SCALE, getBoardTiles } from './shared/boardData';
import { isTileTradable } from './game/engine';
import {
  resolveBoardTileTradeAction,
  toggleTradeTileIndex,
} from './utils/tradePreview';
import { soundFx, SoundMode } from './utils/sound';
import { loadSavedPlayerName } from './utils/playerNameStorage';
import {
  computeLeftSidebarBoardSlotPx,
  computeLeftSidebarWidthPx,
  computePlayerCardsLayout,
} from './utils/playerCardsLayout';
import { useViewportLayout, useViewportSize } from './hooks/useIsCompactViewport';

export default function App() {
  const layout = useViewportLayout();
  const viewport = useViewportSize();
  const {
    connected,
    room,
    playerId,
    error,
    clearError,
    anim,
    send,
    createRoom,
    joinRoom,
    leaveRoom,
    updateSettings,
    pauseGame,
    resumeGame,
  } = useMonopolySocket();

  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [tradePartnerId, setTradePartnerId] = useState<string>('');
  const [tradeOfferCash, setTradeOfferCash] = useState(0);
  const [tradeRequestCash, setTradeRequestCash] = useState(0);
  const [tradeOfferProps, setTradeOfferProps] = useState<number[]>([]);
  const [tradeRequestProps, setTradeRequestProps] = useState<number[]>([]);
  const [tradeBoardHint, setTradeBoardHint] = useState<string | null>(null);
  const [chatRecipientId, setChatRecipientId] = useState<string | null>(null);
  const [soundMode, setSoundMode] = useState<SoundMode>(() => soundFx.getMode());
  const autoStartedRef = useRef(false);
  const paused = room?.status === 'playing' && Boolean(room.pause);

  const resetTradeDraft = () => {
    setTradeOfferCash(0);
    setTradeRequestCash(0);
    setTradeOfferProps([]);
    setTradeRequestProps([]);
    setTradeBoardHint(null);
  };

  const closeTrade = () => {
    setTradeOpen(false);
    setTradeBoardHint(null);
  };

  const openTradeWith = (targetId: string, requestedTileIndex: number | null = null) => {
    if (!room || !playerId) return;
    setSelectedTileIndex(null);
    setTradePartnerId(targetId);
    setTradeBoardHint(null);
    setTradeRequestCash(0);
    setTradeOfferProps([]);

    if (
      requestedTileIndex !== null &&
      isTileTradable(room, targetId, requestedTileIndex)
    ) {
      const tiles = getBoardTiles(room.deckId);
      const targetTile = tiles[requestedTileIndex];
      const suggested = targetTile?.price
        ? Math.round(targetTile.price * 1.1)
        : 100 * ECONOMY_SCALE;
      const me = room.players.find((p) => p.id === playerId);
      const myBalance = Math.max(0, me?.balance ?? 0);
      setTradeRequestProps([requestedTileIndex]);
      setTradeOfferCash(Math.min(myBalance, suggested));
    } else {
      setTradeRequestProps([]);
      setTradeOfferCash(0);
    }

    setTradeOpen(true);
  };

  // Support ?autostart=1 for instant solo match entry
  useEffect(() => {
    if (autoStartedRef.current || !connected || room) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autoStartedRef.current = true;
      createRoom(loadSavedPlayerName(), 'default', true);
    }
  }, [connected, room, createRoom]);

  // Keep live center trade draft consistent with evolving room state
  useEffect(() => {
    if (!tradeOpen || !room || !playerId) return;
    if (room.status !== 'playing') {
      setTradeOpen(false);
      return;
    }

    const opponents = room.players.filter((p) => p.id !== playerId && !p.bankrupt);
    if (opponents.length === 0) {
      setTradeOpen(false);
      return;
    }

    if (!opponents.some((o) => o.id === tradePartnerId)) {
      setTradePartnerId(opponents[0].id);
      setTradeRequestProps([]);
      setTradeRequestCash(0);
      return;
    }

    setTradeOfferProps((prev) => {
      const next = prev.filter((idx) => isTileTradable(room, playerId, idx));
      return next.length === prev.length ? prev : next;
    });

    setTradeRequestProps((prev) => {
      const next = prev.filter((idx) => isTileTradable(room, tradePartnerId, idx));
      return next.length === prev.length ? prev : next;
    });
  }, [tradeOpen, room, playerId, tradePartnerId]);

  // Warn before accidentally closing or refreshing tab during an active match
  useEffect(() => {
    if (room?.status !== 'playing') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [room?.status]);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    if (!room) {
      document.body.dataset.state = 'title';
    } else if (room.status === 'lobby') {
      document.body.dataset.state = 'title';
    } else if (room.status === 'finished') {
      document.body.dataset.state = 'gameover';
    } else if (paused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [room, paused]);

  // Keyboard shortcuts (Space to roll/end turn, Escape/P to pause, M to cycle sound mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable) return;

      if (!room) {
        if ((e.key === 'Enter' || e.key === ' ') && connected) {
          e.preventDefault();
          createRoom(loadSavedPlayerName(), 'default', true);
        }
        return;
      }

      if (room.status !== 'playing') return;

      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        e.preventDefault();
        if (paused) {
          resumeGame();
        } else if (selectedTileIndex !== null) {
          setSelectedTileIndex(null);
        } else if (tradeOpen) {
          closeTrade();
        } else {
          pauseGame();
        }
        return;
      }

      if (e.key.toLowerCase() === 'p' && !tradeOpen) {
        e.preventDefault();
        if (paused) {
          resumeGame();
        } else {
          pauseGame();
        }
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setSoundMode(soundFx.cycleMode());
        return;
      }

      if (e.key === ' ' && !paused && !tradeOpen && selectedTileIndex === null) {
        const current = room.players[room.currentTurnIndex];
        if (
          current?.id === playerId &&
          !anim.isDiceRolling &&
          !anim.hoppingPlayerId &&
          !anim.isMoveInProgress
        ) {
          if (room.turnPhase === 'awaiting_roll') {
            e.preventDefault();
            send({ type: 'game:roll' });
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    room,
    playerId,
    connected,
    paused,
    tradeOpen,
    selectedTileIndex,
    anim.isDiceRolling,
    anim.hoppingPlayerId,
    anim.isMoveInProgress,
    createRoom,
    pauseGame,
    resumeGame,
    send,
  ]);

  const handleCycleSoundMode = () => {
    setSoundMode(soundFx.cycleMode());
  };

  const handleLeave = () => {
    setSelectedTileIndex(null);
    setTradeOpen(false);
    resetTradeDraft();
    setChatRecipientId(null);
    leaveRoom();
  };

  const handleSelectBoardTile = (tileIndex: number) => {
    if (!room || !playerId) return;
    if (tradeOpen) {
      const action = resolveBoardTileTradeAction(
        room,
        playerId,
        tradePartnerId,
        tileIndex,
        isTileTradable
      );
      if (action.kind === 'toggle_offer') {
        setTradeOfferProps((prev) => toggleTradeTileIndex(prev, tileIndex));
        setTradeBoardHint(null);
      } else if (action.kind === 'toggle_request') {
        setTradeRequestProps((prev) => toggleTradeTileIndex(prev, tileIndex));
        setTradeBoardHint(null);
      } else if (action.kind === 'locked_branches') {
        setTradeBoardHint('Нельзя передать актив — сначала продайте филиалы в этом секторе');
      }
      return;
    }
    setSelectedTileIndex(tileIndex);
  };

  const activeTrade: ActiveBoardTrade | null = useMemo(() => {
    if (!tradeOpen || !room || !playerId || !tradePartnerId) return null;
    const me = room.players.find((p) => p.id === playerId);
    const partner = room.players.find((p) => p.id === tradePartnerId);
    return {
      partnerId: tradePartnerId,
      offerCash: tradeOfferCash,
      requestCash: tradeRequestCash,
      offerProps: tradeOfferProps,
      requestProps: tradeRequestProps,
      boardHint: tradeBoardHint,
      onSelectPartner: (nextPartnerId: string) => {
        setTradePartnerId(nextPartnerId);
        setTradeRequestProps([]);
        setTradeRequestCash(0);
        setTradeBoardHint(null);
      },
      onChangeOfferCash: setTradeOfferCash,
      onChangeRequestCash: setTradeRequestCash,
      onToggleOfferProp: (idx: number) => {
        setTradeOfferProps((prev) => toggleTradeTileIndex(prev, idx));
        setTradeBoardHint(null);
      },
      onToggleRequestProp: (idx: number) => {
        setTradeRequestProps((prev) => toggleTradeTileIndex(prev, idx));
        setTradeBoardHint(null);
      },
      onReset: resetTradeDraft,
      onClose: closeTrade,
      onPropose: () => {
        const safeOfferCash = Math.min(Math.max(0, me?.balance ?? 0), tradeOfferCash);
        const safeRequestCash = Math.min(Math.max(0, partner?.balance ?? 0), tradeRequestCash);
        if (
          safeOfferCash === 0 &&
          safeRequestCash === 0 &&
          tradeOfferProps.length === 0 &&
          tradeRequestProps.length === 0
        ) {
          return;
        }
        send({
          type: 'trade:propose',
          toPlayerId: tradePartnerId,
          offerCash: safeOfferCash,
          requestCash: safeRequestCash,
          offerProperties: tradeOfferProps,
          requestProperties: tradeRequestProps,
        });
        setTradeOpen(false);
        resetTradeDraft();
      },
    };
  }, [
    tradeOpen,
    room,
    playerId,
    tradePartnerId,
    tradeOfferCash,
    tradeRequestCash,
    tradeOfferProps,
    tradeRequestProps,
    tradeBoardHint,
    send,
  ]);

  if (!room || !playerId) {
    return (
      <TitleScreen
        connected={connected}
        error={error}
        onCreateRoom={createRoom}
        onJoinRoom={joinRoom}
      />
    );
  }

  const reconnectingBanner = (
    <AnimatePresence>
      {room && !connected && (
        <motion.div
          role="status"
          aria-live="polite"
          data-testid="reconnecting-banner"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="fixed top-2.5 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#212733]/95 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-amber-200 shadow-[0_10px_28px_rgba(0,0,0,0.45)] pointer-events-none"
        >
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          <span>Переподключение…</span>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (room.status === 'lobby') {
    return (
      <>
        {reconnectingBanner}
        <LobbyScreen
          room={room}
          playerId={playerId}
          onAddBot={() => send({ type: 'room:add_bot' })}
          onRemoveBot={(botId) => send({ type: 'room:remove_bot', botId })}
          onUpdateSettings={updateSettings}
          onStartGame={() => send({ type: 'game:start' })}
          onLeaveRoom={handleLeave}
          onSendChat={(text) => send({ type: 'chat:send', text })}
        />
      </>
    );
  }

  const isHost = room.hostId === playerId;
  const sidebarCardsLayout = computePlayerCardsLayout(
    room.players.length,
    viewport.width,
    viewport.height,
    layout.isSidebarLeft
  );
  const leftSidebarBoardSlotPx = layout.isSidebarLeft
    ? computeLeftSidebarBoardSlotPx(
        viewport.width,
        viewport.height,
        computeLeftSidebarWidthPx(sidebarCardsLayout.sidebarColumns, layout.isLandscapeCompact),
        layout.isLandscapeCompact
      )
    : null;

  const portraitBoardSlotPx = !layout.isSidebarLeft
    ? Math.floor(
        Math.min(
          viewport.width,
          Math.max(250, viewport.height - (sidebarCardsLayout.isSplitPortrait ? 108 : 60))
        )
      )
    : null;

  return (
    <div
      data-layout-mode={layout.mode}
      className={
        layout.isSidebarLeft
          ? `relative flex flex-row h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#181C24] ${
              layout.isLandscapeCompact
                ? 'gap-1.5 p-1 pl-[max(4px,env(safe-area-inset-left))] pr-[max(4px,env(safe-area-inset-right))]'
                : 'gap-3 p-2.5'
            }`
          : 'relative flex flex-col h-[100dvh] w-screen items-center justify-center gap-2 overflow-hidden bg-[#181C24] p-0 pt-[max(4px,env(safe-area-inset-top))] pb-[max(4px,env(safe-area-inset-bottom))]'
      }
    >
      <PlayerSidebar
        room={room}
        playerId={playerId}
        animPositions={anim.positions}
        onStartTradeWith={(targetId) => openTradeWith(targetId, null)}
        onNominateKick={(targetPlayerId) =>
          send({ type: 'game:kick_nominate', targetPlayerId })
        }
      />

      <main
        style={
          leftSidebarBoardSlotPx !== null
            ? { width: leftSidebarBoardSlotPx, height: leftSidebarBoardSlotPx }
            : portraitBoardSlotPx !== null
            ? { width: portraitBoardSlotPx, height: portraitBoardSlotPx }
            : undefined
        }
        className={
          layout.isSidebarLeft
            ? 'relative flex shrink-0 min-h-0 min-w-0 items-center justify-center overflow-hidden'
            : 'relative flex shrink-0 min-h-0 min-w-0 items-center justify-center overflow-hidden'
        }
      >
        <MonopolyBoard
          room={room}
          playerId={playerId}
          anim={anim}
          selectedTileIndex={selectedTileIndex}
          activeTrade={activeTrade}
          chatRecipientId={chatRecipientId}
          onSelectChatRecipient={setChatRecipientId}
          onSelectTile={handleSelectBoardTile}
          onRoll={() => send({ type: 'game:roll' })}
          onBuy={() => send({ type: 'game:buy' })}
          onStartAuction={() => send({ type: 'game:start_auction' })}
          onAuctionBid={(amount) => send({ type: 'game:auction_bid', amount })}
          onAuctionPass={() => send({ type: 'game:auction_pass' })}
          onPlayDiceBet={(picks) => send({ type: 'game:dice_bet_play', picks })}
          onSkipDiceBet={() => send({ type: 'game:dice_bet_skip' })}
          onPayJail={() => send({ type: 'game:pay_jail' })}
          onUseJailCard={() => send({ type: 'game:use_jail_card' })}
          onPayDebt={() => send({ type: 'game:pay_debt' })}
          onDeclareBankruptcy={() => send({ type: 'game:declare_bankruptcy' })}
          onCastKickVote={(vote) => send({ type: 'game:kick_vote', vote })}
          onCancelKickVote={() => send({ type: 'game:kick_cancel' })}
          onSendChat={(text, recipientId) =>
            send({ type: 'chat:send', text, recipientId: recipientId ?? null })
          }
          onRespondTrade={(tradeId, accept) =>
            send({ type: 'trade:respond', tradeId, accept })
          }
          onOpenPause={pauseGame}
        />

        {reconnectingBanner}

        <AnimatePresence>
          {error && (
            <motion.button
              type="button"
              onClick={clearError}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-xl bg-[#242F40] text-white px-4 py-2.5 text-xs font-semibold shadow-lg cursor-pointer"
            >
              {error}
            </motion.button>
          )}
        </AnimatePresence>
      </main>

      {!layout.isSidebarLeft && (
        <PlayerSidebar
          room={room}
          playerId={playerId}
          animPositions={anim.positions}
          placement="portrait-bottom"
          onStartTradeWith={(targetId) => openTradeWith(targetId, null)}
          onNominateKick={(targetPlayerId) =>
            send({ type: 'game:kick_nominate', targetPlayerId })
          }
        />
      )}

      <PropertyModal
        room={room}
        playerId={playerId}
        tileIndex={selectedTileIndex}
        soundMode={soundMode}
        onCycleSoundMode={handleCycleSoundMode}
        onClose={() => setSelectedTileIndex(null)}
        onBuildHouse={(tileIndex) => send({ type: 'game:build_house', tileIndex })}
        onSellHouse={(tileIndex) => send({ type: 'game:sell_house', tileIndex })}
        onMortgage={(tileIndex) => send({ type: 'game:mortgage', tileIndex })}
        onUnmortgage={(tileIndex) => send({ type: 'game:unmortgage', tileIndex })}
        onBuyCurrent={() => send({ type: 'game:buy' })}
        onStartAuction={() => send({ type: 'game:start_auction' })}
        onOpenPause={() => {
          setSelectedTileIndex(null);
          pauseGame();
        }}
      />

      {/* Pause & Rules Modal */}
      <PauseModal
        open={paused}
        isHost={isHost}
        pausedByName={room.pause?.pausedByName ?? null}
        onResume={resumeGame}
        onRestart={() => send({ type: 'game:restart' })}
        onLeave={handleLeave}
      />

      {/* Victory Snapshot Modal */}
      <VictoryModal
        snapshot={room.status === 'finished' ? room.finishedSnapshot : null}
        isHost={isHost}
        onPlayAgain={() => send({ type: 'game:restart' })}
        onLeave={handleLeave}
      />
    </div>
  );
}

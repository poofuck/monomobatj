import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChatMessage,
  ClientMessage,
  DeckId,
  RoomSettings,
  RoomState,
  ServerMessage,
  TokenShape,
} from '../shared/types';
import { soundFx } from '../utils/sound';
import {
  computeMoveAnimationTiming,
  planTransitionSoundEvents,
} from '../utils/soundTiming';

const SESSION_KEY = 'monopoly_session_id';
const ROOM_KEY = 'monopoly_last_room';

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ssr_session';
  const existing = window.sessionStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const fresh = `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  window.sessionStorage.setItem(SESSION_KEY, fresh);
  return fresh;
}

export interface ActiveTokenGlide {
  id: string;
  playerId: string;
  fromTile: number;
  toTile: number;
  steps: number;
  backward: boolean;
  startAtMs: number;
  durationMs: number;
}

export interface AnimatedPositions {
  /** Displayed resting tile index per playerId */
  positions: Record<string, number>;
  /** Active continuous perimeter glide for the currently moving token, if any */
  glide: ActiveTokenGlide | null;
  /** Currently moving playerId, if any */
  hoppingPlayerId: string | null;
  /** Highlighted landed tile index (only set on arrival, never flashing per intermediate tile) */
  trailTileIndex: number | null;
  /** Trigger key for dice animation */
  rollAnimKey: number;
  /** Active overlay key that automatically clears after the 3D dice drop finishes */
  diceOverlayKey: number;
  isDiceRolling: boolean;
  /** True across the entire dice + leg 1 + pause + leg 2 animation lifecycle */
  isMoveInProgress: boolean;
  /** True once pawn has arrived at the Chance/Chest tile so the card banner can appear cleanly */
  cardRevealed: boolean;
}

export function useMonopolySocket() {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [anim, setAnim] = useState<AnimatedPositions>({
    positions: {},
    glide: null,
    hoppingPlayerId: null,
    trailTileIndex: null,
    rollAnimKey: 0,
    diceOverlayKey: 0,
    isDiceRolling: false,
    isMoveInProgress: false,
    cardRevealed: true,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingQueueRef = useRef<ClientMessage[]>([]);
  const prevRoomRef = useRef<RoomState | null>(null);
  const lastMoveIdRef = useRef<string | null>(null);
  const lastCardAtRef = useRef<number | null>(null);
  const seenDeltaIdsRef = useRef<Set<string>>(new Set());
  const hopTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const sessionIdRef = useRef<string>(getOrCreateSessionId());
  const initialSavedRoom =
    typeof window !== 'undefined' ? window.sessionStorage.getItem(ROOM_KEY) : null;
  const activeRoomCodeRef = useRef<string | null>(initialSavedRoom);
  const silentAutoReconnectRef = useRef<boolean>(Boolean(initialSavedRoom));

  const clearHopTimers = useCallback(() => {
    for (const t of hopTimersRef.current) clearTimeout(t);
    hopTimersRef.current = [];
  }, []);

  const clearSoundTimers = useCallback(() => {
    soundFx.clearQueue();
  }, []);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    } else {
      pendingQueueRef.current.push(msg);
    }
  }, []);

  /** Runs dice + continuous perimeter glide animation (supporting two-leg Chance/Chest pauses) */
  const runMoveAnimation = useCallback(
    (
      state: RoomState,
      prevState: RoomState | null
    ): { landingDelayMs: number; cardFlipPlayedEarly: boolean } => {
      const move = state.lastMove;
      if (!move || move.id === lastMoveIdRef.current) {
        setAnim((prev) => {
          const nextPos: Record<string, number> = { ...prev.positions };
          let changed = false;
          for (const p of state.players) {
            if (prev.hoppingPlayerId !== p.id && nextPos[p.id] !== p.position) {
              nextPos[p.id] = p.position;
              changed = true;
            }
          }
          return changed ? { ...prev, positions: nextPos } : prev;
        });
        return { landingDelayMs: 0, cardFlipPlayedEarly: false };
      }

      lastMoveIdRef.current = move.id;
      clearHopTimers();

      // Sync all other players immediately
      const basePositions: Record<string, number> = {};
      for (const p of state.players) {
        basePositions[p.id] = p.id === move.playerId ? move.from : p.position;
      }

      const prevMover = prevState?.players.find((p) => p.id === move.playerId);
      const nextMover = state.players.find((p) => p.id === move.playerId);
      const sentToJailTeleport = Boolean(
        move.isTeleport &&
          typeof move.viaTileIndex !== 'number' &&
          nextMover?.inJail &&
          !prevMover?.inJail
      );
      const timing = computeMoveAnimationTiming(move, sentToJailTeleport);
      const hasFreshCard = Boolean(
        state.activeCard && state.activeCard.drawnAt !== lastCardAtRef.current
      );

      // Two-leg move: roll -> continuous glide to Chance/Chest/Go-to-Jail -> reveal card & pause -> secondary move
      if (timing.hasViaLeg && typeof move.viaTileIndex === 'number') {
        const viaTile = move.viaTileIndex;
        const leg1DurationMs = Math.max(280, timing.leg1Steps * timing.leg1StepMs);
        const leg1ArrivalMs = timing.diceSettleMs + leg1DurationMs;
        soundFx.playDiceRoll();
        setAnim((prev) => ({
          positions: basePositions,
          glide: null,
          hoppingPlayerId: move.playerId,
          trailTileIndex: null,
          rollAnimKey: prev.rollAnimKey + 1,
          diceOverlayKey: prev.rollAnimKey + 1,
          isDiceRolling: true,
          isMoveInProgress: true,
          cardRevealed: false,
        }));

        const clearOverlayTimer = setTimeout(() => {
          setAnim((prev) => ({ ...prev, diceOverlayKey: 0 }));
        }, 1800);
        hopTimersRef.current.push(clearOverlayTimer);

        // Start Leg 1 continuous glide right after dice settle
        const startLeg1Timer = setTimeout(() => {
          setAnim((prev) => ({
            ...prev,
            isDiceRolling: false,
            glide: {
              id: `${move.id}-leg1`,
              playerId: move.playerId,
              fromTile: move.from,
              toTile: viaTile,
              steps: timing.leg1Steps,
              backward: false,
              startAtMs: performance.now(),
              durationMs: leg1DurationMs,
            },
          }));
        }, timing.diceSettleMs);
        hopTimersRef.current.push(startLeg1Timer);

        // Soft audio pass ticks during Leg 1 (without touching React position state)
        for (let s = 1; s <= timing.leg1Steps; s += 1) {
          if (timing.leg1Steps <= 12 || s % 3 === 0 || s === timing.leg1Steps) {
            const t = setTimeout(() => {
              soundFx.playStepHop(s);
            }, timing.diceSettleMs + Math.round(((s - 0.5) / timing.leg1Steps) * leg1DurationMs));
            hopTimersRef.current.push(t);
          }
        }

        // Arrival at viaTile: settle cleanly, reveal Chance/Chest banner, and flip card sound
        const pauseArrivalTimer = setTimeout(() => {
          if (hasFreshCard) {
            soundFx.scheduleSequence(0, [{ cue: 'card_flip', stage: 'action', volume: 1 }]);
          }
          setAnim((prev) => ({
            ...prev,
            positions: { ...prev.positions, [move.playerId]: viaTile },
            glide: null,
            hoppingPlayerId: null,
            trailTileIndex: viaTile,
            cardRevealed: true,
          }));
        }, leg1ArrivalMs);
        hopTimersRef.current.push(pauseArrivalTimer);

        const leg2StartMs = leg1ArrivalMs + timing.cardPauseMs;
        let finalLandingMs = timing.landingMs;
        if (timing.leg2IsTeleport) {
          const jumpTimer = setTimeout(() => {
            setAnim((prev) => ({
              ...prev,
              positions: { ...prev.positions, [move.playerId]: move.to },
              glide: null,
              hoppingPlayerId: null,
              trailTileIndex: move.to,
              cardRevealed: true,
            }));
          }, leg2StartMs);
          hopTimersRef.current.push(jumpTimer);
          finalLandingMs = leg2StartMs + 220;
        } else if (timing.leg2Steps > 0) {
          const leg2DurationMs = Math.max(280, timing.leg2Steps * timing.leg2StepMs);
          const startLeg2Timer = setTimeout(() => {
            setAnim((prev) => ({
              ...prev,
              hoppingPlayerId: move.playerId,
              trailTileIndex: null,
              cardRevealed: true,
              glide: {
                id: `${move.id}-leg2`,
                playerId: move.playerId,
                fromTile: viaTile,
                toTile: move.to,
                steps: timing.leg2Steps,
                backward: timing.leg2Backward,
                startAtMs: performance.now(),
                durationMs: leg2DurationMs,
              },
            }));
          }, leg2StartMs);
          hopTimersRef.current.push(startLeg2Timer);

          for (let s = 1; s <= timing.leg2Steps; s += 1) {
            if (timing.leg2Steps <= 12 || s % 3 === 0 || s === timing.leg2Steps) {
              const t = setTimeout(() => {
                soundFx.playStepHop(s);
              }, leg2StartMs + Math.round(((s - 0.5) / timing.leg2Steps) * leg2DurationMs));
              hopTimersRef.current.push(t);
            }
          }

          finalLandingMs = leg2StartMs + leg2DurationMs;
          const leg2ArriveTimer = setTimeout(() => {
            setAnim((prev) => ({
              ...prev,
              positions: { ...prev.positions, [move.playerId]: move.to },
              glide: null,
              trailTileIndex: move.to,
              cardRevealed: true,
            }));
          }, finalLandingMs);
          hopTimersRef.current.push(leg2ArriveTimer);
        }

        const finishTimer = setTimeout(() => {
          setAnim((prev) => ({
            ...prev,
            positions: { ...prev.positions, [move.playerId]: move.to },
            glide: null,
            hoppingPlayerId: null,
            trailTileIndex: null,
            isMoveInProgress: false,
            cardRevealed: true,
          }));
        }, Math.max(timing.totalVisualMs, finalLandingMs + 220));
        hopTimersRef.current.push(finishTimer);

        return { landingDelayMs: finalLandingMs, cardFlipPlayedEarly: hasFreshCard };
      }

      if (move.isTeleport) {
        if (!sentToJailTeleport) {
          soundFx.playDiceRoll();
        } else {
          soundFx.clearQueue();
        }
        setAnim((prev) => ({
          ...prev,
          positions: { ...basePositions, [move.playerId]: move.to },
          glide: null,
          hoppingPlayerId: null,
          trailTileIndex: move.to,
          rollAnimKey: sentToJailTeleport ? prev.rollAnimKey : prev.rollAnimKey + 1,
          diceOverlayKey: sentToJailTeleport ? 0 : prev.rollAnimKey + 1,
          isDiceRolling: !sentToJailTeleport,
          isMoveInProgress: true,
          cardRevealed: true,
        }));
        if (!sentToJailTeleport) {
          const clearOverlay = setTimeout(() => {
            setAnim((prev) => ({ ...prev, diceOverlayKey: 0 }));
          }, 1800);
          hopTimersRef.current.push(clearOverlay);
        }
        const stopDice = setTimeout(() => {
          setAnim((prev) => ({ ...prev, isDiceRolling: false }));
        }, timing.diceSettleMs || 200);
        const clearTrail = setTimeout(() => {
          setAnim((prev) => ({ ...prev, trailTileIndex: null, isMoveInProgress: false }));
        }, timing.totalVisualMs);
        hopTimersRef.current.push(stopDice, clearTrail);
        return { landingDelayMs: timing.landingMs, cardFlipPlayedEarly: false };
      }

      // Single-leg move: tumble dice (~540ms), then ONE continuous smooth glide to destination
      const glideDurationMs = Math.max(320, timing.steps * timing.stepMs);
      const arrivalMs = timing.diceSettleMs + glideDurationMs;
      soundFx.playDiceRoll();
      setAnim((prev) => ({
        positions: basePositions,
        glide: null,
        hoppingPlayerId: move.playerId,
        trailTileIndex: null,
        rollAnimKey: prev.rollAnimKey + 1,
        diceOverlayKey: prev.rollAnimKey + 1,
        isDiceRolling: true,
        isMoveInProgress: true,
        cardRevealed: false,
      }));

      const clearOverlayTimer = setTimeout(() => {
        setAnim((prev) => ({ ...prev, diceOverlayKey: 0 }));
      }, 1800);
      hopTimersRef.current.push(clearOverlayTimer);

      const startGlideTimer = setTimeout(() => {
        setAnim((prev) => ({
          ...prev,
          isDiceRolling: false,
          glide: {
            id: `${move.id}-single`,
            playerId: move.playerId,
            fromTile: move.from,
            toTile: move.to,
            steps: timing.steps,
            backward: false,
            startAtMs: performance.now(),
            durationMs: glideDurationMs,
          },
        }));
      }, timing.diceSettleMs);
      hopTimersRef.current.push(startGlideTimer);

      // Soft rhythmic audio ticks while gliding without any intermediate React stops
      for (let s = 1; s <= timing.steps; s += 1) {
        if (timing.steps <= 12 || s % 3 === 0 || s === timing.steps) {
          const t = setTimeout(() => {
            soundFx.playStepHop(s);
          }, timing.diceSettleMs + Math.round(((s - 0.5) / timing.steps) * glideDurationMs));
          hopTimersRef.current.push(t);
        }
      }

      const arriveTimer = setTimeout(() => {
        setAnim((prev) => ({
          ...prev,
          positions: { ...prev.positions, [move.playerId]: move.to },
          glide: null,
          trailTileIndex: move.to,
          cardRevealed: true,
        }));
      }, arrivalMs);
      hopTimersRef.current.push(arriveTimer);

      const finishTimer = setTimeout(() => {
        setAnim((prev) => ({
          ...prev,
          positions: { ...prev.positions, [move.playerId]: move.to },
          glide: null,
          hoppingPlayerId: null,
          trailTileIndex: null,
          isMoveInProgress: false,
          cardRevealed: true,
        }));
      }, Math.max(timing.totalVisualMs, arrivalMs + 220));
      hopTimersRef.current.push(finishTimer);
      return { landingDelayMs: arrivalMs, cardFlipPlayedEarly: false };
    },
    [clearHopTimers]
  );

  /**
   * Delegates state-transition audio planning to the pure deterministic
   * sequencer (`planTransitionSoundEvents`) so every event chain plays in
   * strict chronological order: action -> banknote payout -> cash register ->
   * outcome -> notification.
   */
  const playTransitionSounds = useCallback(
    (
      prev: RoomState,
      next: RoomState,
      myPlayerId: string,
      landingDelayMs: number,
      cardFlipPlayedEarly = false
    ) => {
      const freshDeltas = next.recentDeltas.filter((d) => !seenDeltaIdsRef.current.has(d.id));
      for (const d of freshDeltas) {
        seenDeltaIdsRef.current.add(d.id);
      }
      if (seenDeltaIdsRef.current.size > 200) {
        seenDeltaIdsRef.current = new Set(next.recentDeltas.map((d) => d.id));
      }

      const plan = planTransitionSoundEvents(
        prev,
        next,
        myPlayerId,
        freshDeltas,
        lastCardAtRef.current
      );
      lastCardAtRef.current = plan.consumedCardAt;

      const cuesToPlay = cardFlipPlayedEarly
        ? plan.cues.filter((c) => c.cue !== 'card_flip')
        : plan.cues;

      if (cuesToPlay.length === 0) return;

      const isEndState = cuesToPlay.length === 1 && cuesToPlay[0].cue === 'victory';
      const startAt = isEndState
        ? Math.min(landingDelayMs, 380)
        : landingDelayMs > 0
        ? landingDelayMs + 75
        : 0;

      soundFx.scheduleSequence(startAt, cuesToPlay);
    },
    []
  );

  useEffect(() => {
    let unmounted = false;

    function connect() {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        setConnected(true);
        // Flush any queued messages
        const queue = pendingQueueRef.current.splice(0);
        for (const msg of queue) {
          ws.send(JSON.stringify(msg));
        }
        // Reconnect to active room if connection dropped
        const savedCode = activeRoomCodeRef.current;
        if (savedCode) {
          ws.send(
            JSON.stringify({
              type: 'room:reconnect',
              roomCode: savedCode,
              sessionId: sessionIdRef.current,
            } satisfies ClientMessage)
          );
        }
      };

      ws.onmessage = (event) => {
        if (unmounted) return;
        let data: ServerMessage;
        try {
          data = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }

        if (data.type === 'error') {
          const isStaleSessionError =
            data.message === 'Предыдущая сессия завершена.' ||
            data.message === 'Игрок не найден в комнате.';
          if (isStaleSessionError) {
            activeRoomCodeRef.current = null;
            window.sessionStorage.removeItem(ROOM_KEY);
            if (silentAutoReconnectRef.current && !prevRoomRef.current) {
              silentAutoReconnectRef.current = false;
              return;
            }
          }
          silentAutoReconnectRef.current = false;
          setError(data.message);
          soundFx.playError();
          return;
        }

        if (data.type === 'chat:message') {
          const incoming: ChatMessage = data.message;
          if (incoming.senderId !== sessionIdRef.current) {
            soundFx.playChatPing(Boolean(incoming.recipientId));
          }
          setRoom((prev) => {
            if (!prev) return prev;
            if (prev.chat.some((m) => m.id === incoming.id)) return prev;
            return { ...prev, chat: [...prev.chat, incoming].slice(-120) };
          });
          return;
        }

        if (data.type === 'room:state') {
          const next = data.state;
          const prev = prevRoomRef.current;
          silentAutoReconnectRef.current = false;
          activeRoomCodeRef.current = next.code;
          window.sessionStorage.setItem(ROOM_KEY, next.code);
          setPlayerId(data.playerId);
          setRoom(next);

          if (!prev || prev.code !== next.code) {
            // Initial hydration: record current state without firing historical sounds
            prevRoomRef.current = next;
            lastCardAtRef.current = next.activeCard?.drawnAt ?? null;
            seenDeltaIdsRef.current = new Set(next.recentDeltas.map((d) => d.id));
            runMoveAnimation(next, null);
            return;
          }

          const { landingDelayMs, cardFlipPlayedEarly } = runMoveAnimation(next, prev);
          playTransitionSounds(prev, next, data.playerId, landingDelayMs, cardFlipPlayedEarly);
          prevRoomRef.current = next;
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnected(false);
        reconnectTimerRef.current = setTimeout(connect, 1200);
      };
    }

    connect();

    return () => {
      unmounted = true;
      clearHopTimers();
      clearSoundTimers();
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [clearHopTimers, clearSoundTimers, playTransitionSounds, runMoveAnimation]);

  // Clear error toast automatically
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(t);
  }, [error]);

  const createRoomAction = useCallback(
    (playerName: string, deckId: DeckId, quickSolo = false) => {
      setError(null);
      send({
        type: 'room:create',
        playerName,
        deckId,
        sessionId: sessionIdRef.current,
        quickSolo,
      });
    },
    [send]
  );

  const joinRoomAction = useCallback(
    (roomCode: string, playerName: string) => {
      setError(null);
      send({
        type: 'room:join',
        roomCode: roomCode.toUpperCase().trim(),
        playerName,
        sessionId: sessionIdRef.current,
      });
    },
    [send]
  );

  const leaveRoomAction = useCallback(() => {
    send({ type: 'room:leave' });
    activeRoomCodeRef.current = null;
    prevRoomRef.current = null;
    lastMoveIdRef.current = null;
    lastCardAtRef.current = null;
    seenDeltaIdsRef.current.clear();
    window.sessionStorage.removeItem(ROOM_KEY);
    clearHopTimers();
    clearSoundTimers();
    setAnim({
      positions: {},
      glide: null,
      hoppingPlayerId: null,
      trailTileIndex: null,
      rollAnimKey: 0,
      diceOverlayKey: 0,
      isDiceRolling: false,
      isMoveInProgress: false,
      cardRevealed: true,
    });
    setRoom(null);
    setPlayerId(null);
  }, [clearHopTimers, clearSoundTimers, send]);

  const updateProfile = useCallback(
    (color: string, token: TokenShape) => {
      send({ type: 'room:update_profile', color, token });
    },
    [send]
  );

  const updateSettings = useCallback(
    (settings: Partial<RoomSettings>) => {
      send({ type: 'room:update_settings', settings });
    },
    [send]
  );

  const pauseGameAction = useCallback(() => {
    send({ type: 'game:pause' });
  }, [send]);

  const resumeGameAction = useCallback(() => {
    send({ type: 'game:resume' });
  }, [send]);

  return {
    connected,
    room,
    playerId,
    error,
    clearError: () => setError(null),
    anim,
    send,
    createRoom: createRoomAction,
    joinRoom: joinRoomAction,
    leaveRoom: leaveRoomAction,
    updateProfile,
    updateSettings,
    pauseGame: pauseGameAction,
    resumeGame: resumeGameAction,
  };
}

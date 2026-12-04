import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  addBotToRoom,
  addPlayerToRoom,
  assignTurnOrderColors,
  buildHouse,
  buyCurrentProperty,
  cancelKickVote,
  castKickVote,
  createRoom,
  declareBankruptcy,
  endTurn,
  generateRoomCode,
  getActiveHumanTurnActor,
  getVisibleRoomStateForPlayer,
  mortgageProperty,
  passAuction,
  pauseGame,
  payJailBail,
  payPendingDebt,
  placeAuctionBid,
  playDiceBet,
  proposeTrade,
  pushChatMessage,
  pushEventMessage,
  removeBotFromRoom,
  resolveTurnTimeout,
  respondTrade,
  resumeGame,
  rollDice,
  runBotStep,
  sellHouse,
  setRoomDeck,
  skipDiceBet,
  startAuction,
  startGame,
  startKickVote,
  unmortgageProperty,
  updatePlayerProfile,
  updateRoomSettings,
  useJailFreeCard,
} from './src/game/engine';
import { AUCTION_TURN_TIMEOUT_SEC } from './src/shared/boardData';
import { ClientMessage, RoomState, ServerMessage } from './src/shared/types';
import {
  computeBotActionDelayMs,
  computeMoveAnimationTiming,
} from './src/utils/soundTiming';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface ClientMeta {
  ws: WebSocket;
  roomCode: string | null;
  playerId: string | null;
  isAlive: boolean;
}

const rooms = new Map<string, RoomState>();
const roomClients = new Map<string, Set<ClientMeta>>();
const allClients = new Set<ClientMeta>();
const botTimers = new Map<string, ReturnType<typeof setTimeout>>();
const autoEndTurnTimers = new Map<string, ReturnType<typeof setTimeout>>();
const turnTimeoutTimers = new Map<string, ReturnType<typeof setTimeout>>();
const turnTimeoutPhaseKeys = new Map<string, string>();
const lastBroadcastMoveIds = new Map<string, string | null>();

function sendToClient(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function clearTurnTimeout(roomCode: string): void {
  const existing = turnTimeoutTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    turnTimeoutTimers.delete(roomCode);
  }
  turnTimeoutPhaseKeys.delete(roomCode);
}

function syncTurnTimeout(
  roomCode: string,
  moveJustBroadcast = false,
  overrideRemainingMs?: number | null
): void {
  const room = rooms.get(roomCode);
  if (!room || room.status !== 'playing' || room.pause) {
    clearTurnTimeout(roomCode);
    if (room) room.turnDeadlineAt = null;
    return;
  }

  const timerSec = room.settings?.turnTimerSec ?? 60;
  const actor = getActiveHumanTurnActor(room);
  if (!actor || timerSec <= 0) {
    clearTurnTimeout(roomCode);
    room.turnDeadlineAt = null;
    return;
  }

  const prevKey = turnTimeoutPhaseKeys.get(roomCode);
  if (
    overrideRemainingMs === undefined &&
    prevKey === actor.phaseKey &&
    room.turnDeadlineAt &&
    room.turnDeadlineAt > Date.now() + 200
  ) {
    return;
  }

  clearTurnTimeout(roomCode);
  let totalMs: number;
  if (typeof overrideRemainingMs === 'number' && overrideRemainingMs > 0) {
    totalMs = Math.max(1000, overrideRemainingMs);
  } else {
    totalMs = (actor.isAuction ? AUCTION_TURN_TIMEOUT_SEC : timerSec) * 1000;
    if (moveJustBroadcast && room.lastMove) {
      const mover = room.players.find((p) => p.id === room.lastMove?.playerId);
      const isJailTeleport = Boolean(room.lastMove.isTeleport && mover?.inJail);
      const timing = computeMoveAnimationTiming(room.lastMove, isJailTeleport);
      totalMs += timing.landingMs + 250;
    }
  }

  const deadline = Date.now() + totalMs;
  room.turnDeadlineAt = deadline;
  turnTimeoutPhaseKeys.set(roomCode, actor.phaseKey);

  const expectedPhaseKey = actor.phaseKey;
  const timer = setTimeout(() => {
    turnTimeoutTimers.delete(roomCode);
    turnTimeoutPhaseKeys.delete(roomCode);
    const liveRoom = rooms.get(roomCode);
    if (!liveRoom || liveRoom.status !== 'playing' || liveRoom.pause) return;
    const liveActor = getActiveHumanTurnActor(liveRoom);
    if (!liveActor || liveActor.phaseKey !== expectedPhaseKey) return;
    const resolved = resolveTurnTimeout(liveRoom);
    if (resolved) {
      broadcastRoomState(roomCode);
    }
  }, totalMs + 120);

  turnTimeoutTimers.set(roomCode, timer);
}

function broadcastRoomState(roomCode: string, overrideRemainingTurnMs?: number | null): void {
  const room = rooms.get(roomCode);
  const clients = roomClients.get(roomCode);
  if (!room || !clients) return;

  const currentMoveId = room.lastMove?.id ?? null;
  const moveJustBroadcast =
    currentMoveId !== null && lastBroadcastMoveIds.get(roomCode) !== currentMoveId;
  lastBroadcastMoveIds.set(roomCode, currentMoveId);

  syncTurnTimeout(roomCode, moveJustBroadcast, overrideRemainingTurnMs);

  for (const client of clients) {
    if (client.playerId) {
      sendToClient(client.ws, {
        type: 'room:state',
        state: getVisibleRoomStateForPlayer(room, client.playerId),
        playerId: client.playerId,
      });
    }
  }

  scheduleBotTick(roomCode, moveJustBroadcast);
  scheduleAutoEndTurn(roomCode, moveJustBroadcast);
}

function scheduleAutoEndTurn(roomCode: string, moveJustBroadcast = false): void {
  const existing = autoEndTurnTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    autoEndTurnTimers.delete(roomCode);
  }
  const room = rooms.get(roomCode);
  if (!room || room.status !== 'playing' || room.pause) return;
  if (room.turnPhase !== 'awaiting_end_turn') return;

  const current = room.players[room.currentTurnIndex];
  if (!current || current.bankrupt || current.isBot) return;
  if (room.pendingDebt) return;

  let delay = 420;
  if (moveJustBroadcast && room.lastMove) {
    const mover = room.players.find((p) => p.id === room.lastMove?.playerId);
    const isJailTeleport = Boolean(room.lastMove.isTeleport && mover?.inJail);
    const timing = computeMoveAnimationTiming(room.lastMove, isJailTeleport);
    let postLandingBuffer = 650;
    if (room.activeCard) postLandingBuffer += 1350;
    if (room.lastRentEvent && room.lastRentEvent.timestamp >= room.lastMove.timestamp - 50) {
      postLandingBuffer += 480;
    }
    if (room.lastMove.passedGo) {
      postLandingBuffer += 360;
    }
    delay = Math.max(550, timing.landingMs + postLandingBuffer);
  }

  const expectedPlayerId = current.id;
  const timer = setTimeout(() => {
    autoEndTurnTimers.delete(roomCode);
    const liveRoom = rooms.get(roomCode);
    if (!liveRoom || liveRoom.status !== 'playing' || liveRoom.pause) return;
    if (liveRoom.turnPhase !== 'awaiting_end_turn') return;
    const liveCurrent = liveRoom.players[liveRoom.currentTurnIndex];
    if (!liveCurrent || liveCurrent.id !== expectedPlayerId || liveCurrent.isBot) return;
    if (liveRoom.pendingDebt) return;
    const res = endTurn(liveRoom, liveCurrent.id);
    if (res.ok) {
      broadcastRoomState(roomCode);
    }
  }, delay);

  autoEndTurnTimers.set(roomCode, timer);
}

function scheduleBotTick(roomCode: string, moveJustBroadcast = false): void {
  const existing = botTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    botTimers.delete(roomCode);
  }
  const room = rooms.get(roomCode);
  if (!room || room.status !== 'playing' || room.pause) return;

  const hasPendingBotTrade = room.trades.some(
    (t) => t.status === 'pending' && room.players.some((p) => p.id === t.toPlayerId && p.isBot)
  );
  const isBotAuctionTurn =
    room.turnPhase === 'awaiting_auction' &&
    room.auction !== null &&
    room.players.some((p) => p.id === room.auction?.currentTurnBidderId && p.isBot);
  const isBotDebtor = Boolean(
    room.pendingDebt &&
      room.players.some((p) => p.id === room.pendingDebt?.debtorId && p.isBot && !p.bankrupt)
  );
  const current = room.players[room.currentTurnIndex];
  const isBotTurn = Boolean(!room.pendingDebt && current?.isBot && !current.bankrupt);

  if (!hasPendingBotTrade && !isBotAuctionTurn && !isBotDebtor && !isBotTurn) return;

  // Give human players time to watch dice, pawn hops, and hear ordered landing cues
  const delay = computeBotActionDelayMs(room, moveJustBroadcast);

  const timer = setTimeout(() => {
    botTimers.delete(roomCode);
    const liveRoom = rooms.get(roomCode);
    if (!liveRoom || liveRoom.status !== 'playing' || liveRoom.pause) return;
    const acted = runBotStep(liveRoom);
    if (acted) {
      broadcastRoomState(roomCode);
    }
  }, delay);

  botTimers.set(roomCode, timer);
}

function detachClientFromRoom(meta: ClientMeta, explicitLeave: boolean): void {
  if (!meta.roomCode) return;
  const code = meta.roomCode;
  const set = roomClients.get(code);
  if (set) {
    set.delete(meta);
    if (set.size === 0) {
      roomClients.delete(code);
    }
  }

  const room = rooms.get(code);
  if (room && meta.playerId) {
    const player = room.players.find((p) => p.id === meta.playerId);
    if (player) {
      if (explicitLeave && room.status === 'lobby') {
        room.players = room.players.filter((p) => p.id !== meta.playerId);
        assignTurnOrderColors(room.players);
        pushEventMessage(room, `${player.name} покинул комнату.`);
        if (room.hostId === meta.playerId) {
          const nextHuman = room.players.find((p) => !p.isBot);
          if (nextHuman) {
            room.hostId = nextHuman.id;
          }
        }
      } else {
        player.connected = false;
      }
    }

    const anyHumanConnected = room.players.some((p) => !p.isBot && p.connected);
    if (!anyHumanConnected && (!set || set.size === 0)) {
      // Keep room briefly for reconnects, prune after 10 min if still empty
      setTimeout(() => {
        const currentClients = roomClients.get(code);
        if (!currentClients || currentClients.size === 0) {
          const timer = botTimers.get(code);
          if (timer) clearTimeout(timer);
          botTimers.delete(code);
          const autoTimer = autoEndTurnTimers.get(code);
          if (autoTimer) clearTimeout(autoTimer);
          autoEndTurnTimers.delete(code);
          clearTurnTimeout(code);
          lastBroadcastMoveIds.delete(code);
          rooms.delete(code);
        }
      }, 10 * 60 * 1000);
    } else {
      let restoredTurnMs: number | null | undefined;
      if (
        room.status === 'playing' &&
        room.pause &&
        room.pause.pausedByPlayerId === meta.playerId
      ) {
        const resumeRes = resumeGame(room, null);
        restoredTurnMs = resumeRes.restoredTurnMs ?? null;
      }
      broadcastRoomState(code, restoredTurnMs);
    }
  }

  meta.roomCode = null;
  meta.playerId = null;
}

function attachClientToRoom(meta: ClientMeta, roomCode: string, playerId: string): void {
  if (meta.roomCode && meta.roomCode !== roomCode) {
    detachClientFromRoom(meta, false);
  }
  meta.roomCode = roomCode;
  meta.playerId = playerId;
  let set = roomClients.get(roomCode);
  if (!set) {
    set = new Set();
    roomClients.set(roomCode, set);
  }
  set.add(meta);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const heartbeatInterval = setInterval(() => {
    for (const meta of allClients) {
      if (!meta.isAlive) {
        allClients.delete(meta);
        meta.ws.terminate();
        continue;
      }
      meta.isAlive = false;
      if (meta.ws.readyState === WebSocket.OPEN) {
        meta.ws.ping();
      }
    }
  }, 25_000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws) => {
    const meta: ClientMeta = { ws, roomCode: null, playerId: null, isAlive: true };
    allClients.add(meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        sendToClient(ws, { type: 'error', message: 'Некорректный формат сообщения.' });
        return;
      }

      if (msg.type === 'room:create') {
        const existingCodes = new Set(rooms.keys());
        const code = generateRoomCode(existingCodes);
        const playerId = msg.sessionId || `p_${Date.now().toString(36)}`;
        const room = createRoom(code, playerId, msg.playerName, msg.deckId);
        rooms.set(code, room);
        attachClientToRoom(meta, code, playerId);

        if (msg.quickSolo) {
          addBotToRoom(room, playerId);
          startGame(room, playerId);
        }

        broadcastRoomState(code);
        return;
      }

      if (msg.type === 'room:join') {
        const code = msg.roomCode.toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendToClient(ws, { type: 'error', message: `Комната «${code}» не найдена.` });
          return;
        }
        const playerId = msg.sessionId || `p_${Date.now().toString(36)}`;
        const res = addPlayerToRoom(room, playerId, msg.playerName);
        if (!res.ok) {
          sendToClient(ws, { type: 'error', message: res.error ?? 'Не удалось войти.' });
          return;
        }
        attachClientToRoom(meta, code, playerId);
        broadcastRoomState(code);
        return;
      }

      if (msg.type === 'room:reconnect') {
        const code = msg.roomCode.toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendToClient(ws, { type: 'error', message: 'Предыдущая сессия завершена.' });
          return;
        }
        const existing = room.players.find((p) => p.id === msg.sessionId);
        if (!existing) {
          sendToClient(ws, { type: 'error', message: 'Игрок не найден в комнате.' });
          return;
        }
        existing.connected = true;
        attachClientToRoom(meta, code, existing.id);
        broadcastRoomState(code);
        return;
      }

      if (msg.type === 'room:leave') {
        detachClientFromRoom(meta, true);
        return;
      }

      if (!meta.roomCode || !meta.playerId) {
        sendToClient(ws, { type: 'error', message: 'Вы не находитесь в комнате.' });
        return;
      }

      const room = rooms.get(meta.roomCode);
      if (!room) {
        sendToClient(ws, { type: 'error', message: 'Комната не найдена.' });
        return;
      }

      const pid = meta.playerId;

      if (msg.type === 'chat:send') {
        const chatMsg = pushChatMessage(room, pid, msg.text, msg.recipientId ?? null);
        if (chatMsg) {
          const clients = roomClients.get(room.code);
          if (clients) {
            for (const c of clients) {
              if (
                !chatMsg.recipientId ||
                c.playerId === pid ||
                c.playerId === chatMsg.recipientId
              ) {
                sendToClient(c.ws, { type: 'chat:message', message: chatMsg });
              }
            }
          }
        }
        return;
      }

      let result: { ok: boolean; error?: string } = { ok: false, error: 'Неизвестная команда.' };

      switch (msg.type) {
        case 'room:set_deck':
          result = setRoomDeck(room, pid, msg.deckId);
          break;
        case 'room:update_settings':
          result = updateRoomSettings(room, pid, msg.settings);
          break;
        case 'room:add_bot':
          result = addBotToRoom(room, pid);
          break;
        case 'room:remove_bot':
          result = removeBotFromRoom(room, pid, msg.botId);
          break;
        case 'room:update_profile':
          result = updatePlayerProfile(room, pid, msg.color, msg.token);
          break;
        case 'game:start':
        case 'game:restart':
          result = startGame(room, pid);
          break;
        case 'game:pause':
          result = pauseGame(room, pid);
          break;
        case 'game:resume': {
          const resumeRes = resumeGame(room, pid);
          if (!resumeRes.ok) {
            sendToClient(ws, {
              type: 'error',
              message: resumeRes.error ?? 'Действие недоступно.',
            });
            return;
          }
          broadcastRoomState(room.code, resumeRes.restoredTurnMs ?? null);
          return;
        }
        case 'game:roll':
          result = rollDice(room, pid);
          break;
        case 'game:buy':
          result = buyCurrentProperty(room, pid);
          break;
        case 'game:start_auction':
          result = startAuction(room, pid);
          break;
        case 'game:auction_bid':
          result = placeAuctionBid(room, pid, msg.amount);
          break;
        case 'game:auction_pass':
          result = passAuction(room, pid);
          break;
        case 'game:dice_bet_play':
          result = playDiceBet(room, pid, msg.picks);
          break;
        case 'game:dice_bet_skip':
          result = skipDiceBet(room, pid);
          break;
        case 'game:end_turn':
          result = endTurn(room, pid);
          break;
        case 'game:pay_jail':
          result = payJailBail(room, pid);
          break;
        case 'game:use_jail_card':
          result = useJailFreeCard(room, pid);
          break;
        case 'game:build_house':
          result = buildHouse(room, pid, msg.tileIndex);
          break;
        case 'game:sell_house':
          result = sellHouse(room, pid, msg.tileIndex);
          break;
        case 'game:mortgage':
          result = mortgageProperty(room, pid, msg.tileIndex);
          break;
        case 'game:unmortgage':
          result = unmortgageProperty(room, pid, msg.tileIndex);
          break;
        case 'game:declare_bankruptcy':
          result = declareBankruptcy(room, pid);
          break;
        case 'game:pay_debt':
          result = payPendingDebt(room, pid);
          break;
        case 'game:kick_nominate':
          result = startKickVote(room, pid, msg.targetPlayerId);
          break;
        case 'game:kick_vote':
          result = castKickVote(room, pid, msg.vote);
          break;
        case 'game:kick_cancel':
          result = cancelKickVote(room, pid);
          break;
        case 'trade:propose':
          result = proposeTrade(
            room,
            pid,
            msg.toPlayerId,
            msg.offerCash,
            msg.requestCash,
            msg.offerProperties,
            msg.requestProperties
          );
          break;
        case 'trade:respond':
          result = respondTrade(room, pid, msg.tradeId, msg.accept);
          break;
      }

      if (!result.ok) {
        sendToClient(ws, { type: 'error', message: result.error ?? 'Действие недоступно.' });
        return;
      }

      broadcastRoomState(room.code);
    });

    ws.on('close', () => {
      allClients.delete(meta);
      detachClientFromRoom(meta, false);
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Monopoly server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

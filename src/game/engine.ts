import {
  AUCTION_BID_STEP,
  BOARD_SIZE,
  CHANCE_CARDS,
  CHEST_CARDS,
  DEFAULT_ROOM_SETTINGS,
  DICE_BET_STAKE,
  DICE_SKIN_IDS,
  ECONOMY_SCALE,
  GO_EXACT_BONUS,
  GO_SALARY,
  GROUP_META,
  JAIL_BAIL,
  JAIL_INDEX,
  KICK_VOTE_COOLDOWN_MS,
  LATE_GAME_TAX_INCREMENT,
  LATE_GAME_TAX_STEP_MS,
  MAX_BANK_HOTELS,
  MAX_BANK_HOUSES,
  MAX_PLAYERS,
  MORTGAGE_EXPIRY_TURNS,
  PLAYER_COLORS,
  STARTING_BALANCE,
  STARTING_BALANCE_OPTIONS,
  TOKEN_SHAPES,
  TURN_TIMER_OPTIONS,
  UTILITY_BOTH_MULTIPLIER,
  UTILITY_SINGLE_MULTIPLIER,
  formatMoney,
  getBoardTiles,
  getDiceBetReward,
  getLateGameEconomyStatus,
} from '../shared/boardData';
import { evaluateTradeBalance } from '../utils/tradePreview';
import {
  CardEffect,
  ChatMessage,
  DeckId,
  DiceSkinId,
  GameSnapshot,
  MoneyDelta,
  Player,
  PropertyGroup,
  RoomSettings,
  RoomState,
  TileActionInfo,
  TokenShape,
} from '../shared/types';

export interface EngineRng {
  die: () => number;
  pick: (len: number) => number;
}

function secureRandomInt(max: number): number {
  if (max <= 1) return 0;
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    for (let i = 0; i < 16; i += 1) {
      cryptoObj.getRandomValues(buf);
      if (buf[0] < limit) return buf[0] % max;
    }
  }
  return Math.floor(Math.random() * max);
}

export const defaultRng: EngineRng = {
  die: () => secureRandomInt(6) + 1,
  pick: (len: number) => secureRandomInt(len),
};

export interface ActionResult {
  ok: boolean;
  error?: string;
}

function shuffleArray<T>(items: T[], rng: EngineRng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = rng.pick(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function shuffleIds(ids: string[], rng: EngineRng): string[] {
  return shuffleArray(ids, rng);
}

function drawCardFromDeck(
  state: RoomState,
  deckKind: 'chance' | 'chest',
  rng: EngineRng
): CardEffect {
  const source = deckKind === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
  const deckKey = deckKind === 'chance' ? 'chanceDeck' : 'chestDeck';
  let queue = state[deckKey];

  if (!queue || queue.length === 0) {
    const heldCount = state.players.reduce(
      (acc, p) =>
        acc + (p.jailFreeDecks?.filter((d) => d === deckKind).length ?? 0),
      0
    );
    const eligibleIds = source
      .filter((c) => !(c.type === 'jail_free' && heldCount > 0))
      .map((c) => c.id);
    queue = shuffleIds(eligibleIds.length > 0 ? eligibleIds : source.map((c) => c.id), rng);
    state[deckKey] = queue;
  }

  const cardId = queue.shift()!;
  const card = source.find((c) => c.id === cardId) ?? source[0];
  // Drawn cards stay discarded until the deck empties and reshuffles fairly.
  return card;
}

function returnJailFreeCardToDeck(
  state: RoomState,
  deckKind: 'chance' | 'chest',
  rng: EngineRng = defaultRng
): void {
  const source = deckKind === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
  const jailFreeCard = source.find((c) => c.type === 'jail_free');
  if (!jailFreeCard) return;
  const deckKey = deckKind === 'chance' ? 'chanceDeck' : 'chestDeck';
  const queue = state[deckKey];
  if (queue && queue.length > 0 && !queue.includes(jailFreeCard.id)) {
    const insertAt = rng.pick(queue.length + 1);
    queue.splice(insertAt, 0, jailFreeCard.id);
  }
}

const BOT_NAMES = ['Арман', 'София', 'Тимур', 'Алина', 'Данияр', 'Елена'];

let uidCounter = 1;
function makeId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 19) return `${n} ${many}`;
  if (mod10 === 1) return `${n} ${one}`;
  if (mod10 >= 2 && mod10 <= 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

function formatTradeSide(state: RoomState, cash: number, propIndices: number[]): string {
  const tiles = getBoardTiles(state.deckId);
  const parts: string[] = [];
  if (cash > 0) parts.push(formatMoney(cash));
  for (const idx of propIndices) {
    const t = tiles[idx];
    if (t) parts.push(`«${t.shortName}»`);
  }
  return parts.length > 0 ? parts.join(' + ') : 'ничего';
}

function announceMonopolyIfCompleted(
  state: RoomState,
  player: Player,
  group: PropertyGroup | undefined
): void {
  if (!group || !hasMonopoly(state, player.id, group)) return;
  const label = GROUP_META[group]?.label ?? 'отрасли';
  pushEventMessage(
    state,
    `${player.name} собрал монополию «${label}» — открыто строительство филиалов.`
  );
}

export function generateRoomCode(existingCodes?: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!existingCodes || !existingCodes.has(code)) {
      return code;
    }
  }
  return 'MNP1';
}

export function createInitialProperties(deckId: DeckId): RoomState['properties'] {
  const tiles = getBoardTiles(deckId);
  const props: RoomState['properties'] = {};
  for (const tile of tiles) {
    if (tile.kind === 'property' || tile.kind === 'transport' || tile.kind === 'utility') {
      props[tile.index] = {
        ownerId: null,
        houses: 0,
        mortgaged: false,
      };
    }
  }
  return props;
}

export function assignTurnOrderColors(players: Player[]): void {
  for (let i = 0; i < players.length; i++) {
    players[i].color = PLAYER_COLORS[i % PLAYER_COLORS.length].hex;
  }
}

function pickRandomUnusedDiceSkin(existingPlayers: Player[], rng: EngineRng): DiceSkinId {
  const used = new Set(existingPlayers.map((p) => p.diceSkin));
  const available = DICE_SKIN_IDS.filter((s) => !used.has(s));
  const pool = available.length > 0 ? available : DICE_SKIN_IDS;
  return pool[rng.pick(pool.length)];
}

function createPlayer(
  id: string,
  name: string,
  existingPlayers: Player[],
  isBot: boolean,
  rng: EngineRng = defaultRng,
  startingBalance: number = STARTING_BALANCE
): Player {
  const color = PLAYER_COLORS[existingPlayers.length % PLAYER_COLORS.length].hex;
  const diceSkin = pickRandomUnusedDiceSkin(existingPlayers, rng);
  const tokenEntry = TOKEN_SHAPES[existingPlayers.length % TOKEN_SHAPES.length];
  return {
    id,
    name,
    color,
    token: tokenEntry.id,
    diceSkin,
    isBot,
    connected: true,
    balance: startingBalance,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    jailFreeDecks: [],
    bankrupt: false,
    doublesStreak: 0,
    stats: {
      turnsTaken: 0,
      rentCollected: 0,
      rentPaid: 0,
      propertiesBought: 0,
      lapsPassed: 0,
    },
  };
}

export function createRoom(
  code: string,
  hostId: string,
  hostName: string,
  deckId: DeckId = 'default',
  rng: EngineRng = defaultRng
): RoomState {
  const cleanName = hostName.trim().slice(0, 18) || 'Игрок 1';
  const settings: RoomSettings = { ...DEFAULT_ROOM_SETTINGS };
  const host = createPlayer(hostId, cleanName, [], false, rng, settings.startingBalance);
  return {
    code,
    deckId,
    settings,
    turnDeadlineAt: null,
    pause: null,
    status: 'lobby',
    hostId,
    players: [host],
    properties: createInitialProperties(deckId),
    currentTurnIndex: 0,
    turnPhase: 'awaiting_roll',
    round: 1,
    dice: [3, 4],
    lastMove: null,
    lastRentEvent: null,
    lastDiceBetResult: null,
    activeCard: null,
    auction: null,
    trades: [],
    chat: [
      {
        id: makeId('msg'),
        senderId: null,
        senderName: 'Система',
        text: `Комната ${code} создана.`,
        timestamp: Date.now(),
        kind: 'event',
      },
    ],
    recentDeltas: [],
    startedAt: null,
    finishedSnapshot: null,
    pendingDebt: null,
    pendingDebtQueue: [],
    chanceDeck: [],
    chestDeck: [],
    goBonusDisabledAnnounced: false,
    lastAnnouncedLateTaxLevel: 0,
    lateTaxChargedThisTurn: false,
    kickVote: null,
    kickCooldowns: {},
  };
}

export function pushEventMessage(state: RoomState, text: string): ChatMessage {
  const msg: ChatMessage = {
    id: makeId('evt'),
    senderId: null,
    senderName: 'Событие',
    text,
    timestamp: Date.now(),
    kind: 'event',
  };
  state.chat.push(msg);
  if (state.chat.length > 120) {
    state.chat = state.chat.slice(-120);
  }
  return msg;
}

export function pushChatMessage(
  state: RoomState,
  playerId: string,
  rawText: string,
  recipientId?: string | null
): ChatMessage | null {
  const text = rawText.trim().slice(0, 240);
  if (!text) return null;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return null;

  let resolvedRecipientId: string | null = null;
  let recipientName: string | undefined;
  let recipientColor: string | undefined;
  if (recipientId && recipientId !== playerId) {
    const recipient = state.players.find((p) => p.id === recipientId);
    if (!recipient) return null;
    resolvedRecipientId = recipient.id;
    recipientName = recipient.name;
    recipientColor = recipient.color;
  }

  const msg: ChatMessage = {
    id: makeId('chat'),
    senderId: player.id,
    senderName: player.name,
    senderColor: player.color,
    recipientId: resolvedRecipientId,
    recipientName,
    recipientColor,
    text,
    timestamp: Date.now(),
    kind: 'chat',
  };
  state.chat.push(msg);
  if (state.chat.length > 120) {
    state.chat = state.chat.slice(-120);
  }
  return msg;
}

export function getVisibleRoomStateForPlayer(state: RoomState, viewerId: string): RoomState {
  const hasPrivate = state.chat.some((m) => Boolean(m.recipientId));
  if (!hasPrivate) return state;
  return {
    ...state,
    chat: state.chat.filter(
      (m) => !m.recipientId || m.senderId === viewerId || m.recipientId === viewerId
    ),
  };
}

function pushDelta(state: RoomState, playerId: string, amount: number, reason: string): void {
  if (amount === 0) return;
  const delta: MoneyDelta = {
    id: makeId('dlt'),
    playerId,
    amount,
    reason,
    timestamp: Date.now(),
  };
  state.recentDeltas.push(delta);
  if (state.recentDeltas.length > 20) {
    state.recentDeltas = state.recentDeltas.slice(-20);
  }
}

export function addPlayerToRoom(
  state: RoomState,
  playerId: string,
  playerName: string,
  rng: EngineRng = defaultRng
): ActionResult {
  const existing = state.players.find((p) => p.id === playerId);
  if (existing) {
    existing.connected = true;
    return { ok: true };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Игра в этой комнате уже началась.' };
  }
  if (state.players.length >= MAX_PLAYERS) {
    return { ok: false, error: 'В комнате уже максимум 6 игроков.' };
  }
  const cleanName = playerName.trim().slice(0, 18) || `Игрок ${state.players.length + 1}`;
  const startBal = state.settings?.startingBalance ?? STARTING_BALANCE;
  const player = createPlayer(playerId, cleanName, state.players, false, rng, startBal);
  state.players.push(player);
  pushEventMessage(state, `${player.name} присоединился к комнате.`);
  return { ok: true };
}

export function addBotToRoom(
  state: RoomState,
  requesterId: string,
  rng: EngineRng = defaultRng
): ActionResult {
  if (state.hostId !== requesterId) {
    return { ok: false, error: 'Только создатель комнаты может добавлять ботов.' };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Нельзя добавить бота после старта.' };
  }
  if (state.players.length >= MAX_PLAYERS) {
    return { ok: false, error: 'Достигнут лимит игроков (6).' };
  }
  const usedNames = new Set(state.players.map((p) => p.name));
  const botBaseName = BOT_NAMES.find((n) => !usedNames.has(n)) ?? `Бот ${state.players.length}`;
  const startBal = state.settings?.startingBalance ?? STARTING_BALANCE;
  const bot = createPlayer(makeId('bot'), botBaseName, state.players, true, rng, startBal);
  state.players.push(bot);
  pushEventMessage(state, `Добавлен бот ${bot.name}.`);
  return { ok: true };
}

export function removeBotFromRoom(
  state: RoomState,
  requesterId: string,
  botId: string
): ActionResult {
  if (state.hostId !== requesterId) {
    return { ok: false, error: 'Только создатель комнаты может удалять ботов.' };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Нельзя удалить бота во время игры.' };
  }
  const idx = state.players.findIndex((p) => p.id === botId && p.isBot);
  if (idx === -1) return { ok: false, error: 'Бот не найден.' };
  const [removed] = state.players.splice(idx, 1);
  assignTurnOrderColors(state.players);
  pushEventMessage(state, `Бот ${removed.name} удалён.`);
  return { ok: true };
}

export function setRoomDeck(state: RoomState, requesterId: DeckId | string, deckId?: DeckId): ActionResult {
  // Support (state, requesterId, deckId)
  const targetDeck = deckId ?? 'corp_world_cis';
  if (state.hostId !== requesterId) {
    return { ok: false, error: 'Только хост может менять набор карточек.' };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Нельзя сменить колоду после начала игры.' };
  }
  state.deckId = targetDeck;
  state.properties = createInitialProperties(targetDeck);
  return { ok: true };
}

export function updatePlayerProfile(
  state: RoomState,
  playerId: string,
  color: string,
  token: TokenShape
): ActionResult {
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Профиль можно менять только в лобби.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Игрок не найден.' };
  const taken = state.players.some((p) => p.id !== playerId && p.color === color);
  if (taken) return { ok: false, error: 'Этот цвет уже занят.' };
  player.color = color;
  player.token = token;
  return { ok: true };
}

export function updateRoomSettings(
  state: RoomState,
  requesterId: string,
  patch: Partial<RoomSettings>
): ActionResult {
  if (state.hostId !== requesterId) {
    return { ok: false, error: 'Только создатель комнаты может менять настройки.' };
  }
  if (state.status !== 'lobby') {
    return { ok: false, error: 'Настройки можно менять только в лобби.' };
  }

  const next: RoomSettings = { ...(state.settings ?? DEFAULT_ROOM_SETTINGS) };

  if (patch.startingBalance !== undefined) {
    if (!STARTING_BALANCE_OPTIONS.includes(patch.startingBalance)) {
      return { ok: false, error: 'Некорректный стартовый капитал.' };
    }
    next.startingBalance = patch.startingBalance;
  }

  if (patch.turnTimerSec !== undefined) {
    if (!TURN_TIMER_OPTIONS.includes(patch.turnTimerSec)) {
      return { ok: false, error: 'Некорректный таймер хода.' };
    }
    next.turnTimerSec = patch.turnTimerSec;
  }

  if (patch.lateGameEconomy !== undefined) {
    if (typeof patch.lateGameEconomy !== 'boolean') {
      return { ok: false, error: 'Некорректное значение кризисного налога.' };
    }
    next.lateGameEconomy = patch.lateGameEconomy;
  }

  state.settings = next;
  for (const p of state.players) {
    p.balance = next.startingBalance;
  }
  return { ok: true };
}

export function startGame(
  state: RoomState,
  requesterId: string,
  rng: EngineRng = defaultRng
): ActionResult {
  if (state.hostId !== requesterId) {
    return { ok: false, error: 'Только создатель комнаты может начать игру.' };
  }
  if (state.players.length < 2) {
    return { ok: false, error: 'Для старта нужно минимум 2 игрока (или добавьте бота).' };
  }
  const startingBalance = state.settings?.startingBalance ?? STARTING_BALANCE;
  state.status = 'playing';
  state.startedAt = Date.now();
  state.turnDeadlineAt = null;
  state.pause = null;
  state.finishedSnapshot = null;
  state.currentTurnIndex = 0;
  state.turnPhase = 'awaiting_roll';
  state.round = 1;
  state.dice = [1, 1];
  state.lastMove = null;
  state.lastRentEvent = null;
  state.lastDiceBetResult = null;
  state.activeCard = null;
  state.auction = null;
  state.trades = [];
  state.pendingDebt = null;
  state.pendingDebtQueue = [];
  state.recentDeltas = [];
  state.properties = createInitialProperties(state.deckId);
  state.players = shuffleArray(state.players, rng);
  assignTurnOrderColors(state.players);
  state.chanceDeck = shuffleIds(
    CHANCE_CARDS.map((c) => c.id),
    rng
  );
  state.chestDeck = shuffleIds(
    CHEST_CARDS.map((c) => c.id),
    rng
  );
  state.builtGroupsThisTurn = [];
  state.goBonusDisabledAnnounced = false;
  state.lastAnnouncedLateTaxLevel = 0;
  state.lateTaxChargedThisTurn = false;
  state.kickVote = null;
  state.kickCooldowns = {};

  for (const p of state.players) {
    p.balance = startingBalance;
    p.position = 0;
    p.inJail = false;
    p.jailTurns = 0;
    p.jailFreeCards = 0;
    p.jailFreeDecks = [];
    p.bankrupt = false;
    p.doublesStreak = 0;
    p.stats = {
      turnsTaken: 0,
      rentCollected: 0,
      rentPaid: 0,
      propertiesBought: 0,
      lapsPassed: 0,
    };
  }

  pushEventMessage(state, `Партия началась! Первым ходит ${state.players[0].name}.`);
  return { ok: true };
}

export function pauseGame(
  state: RoomState,
  playerId: string,
  now = Date.now()
): ActionResult {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Пауза доступна только во время партии.' };
  }
  const player = state.players.find((p) => p.id === playerId && !p.isBot);
  if (!player) {
    return { ok: false, error: 'Игрок не найден в комнате.' };
  }
  if (state.pause) {
    return { ok: true };
  }
  const remainingTurnMs =
    typeof state.turnDeadlineAt === 'number'
      ? Math.max(1000, state.turnDeadlineAt - now)
      : null;
  state.pause = {
    pausedByPlayerId: player.id,
    pausedByName: player.name,
    pausedAt: now,
    remainingTurnMs,
  };
  state.turnDeadlineAt = null;
  pushEventMessage(state, `${player.name} поставил игру на паузу.`);
  return { ok: true };
}

export function resumeGame(
  state: RoomState,
  playerId: string | null,
  now = Date.now()
): ActionResult & { restoredTurnMs?: number | null } {
  if (state.status !== 'playing' || !state.pause) {
    return { ok: true, restoredTurnMs: null };
  }
  let actor: Player | undefined;
  if (playerId !== null) {
    actor = state.players.find((p) => p.id === playerId && !p.isBot);
    if (!actor) {
      return { ok: false, error: 'Игрок не найден в комнате.' };
    }
  }
  const pauseDurationMs = Math.max(0, now - state.pause.pausedAt);
  if (typeof state.startedAt === 'number') {
    state.startedAt += pauseDurationMs;
  }
  if (state.auction) {
    state.auction.startedAt += pauseDurationMs;
  }
  if (state.kickVote) {
    state.kickVote.startedAt += pauseDurationMs;
  }
  const restoredTurnMs = state.pause.remainingTurnMs;
  state.pause = null;
  pushEventMessage(
    state,
    actor ? `${actor.name} снял игру с паузы.` : 'Пауза снята автоматически.'
  );
  return { ok: true, restoredTurnMs };
}

export function getCurrentPlayer(state: RoomState): Player | null {
  return state.players[state.currentTurnIndex] ?? null;
}

export function getGroupTileIndices(deckId: DeckId, group: PropertyGroup): number[] {
  return getBoardTiles(deckId)
    .filter((t) => t.group === group)
    .map((t) => t.index);
}

export function hasMonopoly(state: RoomState, playerId: string, group: PropertyGroup): boolean {
  if (group === 'transport' || group === 'utility') return false;
  const indices = getGroupTileIndices(state.deckId, group);
  return indices.length > 0 && indices.every((idx) => state.properties[idx]?.ownerId === playerId);
}

export function getBankSupply(state: RoomState): { housesLeft: number; hotelsLeft: number } {
  let usedHouses = 0;
  let usedHotels = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.houses === 5) {
      usedHotels += 1;
    } else if (prop.houses > 0) {
      usedHouses += prop.houses;
    }
  }
  return {
    housesLeft: Math.max(0, MAX_BANK_HOUSES - usedHouses),
    hotelsLeft: Math.max(0, MAX_BANK_HOTELS - usedHotels),
  };
}

export function isTileTradable(
  state: RoomState,
  ownerId: string,
  tileIndex: number
): boolean {
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== ownerId || prop.houses > 0) return false;
  const tile = getBoardTiles(state.deckId)[tileIndex];
  if (!tile) return false;
  if (tile.kind === 'property' && tile.group) {
    const groupIndices = getGroupTileIndices(state.deckId, tile.group);
    if (groupIndices.some((idx) => (state.properties[idx]?.houses ?? 0) > 0)) {
      return false;
    }
  }
  return true;
}

export function calculateRent(
  state: RoomState,
  tileIndex: number,
  diceSum: number,
  options?: { transportMultiplier?: number; forceUtilityMultiplier?: number }
): number {
  const tiles = getBoardTiles(state.deckId);
  const tile = tiles[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !prop || !prop.ownerId || prop.mortgaged) return 0;

  if (tile.kind === 'transport') {
    const transportIndices = getGroupTileIndices(state.deckId, 'transport');
    const ownedCount = transportIndices.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId && !state.properties[idx]?.mortgaged
    ).length;
    const rentTable = tile.rents ?? [
      25 * ECONOMY_SCALE,
      50 * ECONOMY_SCALE,
      100 * ECONOMY_SCALE,
      200 * ECONOMY_SCALE,
    ];
    const base =
      rentTable[Math.max(0, Math.min(rentTable.length - 1, ownedCount - 1))] ??
      25 * ECONOMY_SCALE;
    return base * (options?.transportMultiplier ?? 1);
  }

  if (tile.kind === 'utility') {
    const utilIndices = getGroupTileIndices(state.deckId, 'utility');
    const ownedCount = utilIndices.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId && !state.properties[idx]?.mortgaged
    ).length;
    const multiplier =
      options?.forceUtilityMultiplier ??
      (ownedCount >= 2 ? UTILITY_BOTH_MULTIPLIER : UTILITY_SINGLE_MULTIPLIER);
    return Math.max(1, diceSum) * multiplier;
  }

  if (tile.kind === 'property' && tile.rents && tile.group) {
    if (prop.houses > 0) {
      return tile.rents[Math.min(prop.houses, tile.rents.length - 1)] ?? tile.rents[0];
    }
    return tile.rents[0];
  }

  return 0;
}

export interface TileDisplayAmount {
  text: string;
  kind: 'price' | 'rent' | 'mortgaged';
  ariaLabel: string;
}

export function getTileDisplayAmount(
  state: RoomState,
  tileIndex: number
): TileDisplayAmount | null {
  const tile = getBoardTiles(state.deckId)[tileIndex];
  if (!tile || tile.price === undefined) return null;
  const prop = state.properties[tileIndex];
  if (!prop || !prop.ownerId) {
    return {
      text: formatMoney(tile.price),
      kind: 'price',
      ariaLabel: `цена ${tile.price} долларов`,
    };
  }
  if (prop.mortgaged) {
    if (typeof prop.mortgageTurnsLeft === 'number') {
      return {
        text: '',
        kind: 'mortgaged',
        ariaLabel: `в залоге, осталось ${pluralRu(prop.mortgageTurnsLeft, 'круг', 'круга', 'кругов')}`,
      };
    }
    return {
      text: '',
      kind: 'mortgaged',
      ariaLabel: 'в залоге',
    };
  }
  if (tile.kind === 'utility') {
    const utilIndices = getGroupTileIndices(state.deckId, 'utility');
    const ownedCount = utilIndices.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId && !state.properties[idx]?.mortgaged
    ).length;
    const mult = ownedCount >= 2 ? UTILITY_BOTH_MULTIPLIER : UTILITY_SINGLE_MULTIPLIER;
    return {
      text: `${formatMoney(mult)}×`,
      kind: 'rent',
      ariaLabel: `аренда ${formatMoney(mult)}× сумма кубиков`,
    };
  }
  const rent = calculateRent(state, tileIndex, 7);
  return {
    text: formatMoney(rent),
    kind: 'rent',
    ariaLabel: `аренда ${rent} долларов`,
  };
}

/**
 * Single source of truth for card interactions (UI + validation parity):
 * computes exact legality and human-readable Russian reasons for branch construction,
 * selling, mortgaging, and redeeming a corporate asset.
 */
export function getTileActionInfo(
  state: RoomState,
  playerId: string,
  tileIndex: number
): TileActionInfo {
  const tiles = getBoardTiles(state.deckId);
  const tile = tiles[tileIndex];
  const prop = state.properties[tileIndex];
  const player = state.players.find((p) => p.id === playerId);
  const mortgageValue = tile?.price ? Math.floor(tile.price / 2) : 0;
  const unmortgageCost = tile?.price ? Math.ceil((mortgageValue * 11) / 10) : 0;

  const groupIndices = tile?.group ? getGroupTileIndices(state.deckId, tile.group) : [];
  const ownerForSector = prop?.ownerId ?? playerId;
  const sectorOwnedCount = groupIndices.filter(
    (idx) => state.properties[idx]?.ownerId === ownerForSector
  ).length;
  const activeSectorOwnedCount = groupIndices.filter(
    (idx) =>
      state.properties[idx]?.ownerId === ownerForSector && !state.properties[idx]?.mortgaged
  ).length;
  const sectorTotalCount = groupIndices.length;
  const isOwner = Boolean(prop?.ownerId && prop.ownerId === playerId);
  const monopoly = Boolean(tile?.group && prop?.ownerId && hasMonopoly(state, prop.ownerId, tile.group));
  const currentRent = calculateRent(state, tileIndex, state.dice[0] + state.dice[1]);
  const bankSupply = getBankSupply(state);

  let canBuild = false;
  let buildReason: string | undefined;
  let canSell = false;
  let sellReason: string | undefined;
  let canMortgage = false;
  let mortgageReason: string | undefined;
  let canUnmortgage = false;
  let unmortgageReason: string | undefined;

  if (state.status === 'playing' && isOwner && player && !player.bankrupt && tile && prop) {
    // Build check
    if (tile.kind === 'property' && tile.group && tile.houseCost) {
      const current = getCurrentPlayer(state);
      const isOwnTurn = current?.id === playerId;
      const anyMortgaged = groupIndices.some((idx) => state.properties[idx]?.mortgaged);
      const minHouses = Math.min(...groupIndices.map((idx) => state.properties[idx]?.houses ?? 0));
      const alreadyBuiltGroupThisTurn = Boolean(state.builtGroupsThisTurn?.includes(tile.group));
      if (!monopoly) {
        buildReason = `Соберите всю отрасль (${sectorOwnedCount}/${sectorTotalCount})`;
      } else if (!isOwnTurn) {
        buildReason = 'Открывать филиалы можно только в свой ход';
      } else if (state.turnPhase === 'awaiting_auction' || state.turnPhase === 'awaiting_dice_bet') {
        buildReason =
          state.turnPhase === 'awaiting_auction'
            ? 'Во время аукциона строительство недоступно'
            : 'Сначала завершите ставку в «Джекпоте»';
      } else if (player.inJail) {
        buildReason = 'Нельзя открывать филиалы, находясь в тюрьме';
      } else if (state.pendingDebt?.debtorId === playerId) {
        buildReason = 'Сначала погасите задолженность';
      } else if (alreadyBuiltGroupThisTurn) {
        buildReason = 'Не более 1 филиала в этой отрасли за ход';
      } else if (anyMortgaged) {
        buildReason = 'Сначала выкупите заложенную компанию отрасли';
      } else if (prop.houses >= 5) {
        buildReason = 'Построен максимальный уровень (Холдинг)';
      } else if (prop.houses > minHouses) {
        buildReason = 'Открывайте филиалы в отрасли равномерно';
      } else if (prop.houses < 4 && bankSupply.housesLeft < 1) {
        buildReason = `В банке закончились филиалы (лимит ${MAX_BANK_HOUSES})`;
      } else if (prop.houses === 4 && bankSupply.hotelsLeft < 1) {
        buildReason = `В банке закончились холдинги (лимит ${MAX_BANK_HOTELS})`;
      } else if (player.balance < tile.houseCost) {
        buildReason = `Не хватает ${formatMoney(tile.houseCost - player.balance)}`;
      } else {
        canBuild = true;
      }

      // Sell check
      if (prop.houses > 0) {
        const maxHouses = Math.max(...groupIndices.map((idx) => state.properties[idx]?.houses ?? 0));
        if (prop.houses < maxHouses) {
          sellReason = 'Сначала продайте филиал у более развитой компании отрасли';
        } else {
          canSell = true;
        }
      }
    }

    // Mortgage check
    if (!prop.mortgaged && tile.price) {
      const hasAnyBranchInGroup =
        tile.kind === 'property' &&
        groupIndices.some((idx) => (state.properties[idx]?.houses ?? 0) > 0);
      if (hasAnyBranchInGroup) {
        mortgageReason = 'Сначала продайте все филиалы в этой отрасли';
      } else {
        canMortgage = true;
      }
    }

    // Unmortgage check
    if (prop.mortgaged && tile.price) {
      if (state.turnPhase === 'awaiting_auction') {
        unmortgageReason = 'Во время аукциона выкуп недоступен';
      } else if (state.pendingDebt?.debtorId === playerId) {
        unmortgageReason = 'Сначала погасите задолженность';
      } else if (player.balance < unmortgageCost) {
        unmortgageReason = `Нужно ${formatMoney(unmortgageCost)} для выкупа`;
      } else {
        canUnmortgage = true;
      }
    }
  }

  return {
    isOwner,
    hasMonopoly: monopoly,
    sectorOwnedCount,
    activeSectorOwnedCount,
    sectorTotalCount,
    currentRent,
    canBuild,
    buildReason,
    canSell,
    sellReason,
    canMortgage,
    mortgageReason,
    canUnmortgage,
    unmortgageReason,
    unmortgageCost,
    mortgageValue,
  };
}

export function computeNetWorth(state: RoomState, playerId: string): number {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return 0;
  const tiles = getBoardTiles(state.deckId);
  let worth = player.balance;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId === playerId) {
      const tile = tiles[Number(idxStr)];
      if (tile?.price) {
        worth += prop.mortgaged ? Math.floor(tile.price / 2) : tile.price;
      }
      if (tile?.houseCost && prop.houses > 0) {
        worth += prop.houses * tile.houseCost;
      }
    }
  }
  return worth;
}

const BANK_DEBT_KEY = '__bank__';

function syncLateGameEconomyEvents(state: RoomState, now = Date.now()): ReturnType<typeof getLateGameEconomyStatus> {
  const enabled = state.settings?.lateGameEconomy ?? true;
  const econ = getLateGameEconomyStatus(state.startedAt, now, enabled);
  if (!enabled || state.status !== 'playing' || state.startedAt === null) {
    return econ;
  }

  if (!econ.goBonusActive && !state.goBonusDisabledAnnounced) {
    state.goBonusDisabledAnnounced = true;
    pushEventMessage(
      state,
      '50 минут партии — бонус за прохождение «Старта» полностью отключён.'
    );
  }

  const prevLevel = state.lastAnnouncedLateTaxLevel ?? 0;
  if (econ.taxActive && econ.taxLevel > prevLevel) {
    state.lastAnnouncedLateTaxLevel = econ.taxLevel;
    const stepMins = Math.max(1, Math.round(LATE_GAME_TAX_STEP_MS / 60_000));
    if (prevLevel === 0) {
      pushEventMessage(
        state,
        `90 минут партии — введён кризисный налог ${formatMoney(econ.taxAmount)} за ход (+${formatMoney(LATE_GAME_TAX_INCREMENT)} каждые ${stepMins} мин).`
      );
    } else {
      pushEventMessage(
        state,
        `Кризисный налог вырос до ${formatMoney(econ.taxAmount)} за ход.`
      );
    }
  }

  return econ;
}

function applyLateGameCrisisTaxIfNeeded(
  state: RoomState,
  player: Player,
  now = Date.now()
): boolean {
  const econ = syncLateGameEconomyEvents(state, now);
  if (
    state.status !== 'playing' ||
    player.bankrupt ||
    state.lateTaxChargedThisTurn ||
    !econ.taxActive ||
    econ.taxAmount <= 0
  ) {
    return false;
  }

  state.lateTaxChargedThisTurn = true;
  const { paidNow, unpaid } = chargePlayer(
    state,
    player,
    econ.taxAmount,
    null,
    'Кризисный налог',
    { silentShortfall: true }
  );

  if (unpaid === 0) {
    pushEventMessage(
      state,
      `Кризисный налог: ${player.name} оплатил ${formatMoney(econ.taxAmount)}.`
    );
  } else {
    pushEventMessage(
      state,
      `Кризисный налог ${formatMoney(econ.taxAmount)}: ${player.name} оплатил ${formatMoney(paidNow)}, не хватает ${formatMoney(unpaid)} — нужен залог или продажа филиалов.`
    );
  }
  return true;
}

function normalizePendingDebt(state: RoomState): void {
  const debt = state.pendingDebt;
  if (!debt) return;

  if (debt.creditorShares) {
    let total = 0;
    const cleaned: Record<string, number> = {};
    for (const [key, val] of Object.entries(debt.creditorShares)) {
      const cleanVal = Math.max(0, Math.floor(val));
      if (cleanVal > 0) {
        cleaned[key] = cleanVal;
        total += cleanVal;
      }
    }
    if (total <= 0) {
      state.pendingDebt = null;
      return;
    }
    debt.amount = total;
    const keys = Object.keys(cleaned);
    if (keys.length === 1) {
      debt.creditorId = keys[0] === BANK_DEBT_KEY ? null : keys[0];
      delete debt.creditorShares;
    } else {
      debt.creditorShares = cleaned;
      const nonBankKeys = keys.filter((k) => k !== BANK_DEBT_KEY);
      debt.creditorId = nonBankKeys.length === 1 && !cleaned[BANK_DEBT_KEY] ? nonBankKeys[0] : null;
    }
    return;
  }

  if (debt.amount <= 0) {
    state.pendingDebt = null;
  }
}

function promoteNextPendingDebt(state: RoomState): void {
  if (state.pendingDebt) return;
  const queue = state.pendingDebtQueue;
  if (!queue || queue.length === 0) return;

  while (queue.length > 0) {
    const next = queue.shift()!;
    const debtor = state.players.find((p) => p.id === next.debtorId && !p.bankrupt);
    if (!debtor || next.amount <= 0) continue;

    if (next.creditorId) {
      const cred = state.players.find((p) => p.id === next.creditorId && !p.bankrupt);
      if (!cred) {
        next.creditorId = null;
        next.isRent = false;
      }
    }
    state.pendingDebt = next;
    if (debtor.balance > 0 && (!next.requireFullPayment || debtor.balance >= next.amount)) {
      checkClearDebt(state, debtor);
    }
    if (state.pendingDebt) return;
  }
}

function addDebtShare(
  state: RoomState,
  debtorId: string,
  creditorId: string | null,
  unpaid: number,
  isRent: boolean,
  reason?: string
): void {
  if (unpaid <= 0) return;
  const key = creditorId ?? BANK_DEBT_KEY;
  const existing = state.pendingDebt;
  if (existing && existing.debtorId === debtorId) {
    const shares: Record<string, number> = existing.creditorShares
      ? { ...existing.creditorShares }
      : { [existing.creditorId ?? BANK_DEBT_KEY]: existing.amount };
    shares[key] = (shares[key] ?? 0) + unpaid;
    existing.creditorShares = shares;
    existing.isRent = Boolean(existing.isRent && isRent && Object.keys(shares).length === 1);
    normalizePendingDebt(state);
  } else if (!existing) {
    state.pendingDebt = {
      debtorId,
      creditorId,
      amount: unpaid,
      isRent,
      ...(reason ? { reason } : {}),
    };
  } else {
    const queue = (state.pendingDebtQueue ??= []);
    const queued = queue.find((d) => d.debtorId === debtorId);
    if (queued) {
      const shares: Record<string, number> = queued.creditorShares
        ? { ...queued.creditorShares }
        : { [queued.creditorId ?? BANK_DEBT_KEY]: queued.amount };
      shares[key] = (shares[key] ?? 0) + unpaid;
      queued.creditorShares = shares;
      queued.amount += unpaid;
      queued.isRent = Boolean(queued.isRent && isRent && Object.keys(shares).length === 1);
      queued.creditorId = null;
    } else {
      queue.push({
        debtorId,
        creditorId,
        amount: unpaid,
        isRent,
        ...(reason ? { reason } : {}),
      });
    }
  }
}

function chargePlayer(
  state: RoomState,
  debtor: Player,
  amount: number,
  creditorId: string | null,
  reason: string,
  options?: { silentShortfall?: boolean; isRent?: boolean }
): { paidNow: number; unpaid: number } {
  const cleanAmount = Math.max(0, Math.floor(amount));
  if (cleanAmount <= 0) return { paidNow: 0, unpaid: 0 };

  const isRent = Boolean(options?.isRent);
  // Transfer only liquid cash immediately to prevent phantom money creation on bankruptcy.
  const paidNow = Math.max(0, Math.min(Math.max(0, debtor.balance), cleanAmount));
  const unpaid = cleanAmount - paidNow;

  if (paidNow > 0) {
    debtor.balance -= paidNow;
    pushDelta(state, debtor.id, -paidNow, reason);

    if (creditorId) {
      const creditor = state.players.find((p) => p.id === creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.balance += paidNow;
        if (isRent) {
          creditor.stats.rentCollected += paidNow;
          debtor.stats.rentPaid += paidNow;
        }
        pushDelta(state, creditor.id, paidNow, reason);
      }
    }
  }

  if (unpaid > 0) {
    addDebtShare(state, debtor.id, creditorId, unpaid, isRent, reason);

    if (!options?.silentShortfall) {
      const paidPart =
        paidNow > 0 ? `, оплачено ${formatMoney(paidNow)} из ${formatMoney(cleanAmount)}` : '';
      pushEventMessage(
        state,
        `У ${debtor.name} не хватает ${formatMoney(unpaid)} (${reason}${paidPart}) — нужен залог или продажа филиалов.`
      );
    }
  }

  return { paidNow, unpaid };
}

function checkClearDebt(state: RoomState, player: Player): void {
  const debt = state.pendingDebt;
  if (!debt || debt.debtorId !== player.id) return;
  if (player.balance <= 0) return;

  if (debt.requireFullPayment) {
    if (player.balance < debt.amount) return;
    const pay = debt.amount;
    player.balance -= pay;
    const label = debt.reason ?? 'Погашение долга';
    pushDelta(state, player.id, -pay, label);
    if (debt.creditorId) {
      const creditor = state.players.find((p) => p.id === debt.creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.balance += pay;
        if (debt.isRent) {
          creditor.stats.rentCollected += pay;
          player.stats.rentPaid += pay;
        }
        pushDelta(state, creditor.id, pay, label);
      }
    }
    state.pendingDebt = null;
    pushEventMessage(
      state,
      `${player.name} полностью оплатил «${label}» (${formatMoney(pay)}).`
    );
    promoteNextPendingDebt(state);
    return;
  }

  const pay = Math.min(player.balance, debt.amount);
  if (pay <= 0) return;

  player.balance -= pay;
  pushDelta(state, player.id, -pay, 'Погашение долга');

  if (debt.creditorShares) {
    let remainingPay = pay;
    // Settle player creditors first, then the Bank, preserving exact shares
    const orderedKeys = Object.keys(debt.creditorShares).sort((a, b) =>
      a === BANK_DEBT_KEY ? 1 : b === BANK_DEBT_KEY ? -1 : 0
    );
    for (const key of orderedKeys) {
      if (remainingPay <= 0) break;
      const owed = debt.creditorShares[key] ?? 0;
      if (owed <= 0) continue;
      const slice = Math.min(remainingPay, owed);
      debt.creditorShares[key] = owed - slice;
      remainingPay -= slice;

      if (key !== BANK_DEBT_KEY) {
        const creditor = state.players.find((p) => p.id === key);
        if (creditor && !creditor.bankrupt) {
          creditor.balance += slice;
          if (debt.isRent) {
            creditor.stats.rentCollected += slice;
            player.stats.rentPaid += slice;
          }
          pushDelta(state, creditor.id, slice, 'Погашение долга');
        }
      }
    }
    normalizePendingDebt(state);
  } else {
    debt.amount -= pay;
    if (debt.creditorId) {
      const creditor = state.players.find((p) => p.id === debt.creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.balance += pay;
        if (debt.isRent) {
          creditor.stats.rentCollected += pay;
          player.stats.rentPaid += pay;
        }
        pushDelta(state, creditor.id, pay, 'Погашение долга');
      }
    }
    if (debt.amount <= 0) {
      state.pendingDebt = null;
    }
  }

  if (!state.pendingDebt) {
    pushEventMessage(state, `${player.name} полностью погасил долг (${formatMoney(pay)}).`);
    promoteNextPendingDebt(state);
  } else {
    pushEventMessage(
      state,
      `${player.name} погасил ${formatMoney(pay)} долга, осталось ${formatMoney(state.pendingDebt.amount)}.`
    );
  }
}

export function payPendingDebt(state: RoomState, playerId: string): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'Партия не активна.' };
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const debt = state.pendingDebt;
  if (!debt || debt.debtorId !== playerId) {
    return { ok: false, error: 'Активной задолженности нет.' };
  }
  const player = state.players.find((p) => p.id === playerId && !p.bankrupt);
  if (!player) return { ok: false, error: 'Игрок недоступен.' };
  if (player.balance < debt.amount) {
    return {
      ok: false,
      error: `Не хватает ${formatMoney(debt.amount - Math.max(0, player.balance))} для полной оплаты.`,
    };
  }
  checkClearDebt(state, player);
  return { ok: true };
}

function sendPlayerToJail(
  state: RoomState,
  player: Player,
  reason: string,
  silent = false,
  arrivedViaRoll = false,
  pauseMs = 900
): void {
  const from = player.position;
  const prevMove = state.lastMove;
  const preserveLeg1 =
    arrivedViaRoll &&
    prevMove?.playerId === player.id &&
    !prevMove.isTeleport &&
    prevMove.to === from;
  player.position = JAIL_INDEX;
  player.inJail = true;
  player.jailTurns = 0;
  player.doublesStreak = 0;
  state.lastMove = {
    id: makeId('mv'),
    playerId: player.id,
    from: preserveLeg1 ? prevMove!.from : from,
    to: JAIL_INDEX,
    viaTileIndex: preserveLeg1 ? from : undefined,
    cardPauseMs: preserveLeg1 ? pauseMs : undefined,
    passedGo: preserveLeg1 ? prevMove!.passedGo : false,
    dice: state.dice,
    isDouble: false,
    isTeleport: true,
    timestamp: Date.now(),
  };
  if (!silent) {
    pushEventMessage(state, `${player.name} отправлен в тюрьму (${reason}, без бонуса за Старт).`);
  }
  state.turnPhase = 'awaiting_end_turn';
}

function getEligibleAuctionBidders(state: RoomState, excludePlayerId?: string): string[] {
  const total = state.players.length;
  const eligible: string[] = [];
  for (let offset = 1; offset <= total; offset += 1) {
    const candidate = state.players[(state.currentTurnIndex + offset) % total];
    if (candidate && !candidate.bankrupt && candidate.id !== excludePlayerId) {
      eligible.push(candidate.id);
    }
  }
  return eligible;
}

function openAuctionForTile(
  state: RoomState,
  tileIndex: number,
  canRollAgain: boolean,
  reasonPrefix?: string,
  excludePlayerId?: string
): boolean {
  const tile = getBoardTiles(state.deckId)[tileIndex];
  const startPrice = tile?.price ?? 100 * ECONOMY_SCALE;
  const eligibleBidders = getEligibleAuctionBidders(state, excludePlayerId);
  if (eligibleBidders.length === 0) {
    state.turnPhase = canRollAgain ? 'awaiting_roll' : 'awaiting_end_turn';
    return false;
  }

  state.auction = {
    tileIndex,
    highestBid: startPrice,
    highestBidderId: null,
    activeBidderIds: eligibleBidders,
    currentTurnBidderId: eligibleBidders[0],
    startedAt: Date.now(),
  };
  state.turnPhase = 'awaiting_auction';
  pushEventMessage(
    state,
    `${reasonPrefix ? `${reasonPrefix} ` : ''}Открыт аукцион за «${tile?.name ?? tileIndex}» — старт с ${formatMoney(startPrice)}.`
  );
  return true;
}

function resolveTileLanding(
  state: RoomState,
  player: Player,
  diceSum: number,
  canRollAgain: boolean,
  rng: EngineRng,
  rentOptions?: {
    transportMultiplier?: number;
    forceUtilityMultiplier?: number;
    utilityRoll?: [number, number];
  },
  now = Date.now()
): void {
  const tiles = getBoardTiles(state.deckId);
  const tile = tiles[player.position];
  const hasActiveDebt = state.pendingDebt?.debtorId === player.id;

  if (!tile) {
    state.turnPhase = canRollAgain && !hasActiveDebt ? 'awaiting_roll' : 'awaiting_end_turn';
    return;
  }

  if (tile.kind === 'go' || tile.kind === 'jail') {
    state.turnPhase = canRollAgain && !hasActiveDebt ? 'awaiting_roll' : 'awaiting_end_turn';
    return;
  }

  if (tile.kind === 'dice_bet') {
    if (hasActiveDebt || player.balance < DICE_BET_STAKE) {
      pushEventMessage(
        state,
        `${player.name} в «Джекпоте» — недостаточно средств (${formatMoney(DICE_BET_STAKE)}), ставка пропущена.`
      );
      state.turnPhase = canRollAgain && !hasActiveDebt ? 'awaiting_roll' : 'awaiting_end_turn';
      return;
    }
    state.turnPhase = 'awaiting_dice_bet';
    return;
  }

  if (tile.kind === 'go_to_jail') {
    sendPlayerToJail(state, player, 'клетка «В тюрьму»', false, true, 900);
    return;
  }

  if (tile.kind === 'tax') {
    const tax = tile.taxAmount ?? 100 * ECONOMY_SCALE;
    if (player.balance >= tax && !hasActiveDebt) {
      chargePlayer(state, player, tax, null, tile.name, {
        silentShortfall: true,
      });
      pushEventMessage(state, `${player.name} оплатил «${tile.name}»: ${formatMoney(tax)}.`);
      state.turnPhase = canRollAgain ? 'awaiting_roll' : 'awaiting_end_turn';
      return;
    }

    if (!state.pendingDebt) {
      // Do NOT drain partial cash and release turn — require full tax payment before moving on
      state.pendingDebt = {
        debtorId: player.id,
        creditorId: null,
        amount: tax,
        isRent: false,
        requireFullPayment: true,
        reason: tile.name,
      };
      const shortfall = Math.max(0, tax - Math.max(0, player.balance));
      pushEventMessage(
        state,
        `${player.name} начислен «${tile.name}» ${formatMoney(tax)} — требуется полная оплата (не хватает ${formatMoney(shortfall)}).`
      );
    } else {
      state.pendingDebt.requireFullPayment = false;
      addDebtShare(state, player.id, null, tax, false);
      pushEventMessage(
        state,
        `${player.name} начислен «${tile.name}» ${formatMoney(tax)} — требуется полная оплата.`
      );
    }
    state.turnPhase = 'awaiting_end_turn';
    return;
  }

  if (tile.kind === 'chance' || tile.kind === 'chest') {
    const card = drawCardFromDeck(state, tile.kind, rng);
    applyCardEffect(state, player, card, diceSum, canRollAgain, rng, now);
    return;
  }

  const prop = state.properties[tile.index];
  if (!prop) {
    state.turnPhase = canRollAgain && !hasActiveDebt ? 'awaiting_roll' : 'awaiting_end_turn';
    return;
  }

  if (!prop.ownerId) {
    // Cannot buy unowned assets while owing mandatory debt (e.g. 3rd-turn jail bail)
    if (hasActiveDebt) {
      state.turnPhase = 'awaiting_end_turn';
      return;
    }
    state.turnPhase = 'awaiting_decision';
    return;
  }

  if (prop.ownerId === player.id) {
    state.turnPhase = canRollAgain && !hasActiveDebt ? 'awaiting_roll' : 'awaiting_end_turn';
    return;
  }

  if (prop.mortgaged) {
    pushEventMessage(state, `«${tile.name}» в залоге — аренда не взимается.`);
    state.turnPhase = canRollAgain && !hasActiveDebt ? 'awaiting_roll' : 'awaiting_end_turn';
    return;
  }

  const rent = calculateRent(state, tile.index, diceSum, rentOptions);
  const owner = state.players.find((p) => p.id === prop.ownerId);
  if (rent > 0 && owner) {
    const { paidNow, unpaid } = chargePlayer(state, player, rent, owner.id, `Аренда: ${tile.name}`, {
      silentShortfall: true,
      isRent: true,
    });
    state.lastRentEvent = {
      id: makeId('rnt'),
      tileIndex: tile.index,
      payerId: player.id,
      ownerId: owner.id,
      amount: rent,
      timestamp: Date.now(),
    };
    const bonusNote =
      rentOptions?.transportMultiplier && rentOptions.transportMultiplier > 1
        ? ' (×2 по карте «Шанс»)'
        : rentOptions?.forceUtilityMultiplier
        ? rentOptions.utilityRoll
          ? ` (бросок ${rentOptions.utilityRoll[0]}+${rentOptions.utilityRoll[1]}, ${formatMoney(rentOptions.forceUtilityMultiplier)}× кубики)`
          : ` (${formatMoney(rentOptions.forceUtilityMultiplier)}× кубики)`
        : '';
    if (unpaid === 0) {
      pushEventMessage(
        state,
        `${player.name} оплатил аренду ${formatMoney(rent)} игроку ${owner.name} за «${tile.name}»${bonusNote}.`
      );
    } else {
      pushEventMessage(
        state,
        `${player.name} должен ${formatMoney(rent)} игроку ${owner.name} за «${tile.name}»${bonusNote} — оплачено ${formatMoney(paidNow)}, не хватает ${formatMoney(unpaid)}.`
      );
    }
  }
  state.turnPhase =
    canRollAgain && state.pendingDebt?.debtorId !== player.id
      ? 'awaiting_roll'
      : 'awaiting_end_turn';
}

function applyCardEffect(
  state: RoomState,
  player: Player,
  card: CardEffect,
  diceSum: number,
  canRollAgain: boolean,
  rng: EngineRng,
  now = Date.now()
): void {
  const econForCardText = syncLateGameEconomyEvents(state, now);
  let effectiveDescription = card.description;
  if (!econForCardText.goBonusActive && card.type === 'move') {
    if (card.targetIndex === 0) {
      effectiveDescription =
        card.deck === 'chest'
          ? 'Вернитесь на клетку «Старт» (бонус «Старта» отключён после 50 мин).'
          : 'Перейдите на клетку «Старт» (бонус «Старта» отключён после 50 мин).';
    } else if (effectiveDescription.includes('За «Старт»')) {
      effectiveDescription = effectiveDescription.replace(
        /За «Старт» — [^.]+\./,
        'Бонус «Старта» отключён (50+ мин).'
      );
    }
  }

  state.activeCard = {
    ...card,
    description: effectiveDescription,
    drawnByPlayerId: player.id,
    drawnAt: now,
  };

  const deckLabel = card.deck === 'chance' ? 'Шанс' : 'Казна';
  const tiles = getBoardTiles(state.deckId);

  switch (card.type) {
    case 'money': {
      const amount = card.amount ?? 0;
      if (amount > 0) {
        player.balance += amount;
        pushDelta(state, player.id, amount, card.title);
        pushEventMessage(
          state,
          `${player.name} вытянул «${deckLabel}» — ${card.title}: получил ${formatMoney(amount)}.`
        );
        checkClearDebt(state, player);
      } else if (amount < 0) {
        const cost = Math.abs(amount);
        const { paidNow, unpaid } = chargePlayer(state, player, cost, null, card.title, {
          silentShortfall: true,
        });
        if (unpaid === 0) {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: оплатил ${formatMoney(cost)}.`
          );
        } else {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: к оплате ${formatMoney(cost)} (оплачено ${formatMoney(paidNow)}, не хватает ${formatMoney(unpaid)}).`
          );
        }
      }
      state.turnPhase =
        canRollAgain && state.pendingDebt?.debtorId !== player.id
          ? 'awaiting_roll'
          : 'awaiting_end_turn';
      break;
    }
    case 'jail_free': {
      player.jailFreeCards += 1;
      player.jailFreeDecks = [...(player.jailFreeDecks ?? []), card.deck];
      pushEventMessage(
        state,
        `${player.name} вытянул «${deckLabel}» — ${card.title}: получил карту освобождения из тюрьмы.`
      );
      state.turnPhase =
        canRollAgain && state.pendingDebt?.debtorId !== player.id
          ? 'awaiting_roll'
          : 'awaiting_end_turn';
      break;
    }
    case 'jail': {
      pushEventMessage(
        state,
        `${player.name} вытянул «${deckLabel}» — ${card.title}: отправлен в тюрьму без бонуса за Старт.`
      );
      sendPlayerToJail(state, player, card.title, true, true, 1400);
      break;
    }
    case 'collect_all': {
      const amount = card.amount ?? 50 * ECONOMY_SCALE;
      const others = state.players.filter((o) => o.id !== player.id && !o.bankrupt);
      let totalCollected = 0;
      let totalUnpaid = 0;
      const debtors: string[] = [];

      for (const other of others) {
        const { paidNow, unpaid } = chargePlayer(state, other, amount, player.id, card.title, {
          silentShortfall: true,
          isRent: false,
        });
        totalCollected += paidNow;
        if (unpaid > 0) {
          totalUnpaid += unpaid;
          debtors.push(`${other.name} (${formatMoney(unpaid)})`);
        }
      }

      if (others.length > 0) {
        if (totalUnpaid === 0) {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: собрал ${formatMoney(totalCollected)} (по ${formatMoney(amount)} с ${others.length} ${others.length === 1 ? 'игрока' : 'игроков'}).`
          );
        } else {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: собрал ${formatMoney(totalCollected)}, должны доплатить: ${debtors.join(', ')}.`
          );
        }
        if (totalCollected > 0) {
          checkClearDebt(state, player);
        }
      } else {
        pushEventMessage(state, `${player.name} вытянул «${deckLabel}» — ${card.title}.`);
      }

      state.turnPhase =
        canRollAgain && state.pendingDebt?.debtorId !== player.id
          ? 'awaiting_roll'
          : 'awaiting_end_turn';
      break;
    }
    case 'pay_all': {
      const amount = card.amount ?? 50 * ECONOMY_SCALE;
      const others = state.players.filter((o) => o.id !== player.id && !o.bankrupt);
      const totalOwed = amount * others.length;
      let totalPaid = 0;
      let totalUnpaid = 0;

      if (others.length === 1) {
        const res = chargePlayer(state, player, amount, others[0].id, card.title, {
          silentShortfall: true,
          isRent: false,
        });
        totalPaid = res.paidNow;
        totalUnpaid = res.unpaid;
      } else if (others.length > 1) {
        const availableCash = Math.max(0, player.balance);
        if (availableCash >= totalOwed) {
          for (const other of others) {
            const res = chargePlayer(state, player, amount, other.id, card.title, {
              silentShortfall: true,
              isRent: false,
            });
            totalPaid += res.paidNow;
          }
        } else {
          // Distribute all available liquid cash evenly to opponents (zero leakage to Bank),
          // and track exact per-opponent unpaid shares in pendingDebt.
          const baseShare = Math.floor(availableCash / others.length);
          let extraCents = availableCash - baseShare * others.length;
          for (const other of others) {
            const paidShare = Math.min(amount, baseShare + (extraCents > 0 ? 1 : 0));
            if (extraCents > 0 && paidShare > baseShare) extraCents -= 1;
            const unpaidShare = amount - paidShare;
            if (paidShare > 0) {
              player.balance -= paidShare;
              other.balance += paidShare;
              totalPaid += paidShare;
              pushDelta(state, player.id, -paidShare, card.title);
              pushDelta(state, other.id, paidShare, card.title);
            }
            if (unpaidShare > 0) {
              addDebtShare(state, player.id, other.id, unpaidShare, false);
              totalUnpaid += unpaidShare;
            }
          }
        }
      }

      if (others.length > 0) {
        if (totalUnpaid === 0) {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: выплатил по ${formatMoney(amount)} каждому игроку (всего ${formatMoney(totalOwed)}).`
          );
        } else {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: к выплате ${formatMoney(totalOwed)} (оплачено ${formatMoney(totalPaid)}, не хватает ${formatMoney(totalUnpaid)}).`
          );
        }
      } else {
        pushEventMessage(state, `${player.name} вытянул «${deckLabel}» — ${card.title}.`);
      }
      state.turnPhase =
        canRollAgain && state.pendingDebt?.debtorId !== player.id
          ? 'awaiting_roll'
          : 'awaiting_end_turn';
      break;
    }
    case 'repairs': {
      const perHouse = card.perHouse ?? 25 * ECONOMY_SCALE;
      const perHotel = card.perHotel ?? 100 * ECONOMY_SCALE;
      let total = 0;
      let housesCount = 0;
      let hotelsCount = 0;
      for (const prop of Object.values(state.properties)) {
        if (prop.ownerId === player.id) {
          if (prop.houses === 5) {
            total += perHotel;
            hotelsCount += 1;
          } else if (prop.houses > 0) {
            total += prop.houses * perHouse;
            housesCount += prop.houses;
          }
        }
      }
      if (total > 0) {
        const parts: string[] = [];
        if (housesCount > 0) parts.push(pluralRu(housesCount, 'филиал', 'филиала', 'филиалов'));
        if (hotelsCount > 0) parts.push(pluralRu(hotelsCount, 'холдинг', 'холдинга', 'холдингов'));
        const breakdown = parts.join(', ');
        const { paidNow, unpaid } = chargePlayer(state, player, total, null, card.title, {
          silentShortfall: true,
        });
        if (unpaid === 0) {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: оплатил ${formatMoney(total)} (${breakdown}).`
          );
        } else {
          pushEventMessage(
            state,
            `${player.name} вытянул «${deckLabel}» — ${card.title}: к оплате ${formatMoney(total)} (${breakdown}), оплачено ${formatMoney(paidNow)}, не хватает ${formatMoney(unpaid)}.`
          );
        }
      } else {
        pushEventMessage(
          state,
          `${player.name} вытянул «${deckLabel}» — ${card.title}: филиалов нет, оплата не требуется.`
        );
      }
      state.turnPhase =
        canRollAgain && state.pendingDebt?.debtorId !== player.id
          ? 'awaiting_roll'
          : 'awaiting_end_turn';
      break;
    }
    case 'move': {
      const target = card.targetIndex ?? 0;
      const from = player.position;
      const prevMove = state.lastMove;
      const preserveLeg1 =
        prevMove?.playerId === player.id && !prevMove.isTeleport && prevMove.to === from;
      const passedGo = target < from;
      player.position = target;
      const targetTileName = tiles[target]?.name ?? String(target);
      const crossedGo = passedGo || target === 0;
      const econ = syncLateGameEconomyEvents(state, now);
      const gotGoSalary = crossedGo && econ.goBonusActive;
      if (crossedGo) {
        player.stats.lapsPassed = (player.stats.lapsPassed ?? 0) + 1;
      }
      if (gotGoSalary) {
        player.balance += GO_SALARY;
        pushDelta(state, player.id, GO_SALARY, 'Прохождение «Старта»');
      }
      const goNote = crossedGo
        ? gotGoSalary
          ? ` (+${formatMoney(GO_SALARY)} за Старт)`
          : ' (бонус Старта отключён после 50 мин)'
        : '';
      pushEventMessage(
        state,
        `${player.name} вытянул «${deckLabel}» — ${card.title}: перешёл на «${targetTileName}»${goNote}.`
      );
      if (gotGoSalary) {
        checkClearDebt(state, player);
      }
      state.lastMove = {
        id: makeId('mv'),
        playerId: player.id,
        from: preserveLeg1 ? prevMove!.from : from,
        to: target,
        viaTileIndex: preserveLeg1 ? from : undefined,
        cardPauseMs: preserveLeg1 ? 1400 : undefined,
        passedGo: (preserveLeg1 ? prevMove!.passedGo : false) || gotGoSalary,
        dice: state.dice,
        isDouble: canRollAgain,
        timestamp: now,
      };
      resolveTileLanding(state, player, diceSum, canRollAgain, rng, undefined, now);
      break;
    }
    case 'move_nearest': {
      const kind = card.nearestKind ?? 'transport';
      const from = player.position;
      const prevMove = state.lastMove;
      const preserveLeg1 =
        prevMove?.playerId === player.id && !prevMove.isTeleport && prevMove.to === from;
      let target = from;
      for (let offset = 1; offset <= BOARD_SIZE; offset += 1) {
        const candidate = (from + offset) % BOARD_SIZE;
        if (tiles[candidate]?.kind === kind) {
          target = candidate;
          break;
        }
      }
      const passedGo = target < from;
      player.position = target;
      const targetTileName = tiles[target]?.name ?? String(target);
      const econ = syncLateGameEconomyEvents(state, now);
      const gotGoSalary = passedGo && econ.goBonusActive;
      if (passedGo) {
        player.stats.lapsPassed = (player.stats.lapsPassed ?? 0) + 1;
      }
      if (gotGoSalary) {
        player.balance += GO_SALARY;
        pushDelta(state, player.id, GO_SALARY, 'Прохождение «Старта»');
      }
      const goNote = passedGo
        ? gotGoSalary
          ? ` (+${formatMoney(GO_SALARY)} за Старт)`
          : ' (бонус Старта отключён после 50 мин)'
        : '';
      pushEventMessage(
        state,
        `${player.name} вытянул «${deckLabel}» — ${card.title}: перешёл к «${targetTileName}»${goNote}.`
      );
      if (gotGoSalary) {
        checkClearDebt(state, player);
      }
      state.lastMove = {
        id: makeId('mv'),
        playerId: player.id,
        from: preserveLeg1 ? prevMove!.from : from,
        to: target,
        viaTileIndex: preserveLeg1 ? from : undefined,
        cardPauseMs: preserveLeg1 ? 1400 : undefined,
        passedGo: (preserveLeg1 ? prevMove!.passedGo : false) || gotGoSalary,
        dice: state.dice,
        isDouble: canRollAgain,
        timestamp: now,
      };
      let effectiveDiceSum = diceSum;
      let rentOptions: {
        transportMultiplier?: number;
        forceUtilityMultiplier?: number;
        utilityRoll?: [number, number];
      };
      if (kind === 'transport') {
        rentOptions = { transportMultiplier: card.rentMultiplier ?? 2 };
      } else {
        const targetProp = state.properties[target];
        const isOwnedByOther = Boolean(
          targetProp?.ownerId && targetProp.ownerId !== player.id && !targetProp.mortgaged
        );
        if (isOwnedByOther) {
          const u1 = rng.die();
          const u2 = rng.die();
          effectiveDiceSum = u1 + u2;
          rentOptions = {
            forceUtilityMultiplier: card.rentMultiplier ?? UTILITY_BOTH_MULTIPLIER,
            utilityRoll: [u1, u2],
          };
        } else {
          rentOptions = {
            forceUtilityMultiplier: card.rentMultiplier ?? UTILITY_BOTH_MULTIPLIER,
          };
        }
      }
      resolveTileLanding(state, player, effectiveDiceSum, canRollAgain, rng, rentOptions, now);
      break;
    }
    case 'move_relative': {
      const steps = card.steps ?? -3;
      const from = player.position;
      const prevMove = state.lastMove;
      const preserveLeg1 =
        prevMove?.playerId === player.id && !prevMove.isTeleport && prevMove.to === from;
      const to = (from + steps + BOARD_SIZE) % BOARD_SIZE;
      player.position = to;
      const targetTileName = tiles[to]?.name ?? String(to);
      const dirText =
        steps < 0
          ? `отступил на ${Math.abs(steps)} кл. назад`
          : `продвинулся на ${steps} кл. вперёд`;
      pushEventMessage(
        state,
        `${player.name} вытянул «${deckLabel}» — ${card.title}: ${dirText} → «${targetTileName}».`
      );
      state.lastMove = {
        id: makeId('mv'),
        playerId: player.id,
        from: preserveLeg1 ? prevMove!.from : from,
        to,
        viaTileIndex: preserveLeg1 ? from : undefined,
        cardPauseMs: preserveLeg1 ? 1400 : undefined,
        leg2Backward: steps < 0,
        passedGo: preserveLeg1 ? prevMove!.passedGo : false,
        dice: state.dice,
        isDouble: canRollAgain,
        isTeleport: !preserveLeg1,
        timestamp: now,
      };
      resolveTileLanding(state, player, diceSum, canRollAgain, rng, undefined, now);
      break;
    }
  }
}

export function rollDice(
  state: RoomState,
  playerId: string,
  rng: EngineRng = defaultRng,
  now = Date.now()
): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'Партия не активна.' };
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас ход другого игрока.' };
  if (state.turnPhase !== 'awaiting_roll') return { ok: false, error: 'Бросок сейчас недоступен.' };
  if (state.pendingDebt) {
    return {
      ok: false,
      error:
        state.pendingDebt.debtorId === playerId
          ? 'Сначала погасите задолженность.'
          : 'Ожидание погашения задолженности другим игроком.',
    };
  }

  // If the match crossed 90m while idle on awaiting_roll, charge crisis tax before rolling
  applyLateGameCrisisTaxIfNeeded(state, current, now);
  const crisisDebt = ((): RoomState['pendingDebt'] => state.pendingDebt)();
  if (crisisDebt && crisisDebt.debtorId === playerId) {
    return { ok: true };
  }

  const d1 = rng.die();
  const d2 = rng.die();
  const sum = d1 + d2;
  const isDouble = d1 === d2;

  state.dice = [d1, d2];
  state.activeCard = null;
  state.lastRentEvent = null;
  state.lastDiceBetResult = null;
  current.stats.turnsTaken += 1;

  if (current.inJail) {
    if (isDouble) {
      current.inJail = false;
      current.jailTurns = 0;
      current.doublesStreak = 0;
      pushEventMessage(state, `${current.name} выбросил дубль (${d1}+${d2}) и вышел из тюрьмы!`);
      movePlayerForward(state, current, sum, false, rng, now);
      return { ok: true };
    }
    current.jailTurns += 1;
    if (current.jailTurns >= 3) {
      current.inJail = false;
      current.jailTurns = 0;
      const { paidNow, unpaid } = chargePlayer(
        state,
        current,
        JAIL_BAIL,
        null,
        'Залог за выход из тюрьмы',
        { silentShortfall: true }
      );
      if (unpaid === 0) {
        pushEventMessage(
          state,
          `${current.name} оплатил обязательный залог ${formatMoney(JAIL_BAIL)} и вышел из тюрьмы (${d1}+${d2}).`
        );
      } else {
        pushEventMessage(
          state,
          `${current.name} вышел из тюрьмы (${d1}+${d2}) с обязательным залогом ${formatMoney(JAIL_BAIL)} (оплачено ${formatMoney(paidNow)}, не хватает ${formatMoney(unpaid)}).`
        );
      }
      movePlayerForward(state, current, sum, false, rng, now);
      return { ok: true };
    }
    state.lastMove = {
      id: makeId('mv'),
      playerId: current.id,
      from: current.position,
      to: current.position,
      passedGo: false,
      dice: state.dice,
      isDouble: false,
      isTeleport: true,
      timestamp: now,
    };
    pushEventMessage(
      state,
      `${current.name} выбросил ${d1}+${d2} и остаётся в тюрьме (попытка ${current.jailTurns}/3).`
    );
    state.turnPhase = 'awaiting_end_turn';
    return { ok: true };
  }

  if (isDouble) {
    current.doublesStreak += 1;
    if (current.doublesStreak >= 3) {
      sendPlayerToJail(state, current, 'три дубля подряд');
      return { ok: true };
    }
  } else {
    current.doublesStreak = 0;
  }

  movePlayerForward(state, current, sum, isDouble, rng, now);
  return { ok: true };
}

function movePlayerForward(
  state: RoomState,
  player: Player,
  steps: number,
  canRollAgain: boolean,
  rng: EngineRng,
  now = Date.now()
): void {
  const from = player.position;
  const rawTo = from + steps;
  const passedGo = rawTo >= BOARD_SIZE;
  const to = rawTo % BOARD_SIZE;
  player.position = to;

  let awardedGoBonus = false;
  if (passedGo) {
    const econ = syncLateGameEconomyEvents(state, now);
    const landedExactlyOnGo = to === 0;
    player.stats.lapsPassed = (player.stats.lapsPassed ?? 0) + 1;
    if (econ.goBonusActive) {
      const payout = landedExactlyOnGo ? GO_SALARY + GO_EXACT_BONUS : GO_SALARY;
      awardedGoBonus = true;
      player.balance += payout;
      pushDelta(
        state,
        player.id,
        payout,
        landedExactlyOnGo ? 'Точная остановка на «Старте»' : 'Прохождение «Старта»'
      );
      checkClearDebt(state, player);
      if (landedExactlyOnGo) {
        pushEventMessage(
          state,
          `${player.name} остановился точно на «Старте» и получил ${formatMoney(payout)} (+${formatMoney(GO_EXACT_BONUS)} бонус)!`
        );
      } else {
        pushEventMessage(state, `${player.name} прошёл «Старт» и получил ${formatMoney(GO_SALARY)}.`);
      }
    } else {
      pushEventMessage(
        state,
        landedExactlyOnGo
          ? `${player.name} остановился на «Старте» — бонус отключён (50+ мин).`
          : `${player.name} прошёл «Старт» — бонус отключён (50+ мин).`
      );
    }
  }

  state.lastMove = {
    id: makeId('mv'),
    playerId: player.id,
    from,
    to,
    passedGo: awardedGoBonus,
    dice: state.dice,
    isDouble: canRollAgain,
    timestamp: now,
  };

  const tiles = getBoardTiles(state.deckId);
  const landed = tiles[to];
  pushEventMessage(
    state,
    `${player.name} выбросил ${state.dice[0]}+${state.dice[1]}${canRollAgain ? ' (дубль!)' : ''} → «${landed?.name ?? to}».`
  );

  resolveTileLanding(state, player, steps, canRollAgain, rng, undefined, now);
}

export function payJailBail(state: RoomState, playerId: string): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (!current.inJail || state.turnPhase !== 'awaiting_roll') {
    return { ok: false, error: 'Оплата залога сейчас недоступна.' };
  }
  if (state.pendingDebt) {
    return {
      ok: false,
      error:
        state.pendingDebt.debtorId === playerId
          ? 'Сначала погасите задолженность.'
          : 'Ожидание погашения задолженности другим игроком.',
    };
  }
  if (current.balance < JAIL_BAIL) {
    return { ok: false, error: 'Недостаточно средств для залога.' };
  }
  current.balance -= JAIL_BAIL;
  current.inJail = false;
  current.jailTurns = 0;
  pushDelta(state, current.id, -JAIL_BAIL, 'Залог из тюрьмы');
  pushEventMessage(state, `${current.name} внёс залог ${formatMoney(JAIL_BAIL)} и вышел на свободу.`);
  return { ok: true };
}

export function useJailFreeCard(state: RoomState, playerId: string): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (state.pendingDebt) {
    return {
      ok: false,
      error:
        state.pendingDebt.debtorId === playerId
          ? 'Сначала погасите задолженность.'
          : 'Ожидание погашения задолженности другим игроком.',
    };
  }
  if (!current.inJail || current.jailFreeCards <= 0 || state.turnPhase !== 'awaiting_roll') {
    return { ok: false, error: 'Карта освобождения недоступна.' };
  }
  current.jailFreeCards -= 1;
  const returnedDeck = current.jailFreeDecks?.shift() ?? 'chance';
  returnJailFreeCardToDeck(state, returnedDeck);
  current.inJail = false;
  current.jailTurns = 0;
  pushEventMessage(state, `${current.name} использовал карту освобождения и вышел из тюрьмы.`);
  return { ok: true };
}

export function buyCurrentProperty(state: RoomState, playerId: string): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (state.turnPhase !== 'awaiting_decision') {
    return { ok: false, error: 'Нет корпорации для покупки.' };
  }
  if (state.pendingDebt) {
    return {
      ok: false,
      error:
        state.pendingDebt.debtorId === playerId
          ? 'Сначала погасите задолженность.'
          : 'Ожидание погашения задолженности другим игроком.',
    };
  }
  const tiles = getBoardTiles(state.deckId);
  const tile = tiles[current.position];
  const prop = state.properties[current.position];
  if (!tile || !tile.price || !prop || prop.ownerId) {
    return { ok: false, error: 'Этот актив нельзя купить.' };
  }
  if (current.balance < tile.price) {
    return { ok: false, error: 'Недостаточно средств для покупки.' };
  }

  current.balance -= tile.price;
  current.stats.propertiesBought += 1;
  prop.ownerId = current.id;
  pushDelta(state, current.id, -tile.price, `Покупка: ${tile.name}`);
  pushEventMessage(state, `${current.name} приобрёл «${tile.name}» за ${formatMoney(tile.price)}.`);

  announceMonopolyIfCompleted(state, current, tile.group);

  const canRollAgain =
    state.dice[0] === state.dice[1] && current.doublesStreak > 0 && !current.inJail;
  state.turnPhase = canRollAgain ? 'awaiting_roll' : 'awaiting_end_turn';
  return { ok: true };
}

export function playDiceBet(
  state: RoomState,
  playerId: string,
  rawPicks: number[],
  rng: EngineRng = defaultRng
): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'Партия не активна.' };
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (state.turnPhase !== 'awaiting_dice_bet') {
    return { ok: false, error: 'Ставка в «Джекпоте» сейчас недоступна.' };
  }
  if (!Array.isArray(rawPicks)) {
    return { ok: false, error: 'Выберите от 1 до 3 чисел на кубике.' };
  }
  const uniquePicks = [...new Set(rawPicks.filter((n) => Number.isInteger(n) && n >= 1 && n <= 6))].sort(
    (a, b) => a - b
  );
  if (uniquePicks.length < 1 || uniquePicks.length > 3 || uniquePicks.length !== rawPicks.length) {
    return { ok: false, error: 'Выберите от 1 до 3 разных чисел от 1 до 6.' };
  }
  if (current.balance < DICE_BET_STAKE) {
    return { ok: false, error: `Для участия нужно минимум ${formatMoney(DICE_BET_STAKE)}.` };
  }

  const rolled = rng.die();
  const won = uniquePicks.includes(rolled);
  const reward = getDiceBetReward(uniquePicks.length);
  const delta = won ? reward : -DICE_BET_STAKE;

  current.balance += delta;
  pushDelta(state, current.id, delta, 'Джекпот');
  state.activeCard = null;
  state.lastRentEvent = null;
  state.lastDiceBetResult = {
    id: makeId('dbet'),
    playerId: current.id,
    picks: uniquePicks,
    rolled,
    won,
    delta,
    timestamp: Date.now(),
  };

  if (won) {
    pushEventMessage(
      state,
      `${current.name} в «Джекпоте» поставил на [${uniquePicks.join(', ')}], выпало ${rolled} — выигрыш +${formatMoney(reward)}!`
    );
  } else {
    pushEventMessage(
      state,
      `${current.name} в «Джекпоте» поставил на [${uniquePicks.join(', ')}], выпало ${rolled} — проигрыш −${formatMoney(DICE_BET_STAKE)}.`
    );
  }

  const canRollAgain =
    state.dice[0] === state.dice[1] && current.doublesStreak > 0 && !current.inJail;
  state.turnPhase = canRollAgain ? 'awaiting_roll' : 'awaiting_end_turn';
  return { ok: true };
}

export function skipDiceBet(state: RoomState, playerId: string): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'Партия не активна.' };
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (state.turnPhase !== 'awaiting_dice_bet') {
    return { ok: false, error: 'Ставка в «Джекпоте» сейчас недоступна.' };
  }

  pushEventMessage(state, `${current.name} пропустил «Джекпот».`);
  const canRollAgain =
    state.dice[0] === state.dice[1] && current.doublesStreak > 0 && !current.inJail;
  state.turnPhase = canRollAgain ? 'awaiting_roll' : 'awaiting_end_turn';
  return { ok: true };
}

function advanceOrConcludeAuction(
  state: RoomState,
  lastActorIndex: number,
  actorRemoved: boolean
): void {
  const auction = state.auction;
  if (!auction) return;

  const oldIds = auction.activeBidderIds;
  const startPos =
    oldIds.length === 0
      ? 0
      : actorRemoved
      ? lastActorIndex % oldIds.length
      : (lastActorIndex + 1) % oldIds.length;

  const ordered = [...oldIds.slice(startPos), ...oldIds.slice(0, startPos)];
  const keptSet = new Set<string>();

  for (const id of ordered) {
    const p = state.players.find((pl) => pl.id === id);
    if (!p || p.bankrupt) continue;
    keptSet.add(id);
  }

  if (keptSet.size !== auction.activeBidderIds.length) {
    auction.activeBidderIds = auction.activeBidderIds.filter((id) => keptSet.has(id));
  }

  if (
    auction.activeBidderIds.length === 0 ||
    (auction.activeBidderIds.length === 1 &&
      auction.highestBidderId === auction.activeBidderIds[0])
  ) {
    concludeAuction(state);
    return;
  }

  auction.currentTurnBidderId =
    ordered.find((id) => keptSet.has(id)) ?? auction.activeBidderIds[0];
}

export function startAuction(state: RoomState, playerId: string): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (state.turnPhase !== 'awaiting_decision') {
    return { ok: false, error: 'Аукцион сейчас недоступен.' };
  }
  const tileIndex = current.position;
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId) return { ok: false, error: 'Корпорация уже занята.' };

  const canRollAgain =
    state.dice[0] === state.dice[1] && current.doublesStreak > 0 && !current.inJail;

  openAuctionForTile(state, tileIndex, canRollAgain, undefined, current.id);
  return { ok: true };
}

export function placeAuctionBid(
  state: RoomState,
  playerId: string,
  amount: number
): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const auction = state.auction;
  if (!auction || state.turnPhase !== 'awaiting_auction') {
    return { ok: false, error: 'Аукцион не активен.' };
  }
  if (auction.currentTurnBidderId !== playerId) {
    return { ok: false, error: 'Сейчас очередь другого участника аукциона.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, error: 'Игрок недоступен.' };

  const requiredBid = auction.highestBid + AUCTION_BID_STEP;
  if (!Number.isInteger(amount) || amount !== requiredBid) {
    return {
      ok: false,
      error: `Следующая ставка — ${formatMoney(requiredBid)} (+${formatMoney(AUCTION_BID_STEP)}).`,
    };
  }
  const bid = amount;
  if (bid > player.balance) {
    return { ok: false, error: 'Ставка превышает ваш баланс.' };
  }

  auction.highestBid = bid;
  auction.highestBidderId = player.id;
  pushEventMessage(state, `Аукцион: ${player.name} поднял ставку до ${formatMoney(bid)}.`);

  if (auction.activeBidderIds.length <= 1) {
    concludeAuction(state);
    return { ok: true };
  }

  const idx = auction.activeBidderIds.indexOf(player.id);
  advanceOrConcludeAuction(state, idx, false);
  return { ok: true };
}

export function passAuction(state: RoomState, playerId: string): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const auction = state.auction;
  if (!auction || state.turnPhase !== 'awaiting_auction') {
    return { ok: false, error: 'Аукцион не активен.' };
  }
  if (auction.currentTurnBidderId !== playerId) {
    return { ok: false, error: 'Сейчас очередь другого участника.' };
  }
  const passer = state.players.find((p) => p.id === playerId);
  if (passer) {
    pushEventMessage(state, `Аукцион: ${passer.name} спасовал.`);
  }
  const idx = auction.activeBidderIds.indexOf(playerId);
  auction.activeBidderIds = auction.activeBidderIds.filter((id) => id !== playerId);

  advanceOrConcludeAuction(state, idx, true);
  return { ok: true };
}

function concludeAuction(state: RoomState): void {
  const auction = state.auction;
  if (!auction) return;
  const tile = getBoardTiles(state.deckId)[auction.tileIndex];
  const prop = state.properties[auction.tileIndex];

  if (auction.highestBidderId && auction.highestBid > 0 && prop) {
    const winner = state.players.find((p) => p.id === auction.highestBidderId && !p.bankrupt);
    if (winner && winner.balance >= auction.highestBid) {
      winner.balance -= auction.highestBid;
      winner.stats.propertiesBought += 1;
      prop.ownerId = winner.id;
      pushDelta(state, winner.id, -auction.highestBid, `Аукцион: ${tile?.name ?? ''}`);
      pushEventMessage(
        state,
        `${winner.name} выиграл аукцион за «${tile?.name ?? ''}» (${formatMoney(auction.highestBid)}).`
      );
      announceMonopolyIfCompleted(state, winner, tile?.group);
    } else {
      pushEventMessage(state, `Аукцион за «${tile?.name ?? ''}» завершён без покупателя.`);
    }
  } else {
    pushEventMessage(state, `Аукцион за «${tile?.name ?? ''}» завершён без покупателя.`);
  }

  state.auction = null;
  const current = getCurrentPlayer(state);
  const canRollAgain =
    Boolean(current) &&
    state.dice[0] === state.dice[1] &&
    (current?.doublesStreak ?? 0) > 0 &&
    !current?.inJail;
  state.turnPhase = canRollAgain ? 'awaiting_roll' : 'awaiting_end_turn';
}

export function buildHouse(
  state: RoomState,
  playerId: string,
  tileIndex: number
): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const info = getTileActionInfo(state, playerId, tileIndex);
  if (!info.canBuild) {
    return { ok: false, error: info.buildReason ?? 'Открытие филиала недоступно.' };
  }
  const player = state.players.find((p) => p.id === playerId)!;
  const tile = getBoardTiles(state.deckId)[tileIndex]!;
  const prop = state.properties[tileIndex]!;

  player.balance -= tile.houseCost!;
  prop.houses += 1;
  if (tile.group) {
    state.builtGroupsThisTurn = [...(state.builtGroupsThisTurn ?? []), tile.group];
  }
  const label = prop.houses === 5 ? 'холдинг' : `филиал #${prop.houses}`;
  pushDelta(state, player.id, -tile.houseCost!, `Развитие: ${tile.name}`);
  pushEventMessage(
    state,
    `${player.name} открыл ${label} в «${tile.name}» за ${formatMoney(tile.houseCost!)}.`
  );
  return { ok: true };
}

export function sellHouse(
  state: RoomState,
  playerId: string,
  tileIndex: number
): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const info = getTileActionInfo(state, playerId, tileIndex);
  if (!info.canSell) {
    return { ok: false, error: info.sellReason ?? 'Продажа филиала недоступна.' };
  }
  const player = state.players.find((p) => p.id === playerId)!;
  const tile = getBoardTiles(state.deckId)[tileIndex]!;
  const prop = state.properties[tileIndex]!;

  const soldLabel = prop.houses === 5 ? 'холдинг' : 'филиал';
  const refund = Math.floor(tile.houseCost! / 2);
  prop.houses -= 1;
  player.balance += refund;
  pushDelta(state, player.id, refund, `Продажа филиала: ${tile.name}`);
  pushEventMessage(
    state,
    `${player.name} продал ${soldLabel} в «${tile.name}» (+${formatMoney(refund)}).`
  );
  checkClearDebt(state, player);
  return { ok: true };
}

export function mortgageProperty(
  state: RoomState,
  playerId: string,
  tileIndex: number
): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const info = getTileActionInfo(state, playerId, tileIndex);
  if (!info.canMortgage) {
    return { ok: false, error: info.mortgageReason ?? 'Залог недоступен.' };
  }
  const player = state.players.find((p) => p.id === playerId)!;
  const tile = getBoardTiles(state.deckId)[tileIndex]!;
  const prop = state.properties[tileIndex]!;

  prop.mortgaged = true;
  prop.mortgageTurnsLeft = MORTGAGE_EXPIRY_TURNS;
  player.balance += info.mortgageValue;
  pushDelta(state, player.id, info.mortgageValue, `Залог: ${tile.name}`);
  pushEventMessage(
    state,
    `${player.name} заложил «${tile.name}» (+${formatMoney(info.mortgageValue)}, на выкуп ${pluralRu(MORTGAGE_EXPIRY_TURNS, 'ход', 'хода', 'ходов')}).`
  );
  checkClearDebt(state, player);
  return { ok: true };
}

export function unmortgageProperty(
  state: RoomState,
  playerId: string,
  tileIndex: number
): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const info = getTileActionInfo(state, playerId, tileIndex);
  if (!info.canUnmortgage) {
    return { ok: false, error: info.unmortgageReason ?? 'Выкуп недоступен.' };
  }
  const player = state.players.find((p) => p.id === playerId)!;
  const tile = getBoardTiles(state.deckId)[tileIndex]!;
  const prop = state.properties[tileIndex]!;

  prop.mortgaged = false;
  prop.mortgageTurnsLeft = undefined;
  player.balance -= info.unmortgageCost;
  pushDelta(state, player.id, -info.unmortgageCost, `Выкуп: ${tile.name}`);
  pushEventMessage(state, `${player.name} выкупил «${tile.name}» за ${formatMoney(info.unmortgageCost)}.`);
  return { ok: true };
}

export function proposeTrade(
  state: RoomState,
  fromPlayerId: string,
  toPlayerId: string,
  offerCash: number,
  requestCash: number,
  offerProperties: number[],
  requestProperties: number[]
): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'Игра не активна.' };
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  if (state.turnPhase === 'awaiting_auction') {
    return { ok: false, error: 'Во время аукциона обмен недоступен.' };
  }
  if (fromPlayerId === toPlayerId) return { ok: false, error: 'Нельзя торговать с собой.' };
  const from = state.players.find((p) => p.id === fromPlayerId && !p.bankrupt);
  const to = state.players.find((p) => p.id === toPlayerId && !p.bankrupt);
  if (!from || !to) return { ok: false, error: 'Участник сделки недоступен.' };

  if (!Array.isArray(offerProperties) || !Array.isArray(requestProperties)) {
    return { ok: false, error: 'Некорректный список активов.' };
  }
  if (
    !Number.isInteger(offerCash) ||
    !Number.isInteger(requestCash) ||
    offerCash < 0 ||
    requestCash < 0
  ) {
    return { ok: false, error: 'Сумма сделки должна быть целым неотрицательным числом.' };
  }
  const cleanOfferCash = offerCash;
  const cleanRequestCash = requestCash;
  if (cleanOfferCash > from.balance) return { ok: false, error: 'У вас недостаточно средств.' };
  if (cleanRequestCash > to.balance) {
    return { ok: false, error: `У ${to.name} недостаточно средств для этой суммы.` };
  }
  if (
    cleanOfferCash === 0 &&
    cleanRequestCash === 0 &&
    offerProperties.length === 0 &&
    requestProperties.length === 0
  ) {
    return { ok: false, error: 'Добавьте деньги или корпорации в сделку.' };
  }

  const duplicatePending = state.trades.some(
    (t) => t.status === 'pending' && t.fromPlayerId === fromPlayerId && t.toPlayerId === toPlayerId
  );
  if (duplicatePending) {
    return { ok: false, error: 'У вас уже есть активное предложение этому игроку.' };
  }

  for (const idx of offerProperties) {
    if (!isTileTradable(state, fromPlayerId, idx)) {
      return {
        ok: false,
        error: 'Нельзя передать корпорацию, если в её отрасли есть филиалы.',
      };
    }
  }
  for (const idx of requestProperties) {
    if (!isTileTradable(state, toPlayerId, idx)) {
      return {
        ok: false,
        error: 'Запрошенная корпорация недоступна (в её отрасли есть филиалы).',
      };
    }
  }

  const uniqueOfferProps = [...new Set(offerProperties)];
  const uniqueRequestProps = [...new Set(requestProperties)];

  const balanceCheck = evaluateTradeBalance(
    state,
    cleanOfferCash,
    cleanRequestCash,
    uniqueOfferProps,
    uniqueRequestProps
  );
  if (!balanceCheck.isValid) {
    return {
      ok: false,
      error:
        balanceCheck.reason ??
        'Разница в сумме обмена не должна превышать ×2.',
    };
  }

  state.trades.push({
    id: makeId('trd'),
    fromPlayerId,
    toPlayerId,
    offerCash: cleanOfferCash,
    requestCash: cleanRequestCash,
    offerProperties: uniqueOfferProps,
    requestProperties: uniqueRequestProps,
    status: 'pending',
    createdAt: Date.now(),
  });
  pushEventMessage(
    state,
    `${from.name} предложил обмен ${to.name}: ${formatTradeSide(state, cleanOfferCash, uniqueOfferProps)} ⇄ ${formatTradeSide(state, cleanRequestCash, uniqueRequestProps)}.`
  );
  return { ok: true };
}

export function respondTrade(
  state: RoomState,
  playerId: string,
  tradeId: string,
  accept: boolean
): ActionResult {
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const trade = state.trades.find((t) => t.id === tradeId && t.status === 'pending');
  if (!trade) return { ok: false, error: 'Сделка не найдена.' };

  if (!accept && (trade.toPlayerId === playerId || trade.fromPlayerId === playerId)) {
    const actor = state.players.find((p) => p.id === playerId);
    const otherId = trade.fromPlayerId === playerId ? trade.toPlayerId : trade.fromPlayerId;
    const other = state.players.find((p) => p.id === otherId);
    trade.status = trade.fromPlayerId === playerId ? 'cancelled' : 'declined';
    pushEventMessage(
      state,
      trade.status === 'cancelled'
        ? `${actor?.name ?? 'Игрок'} отменил предложение обмена для ${other?.name ?? 'игрока'}.`
        : `${actor?.name ?? 'Игрок'} отклонил обмен от ${other?.name ?? 'игрока'}.`
    );
    return { ok: true };
  }

  if (trade.toPlayerId !== playerId) {
    return { ok: false, error: 'Принять сделку может только получатель.' };
  }
  if (state.turnPhase === 'awaiting_auction') {
    return { ok: false, error: 'Нельзя принять обмен во время активного аукциона.' };
  }

  const from = state.players.find((p) => p.id === trade.fromPlayerId && !p.bankrupt);
  const to = state.players.find((p) => p.id === trade.toPlayerId && !p.bankrupt);
  if (!from || !to) {
    trade.status = 'cancelled';
    return { ok: false, error: 'Участник сделки выбыл.' };
  }
  if (from.balance < trade.offerCash || to.balance < trade.requestCash) {
    return { ok: false, error: 'Недостаточно средств у одной из сторон.' };
  }
  for (const idx of trade.offerProperties) {
    if (!isTileTradable(state, from.id, idx)) {
      return { ok: false, error: 'Активы сделки больше не актуальны.' };
    }
  }
  for (const idx of trade.requestProperties) {
    if (!isTileTradable(state, to.id, idx)) {
      return { ok: false, error: 'Активы сделки больше не актуальны.' };
    }
  }

  from.balance = from.balance - trade.offerCash + trade.requestCash;
  to.balance = to.balance - trade.requestCash + trade.offerCash;
  const netFrom = trade.requestCash - trade.offerCash;
  if (netFrom !== 0) {
    pushDelta(state, from.id, netFrom, 'Обмен активами');
    pushDelta(state, to.id, -netFrom, 'Обмен активами');
  }
  const tiles = getBoardTiles(state.deckId);
  const toGainedGroups = new Set<PropertyGroup>();
  const fromGainedGroups = new Set<PropertyGroup>();
  for (const idx of trade.offerProperties) {
    state.properties[idx].ownerId = to.id;
    const g = tiles[idx]?.group;
    if (g) toGainedGroups.add(g);
  }
  for (const idx of trade.requestProperties) {
    state.properties[idx].ownerId = from.id;
    const g = tiles[idx]?.group;
    if (g) fromGainedGroups.add(g);
  }

  trade.status = 'accepted';
  pushEventMessage(
    state,
    `${to.name} принял обмен с ${from.name}: ${formatTradeSide(state, trade.offerCash, trade.offerProperties)} ⇄ ${formatTradeSide(state, trade.requestCash, trade.requestProperties)}.`
  );
  for (const g of toGainedGroups) announceMonopolyIfCompleted(state, to, g);
  for (const g of fromGainedGroups) announceMonopolyIfCompleted(state, from, g);
  checkClearDebt(state, from);
  checkClearDebt(state, to);

  // Cancel any other pending trades that are now invalidated by asset ownership or cash changes
  for (const other of state.trades) {
    if (other.status !== 'pending' || other.id === trade.id) continue;
    const oFrom = state.players.find((p) => p.id === other.fromPlayerId && !p.bankrupt);
    const oTo = state.players.find((p) => p.id === other.toPlayerId && !p.bankrupt);
    const invalid =
      !oFrom ||
      !oTo ||
      oFrom.balance < other.offerCash ||
      oTo.balance < other.requestCash ||
      other.offerProperties.some((idx) => !isTileTradable(state, oFrom.id, idx)) ||
      other.requestProperties.some((idx) => !isTileTradable(state, oTo.id, idx));
    if (invalid) {
      other.status = 'cancelled';
    }
  }
  return { ok: true };
}

function reassignDebtCreditorToBank(state: RoomState, eliminatedCreditorId: string): void {
  const debt = state.pendingDebt;
  if (debt) {
    if (debt.creditorShares && debt.creditorShares[eliminatedCreditorId]) {
      const share = debt.creditorShares[eliminatedCreditorId];
      delete debt.creditorShares[eliminatedCreditorId];
      debt.creditorShares[BANK_DEBT_KEY] = (debt.creditorShares[BANK_DEBT_KEY] ?? 0) + share;
      normalizePendingDebt(state);
    } else if (debt.creditorId === eliminatedCreditorId) {
      debt.creditorId = null;
      debt.isRent = false;
    }
  }
  if (state.pendingDebtQueue && state.pendingDebtQueue.length > 0) {
    state.pendingDebtQueue = state.pendingDebtQueue.filter(
      (q) => q.debtorId !== eliminatedCreditorId
    );
    for (const q of state.pendingDebtQueue) {
      if (q.creditorShares && q.creditorShares[eliminatedCreditorId]) {
        const share = q.creditorShares[eliminatedCreditorId];
        delete q.creditorShares[eliminatedCreditorId];
        q.creditorShares[BANK_DEBT_KEY] = (q.creditorShares[BANK_DEBT_KEY] ?? 0) + share;
      } else if (q.creditorId === eliminatedCreditorId) {
        q.creditorId = null;
        q.isRent = false;
      }
    }
  }
}

export function declareBankruptcy(
  state: RoomState,
  playerId: string,
  now = Date.now()
): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'Игра не активна.' };
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, error: 'Игрок уже банкрот.' };

  const activeDebt = state.pendingDebt?.debtorId === playerId ? state.pendingDebt : null;
  const debtShares = activeDebt?.creditorShares ?? null;
  const playerCreditorEntries = debtShares
    ? Object.entries(debtShares)
        .filter(([key, val]) => key !== BANK_DEBT_KEY && val > 0)
        .map(([id, owed]) => ({
          player: state.players.find((p) => p.id === id && !p.bankrupt) ?? null,
          owed,
        }))
        .filter((entry): entry is { player: Player; owed: number } => Boolean(entry.player))
    : [];

  const singleCreditorId = activeDebt?.creditorId ?? null;
  const creditor =
    singleCreditorId
      ? state.players.find((p) => p.id === singleCreditorId && !p.bankrupt) ?? null
      : !debtShares?.[BANK_DEBT_KEY] && playerCreditorEntries.length === 1
      ? playerCreditorEntries[0].player
      : null;

  const tiles = getBoardTiles(state.deckId);

  let liquidatedBranchCash = 0;
  let transferredAssetsCount = 0;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId === player.id) {
      const tile = tiles[Number(idxStr)];
      if (prop.houses > 0 && tile?.houseCost) {
        liquidatedBranchCash += Math.floor(tile.houseCost / 2) * prop.houses;
      }
      prop.houses = 0;
      if (creditor) {
        prop.ownerId = creditor.id;
        if (prop.mortgaged) {
          prop.mortgageTurnsLeft = MORTGAGE_EXPIRY_TURNS;
        }
        transferredAssetsCount += 1;
      } else {
        prop.ownerId = null;
        prop.mortgaged = false;
        prop.mortgageTurnsLeft = undefined;
      }
    }
  }

  const remainingCash = Math.max(0, player.balance);
  const totalLiquidPool = remainingCash + liquidatedBranchCash;
  player.bankrupt = true;
  player.balance = 0;

  if (creditor) {
    if (totalLiquidPool > 0) {
      creditor.balance += totalLiquidPool;
      if (activeDebt?.isRent) {
        const rentPortion = Math.min(totalLiquidPool, activeDebt.amount);
        creditor.stats.rentCollected += rentPortion;
        player.stats.rentPaid += rentPortion;
      }
      pushDelta(state, creditor.id, totalLiquidPool, `Ликвидация активов ${player.name}`);
    }
    if (player.jailFreeCards > 0) {
      creditor.jailFreeCards += player.jailFreeCards;
      creditor.jailFreeDecks = [
        ...(creditor.jailFreeDecks ?? []),
        ...(player.jailFreeDecks ?? []),
      ];
    }
  } else {
    if (totalLiquidPool > 0 && playerCreditorEntries.length > 0) {
      let poolLeft = totalLiquidPool;
      const totalOwedPlayers = playerCreditorEntries.reduce((s, e) => s + e.owed, 0);
      for (const entry of playerCreditorEntries) {
        if (poolLeft <= 0) break;
        const share =
          totalLiquidPool >= totalOwedPlayers
            ? entry.owed
            : Math.min(poolLeft, Math.floor((totalLiquidPool * entry.owed) / totalOwedPlayers));
        if (share > 0) {
          entry.player.balance += share;
          poolLeft -= share;
          pushDelta(state, entry.player.id, share, `Ликвидация активов ${player.name}`);
        }
      }
    }
    if (player.jailFreeDecks && player.jailFreeDecks.length > 0) {
      for (const deckKind of player.jailFreeDecks) {
        returnJailFreeCardToDeck(state, deckKind);
      }
    }
  }

  player.jailFreeCards = 0;
  player.jailFreeDecks = [];

  if (state.pendingDebt?.debtorId === player.id) {
    state.pendingDebt = null;
  }
  reassignDebtCreditorToBank(state, player.id);
  promoteNextPendingDebt(state);

  for (const trade of state.trades) {
    if (
      trade.status === 'pending' &&
      (trade.fromPlayerId === player.id || trade.toPlayerId === player.id)
    ) {
      trade.status = 'cancelled';
    }
  }

  if (creditor) {
    pushEventMessage(
      state,
      `${player.name} объявил банкротство: ${creditor.name} получил ${pluralRu(transferredAssetsCount, 'актив', 'актива', 'активов')}${
        totalLiquidPool > 0 ? ` и ${formatMoney(totalLiquidPool)}` : ''
      }.`
    );
  } else {
    pushEventMessage(state, `${player.name} объявил банкротство — активы возвращены в банк.`);
  }

  if (checkVictory(state)) {
    state.kickVote = null;
    return { ok: true };
  }

  reconcileKickVoteOnPlayerEliminated(state, player.id, now);

  // Clean up any active auction if the bankrupt player was participating
  if (state.turnPhase === 'awaiting_auction' && state.auction) {
    const auction = state.auction;
    const wasInAuction = auction.activeBidderIds.includes(player.id);
    if (auction.highestBidderId === player.id) {
      auction.highestBidderId = null;
      auction.highestBid = tiles[auction.tileIndex]?.price ?? 100 * ECONOMY_SCALE;
    }
    if (wasInAuction) {
      const idx = auction.activeBidderIds.indexOf(player.id);
      auction.activeBidderIds = auction.activeBidderIds.filter((id) => id !== player.id);
      advanceOrConcludeAuction(state, idx, true);
    }
  }

  const current = getCurrentPlayer(state);
  if (current?.id === player.id) {
    advanceTurn(state, now);
  }
  return { ok: true };
}

function executeKickPlayer(state: RoomState, targetPlayerId: string, now = Date.now()): void {
  const target = state.players.find((p) => p.id === targetPlayerId);
  if (!target || target.bankrupt) {
    state.kickVote = null;
    return;
  }

  const tiles = getBoardTiles(state.deckId);
  let releasedCount = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === target.id) {
      prop.ownerId = null;
      prop.houses = 0;
      prop.mortgaged = false;
      prop.mortgageTurnsLeft = undefined;
      releasedCount += 1;
    }
  }

  if (target.jailFreeDecks && target.jailFreeDecks.length > 0) {
    for (const deckKind of target.jailFreeDecks) {
      returnJailFreeCardToDeck(state, deckKind);
    }
  }

  target.bankrupt = true;
  target.balance = 0;
  target.inJail = false;
  target.jailTurns = 0;
  target.doublesStreak = 0;
  target.jailFreeCards = 0;
  target.jailFreeDecks = [];

  if (state.pendingDebt?.debtorId === target.id) {
    state.pendingDebt = null;
  }
  reassignDebtCreditorToBank(state, target.id);
  promoteNextPendingDebt(state);

  for (const trade of state.trades) {
    if (
      trade.status === 'pending' &&
      (trade.fromPlayerId === target.id || trade.toPlayerId === target.id)
    ) {
      trade.status = 'cancelled';
    }
  }

  if (state.hostId === target.id) {
    const nextHost =
      state.players.find((p) => !p.isBot && !p.bankrupt && p.id !== target.id) ??
      state.players.find((p) => !p.isBot && p.id !== target.id);
    if (nextHost) {
      state.hostId = nextHost.id;
    }
  }

  state.kickVote = null;
  pushEventMessage(
    state,
    releasedCount > 0
      ? `${target.name} исключён голосованием — освобождено ${pluralRu(releasedCount, 'актив', 'актива', 'активов')}.`
      : `${target.name} исключён голосованием — все карточки освобождены.`
  );

  if (checkVictory(state)) {
    return;
  }

  // Clean up any active auction if the kicked player was participating
  if (state.turnPhase === 'awaiting_auction' && state.auction) {
    const auction = state.auction;
    const wasInAuction = auction.activeBidderIds.includes(target.id);
    if (auction.highestBidderId === target.id) {
      auction.highestBidderId = null;
      auction.highestBid = tiles[auction.tileIndex]?.price ?? 100 * ECONOMY_SCALE;
    }
    if (wasInAuction) {
      const idx = auction.activeBidderIds.indexOf(target.id);
      auction.activeBidderIds = auction.activeBidderIds.filter((id) => id !== target.id);
      advanceOrConcludeAuction(state, idx, true);
    }
  }

  const current = getCurrentPlayer(state);
  if (current?.id === target.id) {
    advanceTurn(state, now);
  }
}

function reconcileKickVoteOnPlayerEliminated(
  state: RoomState,
  eliminatedPlayerId: string,
  now = Date.now()
): void {
  const vote = state.kickVote;
  if (!vote) return;
  if (vote.targetPlayerId === eliminatedPlayerId) {
    state.kickVote = null;
    return;
  }
  if (!vote.eligibleVoterIds.includes(eliminatedPlayerId)) return;

  vote.eligibleVoterIds = vote.eligibleVoterIds.filter((id) => id !== eliminatedPlayerId);
  delete vote.votes[eliminatedPlayerId];

  if (vote.eligibleVoterIds.length === 0) {
    state.kickVote = null;
    return;
  }

  vote.requiredYes = Math.floor(vote.eligibleVoterIds.length / 2) + 1;
  const yesCount = vote.eligibleVoterIds.filter((id) => vote.votes[id] === 'yes').length;
  const noCount = vote.eligibleVoterIds.filter((id) => vote.votes[id] === 'no').length;

  if (yesCount >= vote.requiredYes) {
    executeKickPlayer(state, vote.targetPlayerId);
  } else if (noCount > vote.eligibleVoterIds.length - vote.requiredYes) {
    const target = state.players.find((p) => p.id === vote.targetPlayerId);
    state.kickVote = null;
    state.kickCooldowns = {
      ...(state.kickCooldowns ?? {}),
      [vote.targetPlayerId]: now + KICK_VOTE_COOLDOWN_MS,
    };
    if (target) {
      pushEventMessage(state, `Голосование за исключение ${target.name} не прошло.`);
    }
  }
}

export function canNominateKick(
  state: RoomState,
  initiatorId: string,
  targetPlayerId: string,
  now = Date.now()
): ActionResult {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Голосование доступно только во время партии.' };
  }
  const initiator = state.players.find((p) => p.id === initiatorId);
  if (!initiator || initiator.bankrupt || initiator.isBot) {
    return { ok: false, error: 'Вы не можете запустить голосование.' };
  }
  const target = state.players.find((p) => p.id === targetPlayerId);
  if (!target || target.bankrupt || target.id === initiator.id) {
    return { ok: false, error: 'Нельзя выставить этого игрока на кик.' };
  }
  if (state.kickVote) {
    return { ok: false, error: 'Уже идёт другое голосование за исключение.' };
  }
  const cooldownUntil = state.kickCooldowns?.[targetPlayerId] ?? 0;
  if (cooldownUntil > now) {
    const secLeft = Math.max(1, Math.ceil((cooldownUntil - now) / 1000));
    return {
      ok: false,
      error: `Повторно выставить ${target.name} можно через ${secLeft} сек.`,
    };
  }
  const eligibleVoterIds = state.players
    .filter((p) => !p.bankrupt && !p.isBot && p.id !== targetPlayerId)
    .map((p) => p.id);
  if (eligibleVoterIds.length === 0) {
    return { ok: false, error: 'Нет участников для голосования.' };
  }
  if (eligibleVoterIds.length === 1 && !target.isBot && target.connected) {
    return { ok: false, error: 'В игре 1 на 1 нельзя кикнуть подключённого соперника.' };
  }
  return { ok: true };
}

export function startKickVote(
  state: RoomState,
  initiatorId: string,
  targetPlayerId: string,
  now = Date.now()
): ActionResult {
  const check = canNominateKick(state, initiatorId, targetPlayerId, now);
  if (!check.ok) return check;

  const initiator = state.players.find((p) => p.id === initiatorId)!;
  const target = state.players.find((p) => p.id === targetPlayerId)!;
  const eligibleVoterIds = state.players
    .filter((p) => !p.bankrupt && !p.isBot && p.id !== targetPlayerId)
    .map((p) => p.id);
  const requiredYes = Math.floor(eligibleVoterIds.length / 2) + 1;

  state.kickVote = {
    id: makeId('kick'),
    targetPlayerId,
    initiatorPlayerId: initiatorId,
    eligibleVoterIds,
    votes: { [initiatorId]: 'yes' },
    requiredYes,
    startedAt: now,
  };

  if (requiredYes <= 1) {
    executeKickPlayer(state, targetPlayerId);
    return { ok: true };
  }

  pushEventMessage(
    state,
    `${initiator.name} выставил ${target.name} на кик — нужно ${pluralRu(requiredYes, 'голос', 'голоса', 'голосов')} «За» (все карточки будут освобождены).`
  );
  return { ok: true };
}

export function castKickVote(
  state: RoomState,
  voterId: string,
  choice: 'yes' | 'no',
  now = Date.now()
): ActionResult {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Партия не активна.' };
  }
  const vote = state.kickVote;
  if (!vote) {
    return { ok: false, error: 'Активного голосования нет.' };
  }
  if (!vote.eligibleVoterIds.includes(voterId)) {
    return { ok: false, error: 'Вы не участвуете в этом голосовании.' };
  }
  if (vote.votes[voterId]) {
    return { ok: false, error: 'Вы уже проголосовали.' };
  }

  vote.votes[voterId] = choice;
  const voter = state.players.find((p) => p.id === voterId);
  const target = state.players.find((p) => p.id === vote.targetPlayerId);
  const yesCount = vote.eligibleVoterIds.filter((id) => vote.votes[id] === 'yes').length;
  const noCount = vote.eligibleVoterIds.filter((id) => vote.votes[id] === 'no').length;

  if (yesCount >= vote.requiredYes) {
    executeKickPlayer(state, vote.targetPlayerId);
    return { ok: true };
  }

  if (noCount > vote.eligibleVoterIds.length - vote.requiredYes) {
    state.kickVote = null;
    state.kickCooldowns = {
      ...(state.kickCooldowns ?? {}),
      [vote.targetPlayerId]: now + KICK_VOTE_COOLDOWN_MS,
    };
    pushEventMessage(
      state,
      `Голосование за исключение ${target?.name ?? 'игрока'} отклонено (${voter?.name ?? 'игрок'} — против).`
    );
    return { ok: true };
  }

  pushEventMessage(
    state,
    `Голосование за кик ${target?.name ?? 'игрока'}: ${voter?.name ?? 'игрок'} — ${
      choice === 'yes' ? '«За»' : '«Против»'
    } (${yesCount}/${vote.requiredYes}).`
  );
  return { ok: true };
}

export function cancelKickVote(state: RoomState, requesterId: string): ActionResult {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Партия не активна.' };
  }
  const vote = state.kickVote;
  if (!vote) {
    return { ok: false, error: 'Активного голосования нет.' };
  }
  if (vote.initiatorPlayerId !== requesterId) {
    return { ok: false, error: 'Отменить голосование может только инициатор.' };
  }
  const initiator = state.players.find((p) => p.id === requesterId);
  const target = state.players.find((p) => p.id === vote.targetPlayerId);
  state.kickVote = null;
  pushEventMessage(
    state,
    `${initiator?.name ?? 'Игрок'} отменил голосование за исключение ${target?.name ?? 'игрока'}.`
  );
  return { ok: true };
}

export function endTurn(state: RoomState, playerId: string, now = Date.now()): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'Игра не активна.' };
  if (state.pause) return { ok: false, error: 'Игра на паузе.' };
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return { ok: false, error: 'Сейчас не ваш ход.' };
  if (state.turnPhase !== 'awaiting_end_turn') {
    return { ok: false, error: 'Сначала завершите текущее действие.' };
  }
  if (state.pendingDebt) {
    return {
      ok: false,
      error:
        state.pendingDebt.debtorId === playerId
          ? 'Погасите долг (продайте филиалы, заложите активы или объявите банкротство).'
          : 'Ожидание погашения задолженности другим игроком.',
    };
  }

  // Decrement mortgage expiry timers once per completed owner turn
  const tiles = getBoardTiles(state.deckId);
  const expiredTileIndices: number[] = [];
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId === current.id && prop.mortgaged) {
      const tileIndex = Number(idxStr);
      const nextTurns = (prop.mortgageTurnsLeft ?? MORTGAGE_EXPIRY_TURNS) - 1;
      if (nextTurns <= 0) {
        prop.ownerId = null;
        prop.mortgaged = false;
        prop.houses = 0;
        prop.mortgageTurnsLeft = undefined;
        expiredTileIndices.push(tileIndex);
        const tile = tiles[tileIndex];
        pushEventMessage(
          state,
          `Залог «${tile?.name ?? tileIndex}» (${current.name}) истёк — корпорация вернулась в банк.`
        );
      } else {
        prop.mortgageTurnsLeft = nextTurns;
      }
    }
  }

  if (expiredTileIndices.length > 0) {
    const expiredSet = new Set(expiredTileIndices);
    for (const trade of state.trades) {
      if (
        trade.status === 'pending' &&
        (trade.offerProperties.some((i) => expiredSet.has(i)) ||
          trade.requestProperties.some((i) => expiredSet.has(i)))
      ) {
        trade.status = 'cancelled';
      }
    }
  }

  current.doublesStreak = 0;
  advanceTurn(state, now);
  return { ok: true };
}

function advanceTurn(state: RoomState, now = Date.now()): void {
  const total = state.players.length;
  for (let step = 1; step <= total; step += 1) {
    const nextIndex = (state.currentTurnIndex + step) % total;
    if (!state.players[nextIndex].bankrupt) {
      if (nextIndex <= state.currentTurnIndex) {
        state.round += 1;
      }
      state.currentTurnIndex = nextIndex;
      state.turnPhase = 'awaiting_roll';
      state.builtGroupsThisTurn = [];
      state.lateTaxChargedThisTurn = false;
      applyLateGameCrisisTaxIfNeeded(state, state.players[nextIndex], now);
      return;
    }
  }
}

export function checkVictory(state: RoomState): boolean {
  const solvent = state.players.filter((p) => !p.bankrupt);
  if (solvent.length <= 1 && state.players.length >= 2) {
    const winner = solvent[0] ?? state.players[0];
    state.status = 'finished';
    state.turnDeadlineAt = null;
    state.pause = null;
    state.pendingDebt = null;
    state.pendingDebtQueue = [];
    const durationSec = state.startedAt
      ? Math.max(1, Math.round((Date.now() - state.startedAt) / 1000))
      : 0;
    const standings = [...state.players]
      .map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        netWorth: p.bankrupt ? 0 : computeNetWorth(state, p.id),
        propertiesCount: Object.values(state.properties).filter((pr) => pr.ownerId === p.id).length,
        lapsPassed: p.stats.lapsPassed ?? 0,
        rentCollected: p.stats.rentCollected ?? 0,
        bankrupt: p.bankrupt,
      }))
      .sort((a, b) => Number(a.bankrupt) - Number(b.bankrupt) || b.netWorth - a.netWorth);

    const snapshot: GameSnapshot = {
      winnerId: winner.id,
      winnerName: winner.name,
      winnerColor: winner.color,
      rounds: state.round,
      durationSec,
      standings,
    };
    state.finishedSnapshot = snapshot;
    pushEventMessage(state, `Победа! ${winner.name} стал главным монополистом!`);
    return true;
  }
  return false;
}

function evaluateBotTileValue(
  state: RoomState,
  botId: string,
  otherId: string,
  tileIndex: number,
  isReceiving: boolean
): number {
  const tiles = getBoardTiles(state.deckId);
  const tile = tiles[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile?.price) return 0;

  let weight = prop?.mortgaged ? 0.55 : 1.0;

  if (tile.group && tile.kind === 'property') {
    const groupIndices = getGroupTileIndices(state.deckId, tile.group);
    const botOwned = groupIndices.filter((i) => state.properties[i]?.ownerId === botId).length;
    const otherOwned = groupIndices.filter((i) => state.properties[i]?.ownerId === otherId).length;

    if (isReceiving) {
      // Completing bot's own monopoly is high priority
      if (botOwned + 1 >= groupIndices.length) weight *= 1.55;
      else if (botOwned > 0) weight *= 1.2;
    } else {
      // Strongly resist giving away a tile that completes opponent's monopoly
      if (otherOwned + 1 >= groupIndices.length) weight *= 1.85;
      else if (otherOwned > 0) weight *= 1.25;
    }
  }

  return Math.round(tile.price * weight);
}

export function runBotStep(
  state: RoomState,
  rng: EngineRng = defaultRng,
  now = Date.now()
): boolean {
  if (state.status !== 'playing' || state.pause) return false;

  const botTrade = state.trades.find((t) => {
    if (t.status !== 'pending') return false;
    const recipient = state.players.find((p) => p.id === t.toPlayerId);
    return Boolean(recipient?.isBot);
  });
  if (botTrade) {
    const offeredVal =
      botTrade.offerCash +
      botTrade.offerProperties.reduce(
        (acc, idx) =>
          acc + evaluateBotTileValue(state, botTrade.toPlayerId, botTrade.fromPlayerId, idx, true),
        0
      );
    const requestedVal =
      botTrade.requestCash +
      botTrade.requestProperties.reduce(
        (acc, idx) =>
          acc + evaluateBotTileValue(state, botTrade.toPlayerId, botTrade.fromPlayerId, idx, false),
        0
      );
    const accept = offeredVal >= Math.max(10 * ECONOMY_SCALE, requestedVal * 1.05);
    respondTrade(state, botTrade.toPlayerId, botTrade.id, accept);
    return true;
  }

  if (state.turnPhase === 'awaiting_auction' && state.auction) {
    const bidder = state.players.find((p) => p.id === state.auction?.currentTurnBidderId);
    if (bidder?.isBot) {
      const tiles = getBoardTiles(state.deckId);
      const tile = tiles[state.auction.tileIndex];
      const basePrice = tile?.price ?? 100 * ECONOMY_SCALE;

      let maxMultiplier = 1.18;
      if (tile?.group && tile.kind === 'property') {
        const groupIndices = getGroupTileIndices(state.deckId, tile.group);
        const myPeers = groupIndices.filter(
          (i) => i !== tile.index && state.properties[i]?.ownerId === bidder.id
        ).length;
        const opponentNearMonopoly = state.players.some(
          (opp) =>
            opp.id !== bidder.id &&
            !opp.bankrupt &&
            groupIndices.filter((i) => i !== tile.index && state.properties[i]?.ownerId === opp.id)
              .length >=
              groupIndices.length - 1
        );
        if (myPeers >= groupIndices.length - 1) maxMultiplier = 1.5;
        else if (opponentNearMonopoly) maxMultiplier = 1.35;
        else if (myPeers > 0) maxMultiplier = 1.28;
      }

      const maxWilling = Math.min(
        Math.floor(bidder.balance * 0.68),
        Math.floor(basePrice * maxMultiplier)
      );
      const nextBid = state.auction.highestBid + AUCTION_BID_STEP;
      if (nextBid <= maxWilling && state.auction.highestBidderId !== bidder.id) {
        placeAuctionBid(state, bidder.id, nextBid);
      } else {
        passAuction(state, bidder.id);
      }
      return true;
    }
    return false;
  }

  // Resolve pending debt for any bot (whether active turn or off-turn via collect_all)
  if (state.pendingDebt) {
    const debtor = state.players.find((p) => p.id === state.pendingDebt?.debtorId);
    if (!debtor || debtor.bankrupt || !debtor.isBot) return false;

    const ownedIndices = Object.entries(state.properties)
      .filter(([, p]) => p.ownerId === debtor.id)
      .map(([idx]) => Number(idx));

    const sellableTile = ownedIndices.find((idx) => getTileActionInfo(state, debtor.id, idx).canSell);
    if (sellableTile !== undefined) {
      sellHouse(state, debtor.id, sellableTile);
      return true;
    }

    const mortgageableTile = ownedIndices.find(
      (idx) => getTileActionInfo(state, debtor.id, idx).canMortgage
    );
    if (mortgageableTile !== undefined) {
      mortgageProperty(state, debtor.id, mortgageableTile);
      return true;
    }

    declareBankruptcy(state, debtor.id, now);
    return true;
  }

  const current = getCurrentPlayer(state);
  if (!current || !current.isBot || current.bankrupt) return false;

  if (state.turnPhase === 'awaiting_roll') {
    if (current.inJail) {
      // Late-game jail strategy: stay in jail when opponents have developed monopolies
      const dangerousOpponentBranches = Object.values(state.properties).filter(
        (p) => p.ownerId && p.ownerId !== current.id && p.houses >= 2
      ).length;
      const unownedCount = Object.values(state.properties).filter((p) => !p.ownerId).length;
      const preferExitEarly = unownedCount >= 6 || dangerousOpponentBranches === 0;

      if (preferExitEarly) {
        if (current.jailFreeCards > 0) {
          useJailFreeCard(state, current.id);
          return true;
        }
        if (current.balance >= 260 * ECONOMY_SCALE) {
          payJailBail(state, current.id);
          return true;
        }
      }
    }
    rollDice(state, current.id, rng, now);
    return true;
  }

  if (state.turnPhase === 'awaiting_decision') {
    const tile = getBoardTiles(state.deckId)[current.position];
    if (tile?.price && current.balance >= tile.price + 60 * ECONOMY_SCALE) {
      buyCurrentProperty(state, current.id);
    } else if (tile?.price && current.balance >= tile.price && state.round <= 5) {
      buyCurrentProperty(state, current.id);
    } else {
      startAuction(state, current.id);
    }
    return true;
  }

  if (state.turnPhase === 'awaiting_dice_bet') {
    if (current.balance >= 250 * ECONOMY_SCALE) {
      const pool = [1, 2, 3, 4, 5, 6];
      const picks: number[] = [];
      for (let i = 0; i < 3; i += 1) {
        const idx = rng.pick(pool.length);
        picks.push(pool.splice(idx, 1)[0]);
      }
      playDiceBet(state, current.id, picks, rng);
    } else {
      skipDiceBet(state, current.id);
    }
    return true;
  }

  if (state.turnPhase === 'awaiting_end_turn') {
    const tiles = getBoardTiles(state.deckId);

    // 1. Unmortgage properties, urgently prioritizing ones close to expiring back to the Bank
    const mortgagedOwned = tiles
      .filter((t) => {
        const p = state.properties[t.index];
        return p?.ownerId === current.id && p.mortgaged;
      })
      .sort(
        (a, b) =>
          (state.properties[a.index]?.mortgageTurnsLeft ?? MORTGAGE_EXPIRY_TURNS) -
          (state.properties[b.index]?.mortgageTurnsLeft ?? MORTGAGE_EXPIRY_TURNS)
      );

    for (const tile of mortgagedOwned) {
      const prop = state.properties[tile.index];
      const info = getTileActionInfo(state, current.id, tile.index);
      const turnsLeft = prop?.mortgageTurnsLeft ?? MORTGAGE_EXPIRY_TURNS;
      const reserveNeeded = (turnsLeft <= 4 ? 80 : 240) * ECONOMY_SCALE;
      if (info.canUnmortgage && current.balance >= info.unmortgageCost + reserveNeeded) {
        const res = unmortgageProperty(state, current.id, tile.index);
        if (res.ok) return true;
      }
    }

    // 2. Build branches prioritizing higher-ROI sectors while keeping rent reserve
    const highestOpponentRent = tiles.reduce((maxRent, t) => {
      const p = state.properties[t.index];
      if (p?.ownerId && p.ownerId !== current.id && !p.mortgaged) {
        return Math.max(maxRent, calculateRent(state, t.index, 7));
      }
      return maxRent;
    }, 0);
    const safetyReserve = Math.min(
      450 * ECONOMY_SCALE,
      Math.max(200 * ECONOMY_SCALE, Math.floor(highestOpponentRent * 0.75))
    );

    const buildCandidates = [...tiles]
      .filter((t) => t.kind === 'property' && t.group && t.houseCost)
      .sort((a, b) => (b.price ?? 0) - (a.price ?? 0));

    for (const tile of buildCandidates) {
      if (current.balance >= (tile.houseCost ?? 0) + safetyReserve) {
        const res = buildHouse(state, current.id, tile.index);
        if (res.ok) return true;
      }
    }

    endTurn(state, current.id, now);
    return true;
  }

  return false;
}

export interface ActiveTurnActor {
  actorId: string;
  isAuction: boolean;
  phaseKey: string;
}

/**
 * Returns the human player who must currently take an action (if any),
 * so the server turn-timer and timeout resolver share one authoritative rule.
 */
export function getActiveHumanTurnActor(state: RoomState): ActiveTurnActor | null {
  if (state.status !== 'playing') return null;

  if (state.pendingDebt) {
    const debtor = state.players.find((p) => p.id === state.pendingDebt?.debtorId);
    if (!debtor || debtor.bankrupt || debtor.isBot) return null;
    return {
      actorId: debtor.id,
      isAuction: false,
      phaseKey: `debt:${debtor.id}:${state.pendingDebt.amount}:${state.round}`,
    };
  }

  if (state.turnPhase === 'awaiting_auction' && state.auction) {
    const bidder = state.players.find((p) => p.id === state.auction?.currentTurnBidderId);
    if (!bidder || bidder.bankrupt || bidder.isBot) return null;
    return {
      actorId: bidder.id,
      isAuction: true,
      phaseKey: `auction:${state.auction.tileIndex}:${bidder.id}:${state.auction.highestBid}:${state.auction.activeBidderIds.length}`,
    };
  }

  if (state.turnPhase === 'awaiting_end_turn') {
    // Auto-ended smoothly by server after landing animations
    return null;
  }

  const current = state.players[state.currentTurnIndex];
  if (!current || current.bankrupt || current.isBot) return null;

  return {
    actorId: current.id,
    isAuction: false,
    phaseKey: `${state.round}:${state.currentTurnIndex}:${current.id}:${state.turnPhase}:${state.lastMove?.id ?? 'none'}`,
  };
}

/**
 * Deterministically resolves a turn when the human player's AFK timer expires.
 */
export function resolveTurnTimeout(
  state: RoomState,
  rng: EngineRng = defaultRng,
  now = Date.now()
): boolean {
  if (state.status !== 'playing' || state.pause) return false;
  state.turnDeadlineAt = null;

  if (state.pendingDebt) {
    const debtor = state.players.find((p) => p.id === state.pendingDebt?.debtorId);
    if (!debtor || debtor.bankrupt) return false;
    if (debtor.balance >= state.pendingDebt.amount) {
      const paid = payPendingDebt(state, debtor.id);
      if (paid.ok) {
        pushEventMessage(state, `Время вышло — долг ${debtor.name} оплачен автоматически.`);
        return true;
      }
    }
    pushEventMessage(state, `Время вышло — ${debtor.name} не погасил долг.`);
    const bankRes = declareBankruptcy(state, debtor.id, now);
    return bankRes.ok;
  }

  if (state.turnPhase === 'awaiting_auction' && state.auction) {
    const bidderId = state.auction.currentTurnBidderId;
    const bidder = state.players.find((p) => p.id === bidderId);
    const res = passAuction(state, bidderId);
    if (res.ok && bidder) {
      pushEventMessage(state, `Время ставки вышло — ${bidder.name} пропустил аукцион.`);
    }
    return res.ok;
  }

  const current = state.players[state.currentTurnIndex];
  if (!current || current.bankrupt) return false;

  if (state.turnPhase === 'awaiting_roll') {
    pushEventMessage(state, `Время хода вышло — автобросок за ${current.name}.`);
    const res = rollDice(state, current.id, rng, now);
    return res.ok;
  }

  if (state.turnPhase === 'awaiting_decision') {
    pushEventMessage(state, `Время решения вышло — актив выставлен на аукцион.`);
    const res = startAuction(state, current.id);
    if (res.ok) return true;
    const endRes = endTurn(state, current.id, now);
    return endRes.ok;
  }

  if (state.turnPhase === 'awaiting_dice_bet') {
    pushEventMessage(state, `Время решения вышло — «Джекпот» пропущен.`);
    const res = skipDiceBet(state, current.id);
    return res.ok;
  }

  if (state.turnPhase === 'awaiting_end_turn') {
    const res = endTurn(state, current.id, now);
    return res.ok;
  }

  return false;
}

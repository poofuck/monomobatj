import {
  CardEffect,
  CardOrigin,
  CardTier,
  CatalogCard,
  DeckId,
  DiceSkinId,
  PropertyGroup,
  RoomSettings,
  StartingBalanceOption,
  TileDefinition,
  TokenShape,
  TurnTimerOption,
} from './types';

export const ECONOMY_SCALE = 10;
export const STARTING_BALANCE = 1500 * ECONOMY_SCALE;
export const STARTING_BALANCE_OPTIONS: readonly StartingBalanceOption[] = [10000, 15000, 20000];
export const TURN_TIMER_OPTIONS: readonly TurnTimerOption[] = [0, 45, 60, 90];
export const AUCTION_TURN_TIMEOUT_SEC = 20;
export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  startingBalance: 15000,
  turnTimerSec: 60,
  lateGameEconomy: true,
};
export const GO_SALARY = 200 * ECONOMY_SCALE;
export const GO_EXACT_BONUS = 100 * ECONOMY_SCALE;
export const JAIL_BAIL = 50 * ECONOMY_SCALE;
export const AUCTION_BID_STEP = 10 * ECONOMY_SCALE;
export const UTILITY_SINGLE_MULTIPLIER = 4 * ECONOMY_SCALE;
export const UTILITY_BOTH_MULTIPLIER = 10 * ECONOMY_SCALE;
export const JAIL_INDEX = 10;
export const BOARD_SIZE = 40;
export const BOARD_CORNER_FR = 2.05;
export const MAX_PLAYERS = 6;
export const MAX_BANK_HOUSES = 32;
export const MAX_BANK_HOTELS = 12;
export const MORTGAGE_EXPIRY_TURNS = 15;
export const KICK_VOTE_COOLDOWN_MS = 60_000;
export const DICE_BET_STAKE = 100 * ECONOMY_SCALE;
export const DICE_BET_REWARDS: Record<1 | 2 | 3, number> = {
  1: 600 * ECONOMY_SCALE,
  2: 350 * ECONOMY_SCALE,
  3: 200 * ECONOMY_SCALE,
};

export const GO_BONUS_CUTOFF_MS = 50 * 60 * 1000;
export const LATE_GAME_TAX_START_MS = 90 * 60 * 1000;
export const LATE_GAME_TAX_STEP_MS = 10 * 60 * 1000;
export const LATE_GAME_TAX_BASE = 50 * ECONOMY_SCALE;
export const LATE_GAME_TAX_INCREMENT = 50 * ECONOMY_SCALE;

export interface LateGameEconomyStatus {
  elapsedMs: number;
  goBonusActive: boolean;
  msUntilGoCutoff: number;
  taxActive: boolean;
  taxLevel: number;
  taxAmount: number;
  msUntilTaxStart: number;
  msUntilNextTaxStep: number;
}

export function getLateGameEconomyStatus(
  startedAt: number | null,
  now = Date.now(),
  enabled = true
): LateGameEconomyStatus {
  const elapsedMs = startedAt === null ? 0 : Math.max(0, now - startedAt);
  if (!enabled) {
    return {
      elapsedMs,
      goBonusActive: true,
      msUntilGoCutoff: GO_BONUS_CUTOFF_MS,
      taxActive: false,
      taxLevel: 0,
      taxAmount: 0,
      msUntilTaxStart: LATE_GAME_TAX_START_MS,
      msUntilNextTaxStep: LATE_GAME_TAX_START_MS,
    };
  }
  const goBonusActive = elapsedMs < GO_BONUS_CUTOFF_MS;
  const msUntilGoCutoff = Math.max(0, GO_BONUS_CUTOFF_MS - elapsedMs);
  const taxActive = elapsedMs >= LATE_GAME_TAX_START_MS;
  const taxLevel = taxActive
    ? Math.floor((elapsedMs - LATE_GAME_TAX_START_MS) / LATE_GAME_TAX_STEP_MS) + 1
    : 0;
  const taxAmount = taxActive
    ? LATE_GAME_TAX_BASE + (taxLevel - 1) * LATE_GAME_TAX_INCREMENT
    : 0;
  const msUntilTaxStart = Math.max(0, LATE_GAME_TAX_START_MS - elapsedMs);
  const msUntilNextTaxStep = taxActive
    ? LATE_GAME_TAX_STEP_MS - ((elapsedMs - LATE_GAME_TAX_START_MS) % LATE_GAME_TAX_STEP_MS)
    : msUntilTaxStart;

  return {
    elapsedMs,
    goBonusActive,
    msUntilGoCutoff,
    taxActive,
    taxLevel,
    taxAmount,
    msUntilTaxStart,
    msUntilNextTaxStep,
  };
}

export const START_TIMER_WARNING_WINDOW_MS = 5 * 60 * 1000;

export interface StartTileCountdown {
  kind: 'go_cutoff' | 'tax_start';
  remainingMs: number;
  formatted: string;
}

export function formatCountdownMMSS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getStartTileCountdown(
  startedAt: number | null,
  now = Date.now(),
  enabled = true
): StartTileCountdown | null {
  if (!enabled || startedAt === null) return null;
  const elapsedMs = Math.max(0, now - startedAt);
  const msUntilGoCutoff = GO_BONUS_CUTOFF_MS - elapsedMs;
  if (msUntilGoCutoff > 0 && msUntilGoCutoff <= START_TIMER_WARNING_WINDOW_MS) {
    return {
      kind: 'go_cutoff',
      remainingMs: msUntilGoCutoff,
      formatted: formatCountdownMMSS(msUntilGoCutoff),
    };
  }
  const msUntilTaxStart = LATE_GAME_TAX_START_MS - elapsedMs;
  if (msUntilTaxStart > 0 && msUntilTaxStart <= START_TIMER_WARNING_WINDOW_MS) {
    return {
      kind: 'tax_start',
      remainingMs: msUntilTaxStart,
      formatted: formatCountdownMMSS(msUntilTaxStart),
    };
  }
  return null;
}

export function getDiceBetReward(pickCount: number): number {
  if (pickCount === 1) return DICE_BET_REWARDS[1];
  if (pickCount === 2) return DICE_BET_REWARDS[2];
  if (pickCount === 3) return DICE_BET_REWARDS[3];
  return 0;
}

export const PLAYER_COLORS = [
  { hex: '#C95B63', name: 'Красный' },
  { hex: '#1EB6F0', name: 'Голубой' },
  { hex: '#24B457', name: 'Зелёный' },
  { hex: '#8667BA', name: 'Фиолетовый' },
  { hex: '#CC8B45', name: 'Оранжевый' },
  { hex: '#D4A948', name: 'Золотой' },
] as const;

export const TOKEN_SHAPES: Array<{ id: TokenShape; label: string }> = [
  { id: 'circle', label: 'Сфера' },
  { id: 'diamond', label: 'Ромб' },
  { id: 'square', label: 'Куб' },
  { id: 'triangle', label: 'Пирамида' },
  { id: 'hex', label: 'Гексагон' },
  { id: 'ring', label: 'Кольцо' },
];

export const DICE_SKIN_IDS: readonly DiceSkinId[] = [
  'classic',
  'obsidian',
  'ruby',
  'brass',
  'emerald',
] as const;

export const GROUP_META: Record<
  PropertyGroup,
  { color: string; softBg: string; label: string }
> = {
  brown: { color: '#8D6B55', softBg: '#F7F2EE', label: 'Кафе и напитки' },
  sky: { color: '#4DA8BC', softBg: '#EEF8FA', label: 'Торговля и маркетплейсы' },
  rose: { color: '#8F6CB8', softBg: '#F5F1FA', label: 'Телеком и связь' },
  orange: { color: '#DC884F', softBg: '#FDF4EC', label: 'Одежда и мода' },
  red: { color: '#C95B5B', softBg: '#FBF1F1', label: 'Медиа и развлечения' },
  amber: { color: '#D4A948', softBg: '#FBF7EB', label: 'Банки и финтех' },
  emerald: { color: '#4D9A6B', softBg: '#EFF8F2', label: 'Автопром' },
  indigo: { color: '#4F74B8', softBg: '#EFF4FB', label: 'IT и софт' },
  transport: { color: '#55667B', softBg: '#F2F5F8', label: 'Авиация и логистика' },
  utility: { color: '#68798E', softBg: '#F4F6F9', label: 'Энергетика и индустрия' },
};

export const CARD_TIER_ORDER: CardTier[] = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D'];

export const CARD_TIER_META: Record<
  CardTier,
  {
    label: string;
    subtitle: string;
    color: string;
    softBg: string;
    borderColor: string;
  }
> = {
  SSS: {
    label: 'Класс SSS',
    subtitle: 'Абсолютные титаны мировой экономики',
    color: '#A96B29',
    softBg: '#FDF6EC',
    borderColor: '#D4A948',
  },
  SS: {
    label: 'Класс SS',
    subtitle: 'Мировые лидеры ключевых индустрий',
    color: '#3D62AD',
    softBg: '#EFF4FB',
    borderColor: '#4F74B8',
  },
  S: {
    label: 'Класс S',
    subtitle: 'Крупнейшие международные корпорации',
    color: '#2E7D63',
    softBg: '#EFF8F2',
    borderColor: '#4D9A6B',
  },
  A: {
    label: 'Класс A',
    subtitle: 'Сильные международные бренды и экосистемы',
    color: '#6D4FA3',
    softBg: '#F5F1FA',
    borderColor: '#8F6CB8',
  },
  B: {
    label: 'Класс B',
    subtitle: 'Крупные корпорации и ведущие сети',
    color: '#2C7A8C',
    softBg: '#EEF8FA',
    borderColor: '#4DA8BC',
  },
  C: {
    label: 'Класс C',
    subtitle: 'Средние компании и отраслевые сервисы',
    color: '#9A6238',
    softBg: '#FDF4EC',
    borderColor: '#DC884F',
  },
  D: {
    label: 'Класс D',
    subtitle: 'Локальные, нишевые и стартовые компании',
    color: '#526072',
    softBg: '#F2F5F8',
    borderColor: '#94A3B8',
  },
};

interface BrandEntry {
  brandId: string;
  name: string;
  shortName: string;
  sector: string;
  origin: CardOrigin;
  tier: CardTier;
}

interface CorporateDeckSpec {
  brown: [BrandEntry, BrandEntry];
  sky: [BrandEntry, BrandEntry, BrandEntry];
  rose: [BrandEntry, BrandEntry, BrandEntry];
  orange: [BrandEntry, BrandEntry, BrandEntry];
  red: [BrandEntry, BrandEntry, BrandEntry];
  amber: [BrandEntry, BrandEntry, BrandEntry];
  emerald: [BrandEntry, BrandEntry, BrandEntry];
  indigo: [BrandEntry, BrandEntry];
  transports: [BrandEntry, BrandEntry, BrandEntry, BrandEntry];
  utilities: [BrandEntry, BrandEntry];
}

/**
 * Active 28-card default board: 100% Tier D cards across all 10 sectors.
 * Higher tiers (C -> SSS) remain in RESERVE_CARDS and the full Card Catalog.
 */
const ACTIVE_BOARD_SPEC: CorporateDeckSpec = {
  brown: [
    { brandId: 'cofix', name: 'Cofix', shortName: 'Cofix', sector: 'Кофейни', origin: 'СНГ', tier: 'D' },
    { brandId: 'shokoladnitsa', name: 'Шоколадница', shortName: 'Шоколадница', sector: 'Кофейни', origin: 'СНГ', tier: 'D' },
  ],
  sky: [
    { brandId: 'paykar', name: 'Пайкар', shortName: 'Пайкар', sector: 'Супермаркеты', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'amid', name: 'Амид', shortName: 'Амид', sector: 'Супермаркеты', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'verny', name: 'Верный', shortName: 'Верный', sector: 'Супермаркеты', origin: 'СНГ', tier: 'D' },
  ],
  rose: [
    { brandId: 'tcell', name: 'Tcell', shortName: 'Tcell', sector: 'Мобильная связь', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'babilon', name: 'Babilon-M', shortName: 'Babilon-M', sector: 'Мобильная связь', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'megafontj', name: 'МегаФон ТДж', shortName: 'МегаФон ТДж', sector: 'Мобильная связь', origin: 'Таджикистан', tier: 'D' },
  ],
  orange: [
    { brandId: 'befree', name: 'Befree', shortName: 'Befree', sector: 'Молодёжная мода', origin: 'СНГ', tier: 'D' },
    { brandId: 'sela', name: 'Sela', shortName: 'Sela', sector: 'Одежда', origin: 'СНГ', tier: 'D' },
    { brandId: 'forever21', name: 'Forever 21', shortName: 'Forever 21', sector: 'Одежда и мода', origin: 'Глобал', tier: 'D' },
  ],
  red: [
    { brandId: 'pikabu', name: 'Пикабу', shortName: 'Пикабу', sector: 'Сообщество', origin: 'СНГ', tier: 'D' },
    { brandId: 'tumblr', name: 'Tumblr', shortName: 'Tumblr', sector: 'Микроблоги', origin: 'Глобал', tier: 'D' },
    { brandId: '9gag', name: '9GAG', shortName: '9GAG', sector: 'Мемы и юмор', origin: 'Глобал', tier: 'D' },
  ],
  amber: [
    { brandId: 'alif', name: 'Алиф Банк', shortName: 'Алиф', sector: 'Банк и финтех', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'dushanbecity', name: 'Душанбе Сити', shortName: 'DC Банк', sector: 'Банк и платежи', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'eskhata', name: 'Банк Эсхата', shortName: 'Эсхата', sector: 'Коммерческий банк', origin: 'Таджикистан', tier: 'D' },
  ],
  emerald: [
    { brandId: 'uaz', name: 'УАЗ', shortName: 'УАЗ', sector: 'Внедорожники', origin: 'СНГ', tier: 'D' },
    { brandId: 'moskvich', name: 'Москвич', shortName: 'Москвич', sector: 'Легковые авто', origin: 'СНГ', tier: 'D' },
    { brandId: 'smart', name: 'Smart', shortName: 'Smart', sector: 'Городские авто', origin: 'Глобал', tier: 'D' },
  ],
  indigo: [
    { brandId: 'evernote', name: 'Evernote', shortName: 'Evernote', sector: 'Заметки и софт', origin: 'Глобал', tier: 'D' },
    { brandId: 'winrar', name: 'WinRAR', shortName: 'WinRAR', sector: 'Архиватор', origin: 'Глобал', tier: 'D' },
  ],
  transports: [
    { brandId: 'somonair', name: 'Somon Air', shortName: 'Somon Air', sector: 'Авиакомпания', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'nordwind', name: 'Nordwind', shortName: 'Nordwind', sector: 'Авиакомпания', origin: 'СНГ', tier: 'D' },
    { brandId: 'smartavia', name: 'Smartavia', shortName: 'Smartavia', sector: 'Авиакомпания', origin: 'СНГ', tier: 'D' },
    { brandId: 'belavia', name: 'Белавиа', shortName: 'Белавиа', sector: 'Авиакомпания', origin: 'СНГ', tier: 'D' },
  ],
  utilities: [
    { brandId: 'barqitojik', name: 'Барки Точик', shortName: 'Барки Точик', sector: 'Электроэнергетика', origin: 'Таджикистан', tier: 'D' },
    { brandId: 'talco', name: 'ТАЛКО', shortName: 'ТАЛКО', sector: 'Металлургия', origin: 'Таджикистан', tier: 'D' },
  ],
};

/**
 * Reserve corporations audited & ranked on a single unified worldwide scale (SSS -> D)
 * by global economic weight, worldwide reach, and category dominance — no regional bias.
 */
const RESERVE_CARDS: Array<BrandEntry & { group: PropertyGroup }> = [
  // SSS — Planetary titans & universal global infrastructure (21)
  { brandId: 'apple', name: 'Apple', shortName: 'Apple', sector: 'Техника и ОС', origin: 'Глобал', tier: 'SSS', group: 'indigo' },
  { brandId: 'microsoft', name: 'Microsoft', shortName: 'Microsoft', sector: 'Облако и ОС', origin: 'Глобал', tier: 'SSS', group: 'indigo' },
  { brandId: 'nvidia', name: 'NVIDIA', shortName: 'NVIDIA', sector: 'AI и чипы', origin: 'Глобал', tier: 'SSS', group: 'indigo' },
  { brandId: 'google', name: 'Google', shortName: 'Google', sector: 'Поиск и AI', origin: 'Глобал', tier: 'SSS', group: 'indigo' },
  { brandId: 'amazon', name: 'Amazon', shortName: 'Amazon', sector: 'Маркетплейс', origin: 'Глобал', tier: 'SSS', group: 'sky' },
  { brandId: 'meta', name: 'Meta', shortName: 'Meta', sector: 'Соцсети', origin: 'Глобал', tier: 'SSS', group: 'red' },
  { brandId: 'youtube', name: 'YouTube', shortName: 'YouTube', sector: 'Видео и медиа', origin: 'Глобал', tier: 'SSS', group: 'red' },
  { brandId: 'aramco', name: 'Saudi Aramco', shortName: 'Aramco', sector: 'Нефть и энергия', origin: 'Глобал', tier: 'SSS', group: 'utility' },
  { brandId: 'berkshire', name: 'Berkshire Hathaway', shortName: 'Berkshire', sector: 'Инвестиции', origin: 'Глобал', tier: 'SSS', group: 'amber' },
  { brandId: 'tsmc', name: 'TSMC', shortName: 'TSMC', sector: 'Полупроводники', origin: 'Глобал', tier: 'SSS', group: 'indigo' },
  { brandId: 'tesla', name: 'Tesla', shortName: 'Tesla', sector: 'Электрокары', origin: 'Глобал', tier: 'SSS', group: 'emerald' },
  { brandId: 'jpmorgan', name: 'JPMorgan', shortName: 'JPMorgan', sector: 'Банкинг', origin: 'Глобал', tier: 'SSS', group: 'amber' },
  { brandId: 'visa', name: 'Visa', shortName: 'Visa', sector: 'Платежи', origin: 'Глобал', tier: 'SSS', group: 'amber' },
  { brandId: 'mastercard', name: 'Mastercard', shortName: 'Mastercard', sector: 'Платежи', origin: 'Глобал', tier: 'SSS', group: 'amber' },
  { brandId: 'openai', name: 'OpenAI', shortName: 'OpenAI', sector: 'Искусственный интеллект', origin: 'Глобал', tier: 'SSS', group: 'indigo' },
  { brandId: 'spacex', name: 'SpaceX', shortName: 'SpaceX', sector: 'Космонавтика', origin: 'Глобал', tier: 'SSS', group: 'transport' },
  { brandId: 'samsung', name: 'Samsung', shortName: 'Samsung', sector: 'Электроника', origin: 'Глобал', tier: 'SSS', group: 'indigo' },
  { brandId: 'toyota', name: 'Toyota', shortName: 'Toyota', sector: 'Автопром', origin: 'Глобал', tier: 'SSS', group: 'emerald' },
  { brandId: 'cocacola', name: 'Coca-Cola', shortName: 'Coca-Cola', sector: 'Напитки', origin: 'Глобал', tier: 'SSS', group: 'brown' },
  { brandId: 'mcdonalds', name: "McDonald's", shortName: "McDonald's", sector: 'Фастфуд', origin: 'Глобал', tier: 'SSS', group: 'brown' },
  { brandId: 'lv', name: 'Louis Vuitton', shortName: 'Louis Vuitton', sector: 'Модный дом', origin: 'Глобал', tier: 'SSS', group: 'orange' },

  // SS — Worldwide industry leaders & $100B+ megacorporations (28)
  { brandId: 'netflix', name: 'Netflix', shortName: 'Netflix', sector: 'Стриминг', origin: 'Глобал', tier: 'SS', group: 'red' },
  { brandId: 'disney', name: 'Disney', shortName: 'Disney', sector: 'Медиахолдинг', origin: 'Глобал', tier: 'SS', group: 'red' },
  { brandId: 'nike', name: 'Nike', shortName: 'Nike', sector: 'Спортивная мода', origin: 'Глобал', tier: 'SS', group: 'orange' },
  { brandId: 'zara', name: 'Zara', shortName: 'Zara', sector: 'Мода и одежда', origin: 'Глобал', tier: 'SS', group: 'orange' },
  { brandId: 'ikea', name: 'IKEA', shortName: 'IKEA', sector: 'Мебель и ритейл', origin: 'Глобал', tier: 'SS', group: 'sky' },
  { brandId: 'spotify', name: 'Spotify', shortName: 'Spotify', sector: 'Музыка', origin: 'Глобал', tier: 'SS', group: 'red' },
  { brandId: 'aws', name: 'AWS Cloud', shortName: 'AWS Cloud', sector: 'Облачная платформа', origin: 'Глобал', tier: 'SS', group: 'indigo' },
  { brandId: 'oracle', name: 'Oracle', shortName: 'Oracle', sector: 'Облако и БД', origin: 'Глобал', tier: 'SS', group: 'indigo' },
  { brandId: 'shell', name: 'Shell', shortName: 'Shell', sector: 'Нефть и энергия', origin: 'Глобал', tier: 'SS', group: 'utility' },
  { brandId: 'tmobile', name: 'T-Mobile', shortName: 'T-Mobile', sector: 'Мобильная связь', origin: 'Глобал', tier: 'SS', group: 'rose' },
  { brandId: 'cisco', name: 'Cisco', shortName: 'Cisco', sector: 'Сетевые системы', origin: 'Глобал', tier: 'SS', group: 'indigo' },
  { brandId: 'alibaba', name: 'Alibaba', shortName: 'Alibaba', sector: 'Маркетплейс', origin: 'Глобал', tier: 'SS', group: 'sky' },
  { brandId: 'pepsi', name: 'PepsiCo', shortName: 'Pepsi', sector: 'Напитки', origin: 'Глобал', tier: 'SS', group: 'brown' },
  { brandId: 'amd', name: 'AMD', shortName: 'AMD', sector: 'Чипы и графика', origin: 'Глобал', tier: 'SS', group: 'indigo' },
  { brandId: 'adobe', name: 'Adobe', shortName: 'Adobe', sector: 'Софт и дизайн', origin: 'Глобал', tier: 'SS', group: 'indigo' },
  { brandId: 'att', name: 'AT&T', shortName: 'AT&T', sector: 'Телеком', origin: 'Глобал', tier: 'SS', group: 'rose' },
  { brandId: 'siemens', name: 'Siemens', shortName: 'Siemens', sector: 'Энергомашиностроение', origin: 'Глобал', tier: 'SS', group: 'utility' },
  { brandId: 'booking', name: 'Booking.com', shortName: 'Booking', sector: 'Отели и туры', origin: 'Глобал', tier: 'SS', group: 'sky' },
  { brandId: 'uber', name: 'Uber', shortName: 'Uber', sector: 'Такси и транспорт', origin: 'Глобал', tier: 'SS', group: 'transport' },
  { brandId: 'volkswagen', name: 'Volkswagen', shortName: 'VW', sector: 'Автопром', origin: 'Глобал', tier: 'SS', group: 'emerald' },
  { brandId: 'shopify', name: 'Shopify', shortName: 'Shopify', sector: 'E-commerce', origin: 'Глобал', tier: 'SS', group: 'sky' },
  { brandId: 'airbus', name: 'Airbus', shortName: 'Airbus', sector: 'Авиастроение', origin: 'Глобал', tier: 'SS', group: 'transport' },
  { brandId: 'boeing', name: 'Boeing', shortName: 'Boeing', sector: 'Авиастроение', origin: 'Глобал', tier: 'SS', group: 'transport' },
  { brandId: 'sony', name: 'Sony', shortName: 'Sony', sector: 'Игры и медиа', origin: 'Глобал', tier: 'SS', group: 'red' },
  { brandId: 'ups', name: 'UPS', shortName: 'UPS', sector: 'Логистика', origin: 'Глобал', tier: 'SS', group: 'transport' },
  { brandId: 'dhl', name: 'DHL', shortName: 'DHL', sector: 'Логистика', origin: 'Глобал', tier: 'SS', group: 'transport' },
  { brandId: 'starbucks', name: 'Starbucks', shortName: 'Starbucks', sector: 'Кофейни', origin: 'Глобал', tier: 'SS', group: 'brown' },
  { brandId: 'xiaomi', name: 'Xiaomi', shortName: 'Xiaomi', sector: 'Смартфоны и IoT', origin: 'Глобал', tier: 'SS', group: 'indigo' },

  // S — Major international corporations & planetary category powerhouses (36)
  { brandId: 'starlink', name: 'Starlink', shortName: 'Starlink', sector: 'Спутниковая связь', origin: 'Глобал', tier: 'S', group: 'rose' },
  { brandId: 'adidas', name: 'Adidas', shortName: 'Adidas', sector: 'Спортивная мода', origin: 'Глобал', tier: 'S', group: 'orange' },
  { brandId: 'mercedes', name: 'Mercedes', shortName: 'Mercedes', sector: 'Автопром', origin: 'Глобал', tier: 'S', group: 'emerald' },
  { brandId: 'bmw', name: 'BMW', shortName: 'BMW', sector: 'Автопром', origin: 'Глобал', tier: 'S', group: 'emerald' },
  { brandId: 'ferrari', name: 'Ferrari', shortName: 'Ferrari', sector: 'Суперкары', origin: 'Глобал', tier: 'S', group: 'emerald' },
  { brandId: 'porsche', name: 'Porsche', shortName: 'Porsche', sector: 'Автопром', origin: 'Глобал', tier: 'S', group: 'emerald' },
  { brandId: 'ford', name: 'Ford', shortName: 'Ford', sector: 'Автопром', origin: 'Глобал', tier: 'S', group: 'emerald' },
  { brandId: 'honda', name: 'Honda', shortName: 'Honda', sector: 'Авто и мото', origin: 'Глобал', tier: 'S', group: 'emerald' },
  { brandId: 'hyundai', name: 'Hyundai', shortName: 'Hyundai', sector: 'Автопром', origin: 'Глобал', tier: 'S', group: 'emerald' },
  { brandId: 'dell', name: 'Dell', shortName: 'Dell', sector: 'ПК и серверы', origin: 'Глобал', tier: 'S', group: 'indigo' },
  { brandId: 'lenovo', name: 'Lenovo', shortName: 'Lenovo', sector: 'Компьютеры', origin: 'Глобал', tier: 'S', group: 'indigo' },
  { brandId: 'hp', name: 'HP', shortName: 'HP', sector: 'Компьютеры и печать', origin: 'Глобал', tier: 'S', group: 'indigo' },
  { brandId: 'intel', name: 'Intel', shortName: 'Intel', sector: 'Процессоры', origin: 'Глобал', tier: 'S', group: 'indigo' },
  { brandId: 'lg', name: 'LG', shortName: 'LG', sector: 'Электроника', origin: 'Глобал', tier: 'S', group: 'indigo' },
  { brandId: 'fedex', name: 'FedEx', shortName: 'FedEx', sector: 'Экспресс-доставка', origin: 'Глобал', tier: 'S', group: 'transport' },
  { brandId: 'delta', name: 'Delta Air', shortName: 'Delta', sector: 'Авиакомпания', origin: 'Глобал', tier: 'S', group: 'transport' },
  { brandId: 'emirates', name: 'Emirates', shortName: 'Emirates', sector: 'Авиакомпания', origin: 'Глобал', tier: 'S', group: 'transport' },
  { brandId: 'qatarair', name: 'Qatar Airways', shortName: 'Qatar Air', sector: 'Авиакомпания', origin: 'Глобал', tier: 'S', group: 'transport' },
  { brandId: 'lufthansa', name: 'Lufthansa', shortName: 'Lufthansa', sector: 'Авиакомпания', origin: 'Глобал', tier: 'S', group: 'transport' },
  { brandId: 'airbnb', name: 'Airbnb', shortName: 'Airbnb', sector: 'Аренда жилья', origin: 'Глобал', tier: 'S', group: 'sky' },
  { brandId: 'paypal', name: 'PayPal', shortName: 'PayPal', sector: 'Финтех', origin: 'Глобал', tier: 'S', group: 'amber' },
  { brandId: 'stripe', name: 'Stripe', shortName: 'Stripe', sector: 'Финтех', origin: 'Глобал', tier: 'S', group: 'amber' },
  { brandId: 'nintendo', name: 'Nintendo', shortName: 'Nintendo', sector: 'Игры', origin: 'Глобал', tier: 'S', group: 'red' },
  { brandId: 'xbox', name: 'Xbox', shortName: 'Xbox', sector: 'Гейминг', origin: 'Глобал', tier: 'S', group: 'red' },
  { brandId: 'steam', name: 'Steam', shortName: 'Steam', sector: 'Игровая платформа', origin: 'Глобал', tier: 'S', group: 'red' },
  { brandId: 'telegram', name: 'Telegram', shortName: 'Telegram', sector: 'Мессенджер', origin: 'Глобал', tier: 'S', group: 'rose' },
  { brandId: 'shein', name: 'SHEIN', shortName: 'SHEIN', sector: 'Онлайн-мода', origin: 'Глобал', tier: 'S', group: 'orange' },
  { brandId: 'uniqlo', name: 'Uniqlo', shortName: 'Uniqlo', sector: 'Одежда', origin: 'Глобал', tier: 'S', group: 'orange' },
  { brandId: 'rolex', name: 'Rolex', shortName: 'Rolex', sector: 'Люкс и часы', origin: 'Глобал', tier: 'S', group: 'orange' },
  { brandId: 'lego', name: 'LEGO', shortName: 'LEGO', sector: 'Игрушки и медиа', origin: 'Глобал', tier: 'S', group: 'red' },
  { brandId: 'sephora', name: 'Sephora', shortName: 'Sephora', sector: 'Косметика и стиль', origin: 'Глобал', tier: 'S', group: 'orange' },
  { brandId: 'vodafone', name: 'Vodafone', shortName: 'Vodafone', sector: 'Мобильная связь', origin: 'Глобал', tier: 'S', group: 'rose' },
  { brandId: 'kfc', name: 'KFC', shortName: 'KFC', sector: 'Фастфуд', origin: 'Глобал', tier: 'S', group: 'brown' },
  { brandId: 'redbull', name: 'Red Bull', shortName: 'Red Bull', sector: 'Напитки', origin: 'Глобал', tier: 'S', group: 'brown' },
  { brandId: 'gazprom', name: 'Газпром', shortName: 'Газпром', sector: 'Газ и энергетика', origin: 'СНГ', tier: 'S', group: 'utility' },
  { brandId: 'rosatom', name: 'Росатом', shortName: 'Росатом', sector: 'Атомная энергия', origin: 'СНГ', tier: 'S', group: 'utility' },

  // A — Strong international brands & major multi-billion ecosystems (39)
  { brandId: 'sber', name: 'Сбер', shortName: 'Сбер', sector: 'Банкинг', origin: 'СНГ', tier: 'A', group: 'amber' },
  { brandId: 'lukoil', name: 'Лукойл', shortName: 'Лукойл', sector: 'Нефть и топливо', origin: 'СНГ', tier: 'A', group: 'utility' },
  { brandId: 'nornickel', name: 'Норникель', shortName: 'Норникель', sector: 'Металлургия', origin: 'СНГ', tier: 'A', group: 'utility' },
  { brandId: 'rzd', name: 'РЖД', shortName: 'РЖД', sector: 'Железные дороги', origin: 'СНГ', tier: 'A', group: 'transport' },
  { brandId: 'yandex', name: 'Яндекс', shortName: 'Яндекс', sector: 'ИТ и AI', origin: 'СНГ', tier: 'A', group: 'indigo' },
  { brandId: 'kaspersky', name: 'Kaspersky', shortName: 'Kaspersky', sector: 'Кибербезопасность', origin: 'СНГ', tier: 'A', group: 'indigo' },
  { brandId: 'aliexpress', name: 'AliExpress', shortName: 'AliExpress', sector: 'Маркетплейс', origin: 'Глобал', tier: 'A', group: 'sky' },
  { brandId: 'kia', name: 'Kia', shortName: 'Kia', sector: 'Автопром', origin: 'Глобал', tier: 'A', group: 'emerald' },
  { brandId: 'nissan', name: 'Nissan', shortName: 'Nissan', sector: 'Автопром', origin: 'Глобал', tier: 'A', group: 'emerald' },
  { brandId: 'renault', name: 'Renault', shortName: 'Renault', sector: 'Автопром', origin: 'Глобал', tier: 'A', group: 'emerald' },
  { brandId: 'volvo', name: 'Volvo', shortName: 'Volvo', sector: 'Автопром', origin: 'Глобал', tier: 'A', group: 'emerald' },
  { brandId: 'suzuki', name: 'Suzuki', shortName: 'Suzuki', sector: 'Авто и мото', origin: 'Глобал', tier: 'A', group: 'emerald' },
  { brandId: 'canon', name: 'Canon', shortName: 'Canon', sector: 'Камеры и оптика', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'asus', name: 'ASUS', shortName: 'ASUS', sector: 'Ноутбуки и ПК', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'logitech', name: 'Logitech', shortName: 'Logitech', sector: 'Периферия', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'canva', name: 'Canva', shortName: 'Canva', sector: 'Графика и дизайн', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'figma', name: 'Figma', shortName: 'Figma', sector: 'Дизайн-платформа', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'notion', name: 'Notion', shortName: 'Notion', sector: 'Продуктивность', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'jetbrains', name: 'JetBrains', shortName: 'JetBrains', sector: 'Разработка', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'ebay', name: 'eBay', shortName: 'eBay', sector: 'Маркетплейс', origin: 'Глобал', tier: 'A', group: 'sky' },
  { brandId: 'revolut', name: 'Revolut', shortName: 'Revolut', sector: 'Необанк', origin: 'Глобал', tier: 'A', group: 'amber' },
  { brandId: 'robinhood', name: 'Robinhood', shortName: 'Robinhood', sector: 'Брокер', origin: 'Глобал', tier: 'A', group: 'amber' },
  { brandId: 'reddit', name: 'Reddit', shortName: 'Reddit', sector: 'Сообщества', origin: 'Глобал', tier: 'A', group: 'red' },
  { brandId: 'twitch', name: 'Twitch', shortName: 'Twitch', sector: 'Стриминг', origin: 'Глобал', tier: 'A', group: 'red' },
  { brandId: 'pinterest', name: 'Pinterest', shortName: 'Pinterest', sector: 'Идеи и медиа', origin: 'Глобал', tier: 'A', group: 'red' },
  { brandId: 'duolingo', name: 'Duolingo', shortName: 'Duolingo', sector: 'EdTech-сервис', origin: 'Глобал', tier: 'A', group: 'indigo' },
  { brandId: 'zoom', name: 'Zoom', shortName: 'Zoom', sector: 'Видеосвязь', origin: 'Глобал', tier: 'A', group: 'rose' },
  { brandId: 'slack', name: 'Slack', shortName: 'Slack', sector: 'Командный чат', origin: 'Глобал', tier: 'A', group: 'rose' },
  { brandId: 'discord', name: 'Discord', shortName: 'Discord', sector: 'Коммуникации', origin: 'Глобал', tier: 'A', group: 'rose' },
  { brandId: 'ryanair', name: 'Ryanair', shortName: 'Ryanair', sector: 'Лоукостер', origin: 'Глобал', tier: 'A', group: 'transport' },
  { brandId: 'hm', name: 'H&M', shortName: 'H&M', sector: 'Мода и одежда', origin: 'Глобал', tier: 'A', group: 'orange' },
  { brandId: 'decathlon', name: 'Decathlon', shortName: 'Decathlon', sector: 'Спорттовары', origin: 'Глобал', tier: 'A', group: 'orange' },
  { brandId: 'puma', name: 'Puma', shortName: 'Puma', sector: 'Спортивная мода', origin: 'Глобал', tier: 'A', group: 'orange' },
  { brandId: 'newbalance', name: 'New Balance', shortName: 'NB', sector: 'Спорт и обувь', origin: 'Глобал', tier: 'A', group: 'orange' },
  { brandId: 'levis', name: "Levi's", shortName: "Levi's", sector: 'Деним и одежда', origin: 'Глобал', tier: 'A', group: 'orange' },
  { brandId: 'burgerking', name: 'Burger King', shortName: 'Burger King', sector: 'Фастфуд', origin: 'Глобал', tier: 'A', group: 'brown' },
  { brandId: 'dominos', name: "Domino's", shortName: "Domino's", sector: 'Доставка пиццы', origin: 'Глобал', tier: 'A', group: 'brown' },
  { brandId: 'subway', name: 'Subway', shortName: 'Subway', sector: 'Фастфуд', origin: 'Глобал', tier: 'A', group: 'brown' },
  { brandId: 'pizzahut', name: 'Pizza Hut', shortName: 'Pizza Hut', sector: 'Пиццерии', origin: 'Глобал', tier: 'A', group: 'brown' },

  // B — Established international brands & leading national giants (48)
  { brandId: 'wildberries', name: 'Wildberries', shortName: 'Wildberries', sector: 'Маркетплейс', origin: 'СНГ', tier: 'B', group: 'sky' },
  { brandId: 'ozon', name: 'Ozon', shortName: 'Ozon', sector: 'Маркетплейс', origin: 'СНГ', tier: 'B', group: 'sky' },
  { brandId: 'vtb', name: 'ВТБ', shortName: 'ВТБ', sector: 'Банкинг', origin: 'СНГ', tier: 'B', group: 'amber' },
  { brandId: 'alfabank', name: 'Альфа-Банк', shortName: 'Альфа', sector: 'Банкинг', origin: 'СНГ', tier: 'B', group: 'amber' },
  { brandId: 'tbank', name: 'Т-Банк', shortName: 'Т-Банк', sector: 'Финтех', origin: 'СНГ', tier: 'B', group: 'amber' },
  { brandId: 'magnit', name: 'Магнит', shortName: 'Магнит', sector: 'Супермаркеты', origin: 'СНГ', tier: 'B', group: 'sky' },
  { brandId: 'pyaterochka', name: 'Пятёрочка', shortName: 'Пятёрочка', sector: 'Супермаркеты', origin: 'СНГ', tier: 'B', group: 'sky' },
  { brandId: 'mts', name: 'МТС', shortName: 'МТС', sector: 'Мобильная связь', origin: 'СНГ', tier: 'B', group: 'rose' },
  { brandId: 'vk', name: 'VK', shortName: 'VK', sector: 'Соцсети', origin: 'СНГ', tier: 'B', group: 'red' },
  { brandId: 'avito', name: 'Авито', shortName: 'Авито', sector: 'Классифайд', origin: 'СНГ', tier: 'B', group: 'sky' },
  { brandId: 'aeroflot', name: 'Аэрофлот', shortName: 'Аэрофлот', sector: 'Авиакомпания', origin: 'СНГ', tier: 'B', group: 'transport' },
  { brandId: 'rostelecom', name: 'Ростелеком', shortName: 'Ростелеком', sector: 'Связь и интернет', origin: 'СНГ', tier: 'B', group: 'rose' },
  { brandId: 'megafon', name: 'МегаФон', shortName: 'МегаФон', sector: 'Мобильная связь', origin: 'СНГ', tier: 'B', group: 'rose' },
  { brandId: 'beeline', name: 'Beeline', shortName: 'Beeline', sector: 'Мобильная связь', origin: 'СНГ', tier: 'B', group: 'rose' },
  { brandId: 'dns', name: 'DNS', shortName: 'DNS', sector: 'Ритейл электроники', origin: 'СНГ', tier: 'B', group: 'sky' },
  { brandId: 'kamaz', name: 'КАМАЗ', shortName: 'КАМАЗ', sector: 'Грузовики', origin: 'СНГ', tier: 'B', group: 'emerald' },
  { brandId: 'mazda', name: 'Mazda', shortName: 'Mazda', sector: 'Автопром', origin: 'Глобал', tier: 'B', group: 'emerald' },
  { brandId: 'subaru', name: 'Subaru', shortName: 'Subaru', sector: 'Автопром', origin: 'Глобал', tier: 'B', group: 'emerald' },
  { brandId: 'skoda', name: 'Škoda', shortName: 'Škoda', sector: 'Автопром', origin: 'Глобал', tier: 'B', group: 'emerald' },
  { brandId: 'peugeot', name: 'Peugeot', shortName: 'Peugeot', sector: 'Автопром', origin: 'Глобал', tier: 'B', group: 'emerald' },
  { brandId: 'fiat', name: 'Fiat', shortName: 'Fiat', sector: 'Городские авто', origin: 'Глобал', tier: 'B', group: 'emerald' },
  { brandId: 'mitsubishi', name: 'Mitsubishi', shortName: 'Mitsubishi', sector: 'Автопром', origin: 'Глобал', tier: 'B', group: 'emerald' },
  { brandId: 'dacia', name: 'Dacia', shortName: 'Dacia', sector: 'Бюджетные авто', origin: 'Глобал', tier: 'B', group: 'emerald' },
  { brandId: 'costacoffee', name: 'Costa Coffee', shortName: 'Costa', sector: 'Кофейни', origin: 'Глобал', tier: 'B', group: 'brown' },
  { brandId: 'dunkin', name: "Dunkin'", shortName: "Dunkin'", sector: 'Кофе и выпечка', origin: 'Глобал', tier: 'B', group: 'brown' },
  { brandId: 'tacobell', name: 'Taco Bell', shortName: 'Taco Bell', sector: 'Фастфуд', origin: 'Глобал', tier: 'B', group: 'brown' },
  { brandId: 'wendys', name: "Wendy's", shortName: "Wendy's", sector: 'Бургеры', origin: 'Глобал', tier: 'B', group: 'brown' },
  { brandId: 'papajohns', name: "Papa John's", shortName: "Papa John's", sector: 'Пицца', origin: 'Глобал', tier: 'B', group: 'brown' },
  { brandId: 'gap', name: 'GAP', shortName: 'GAP', sector: 'Базовая одежда', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'primark', name: 'Primark', shortName: 'Primark', sector: 'Дискаунт-одежда', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'skechers', name: 'Skechers', shortName: 'Skechers', sector: 'Кроссовки', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'asics', name: 'ASICS', shortName: 'ASICS', sector: 'Спорт и обувь', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'underarmour', name: 'Under Armour', shortName: 'UA', sector: 'Спорт и экипировка', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'reebok', name: 'Reebok', shortName: 'Reebok', sector: 'Спортивная мода', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'crocs', name: 'Crocs', shortName: 'Crocs', sector: 'Повседневная обувь', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'columbia', name: 'Columbia', shortName: 'Columbia', sector: 'Экипировка', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'mango', name: 'Mango', shortName: 'Mango', sector: 'Мода и одежда', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'vans', name: 'Vans', shortName: 'Vans', sector: 'Стритвир и обувь', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'lacoste', name: 'Lacoste', shortName: 'Lacoste', sector: 'Одежда', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'converse', name: 'Converse', shortName: 'Converse', sector: 'Кеды и стиль', origin: 'Глобал', tier: 'B', group: 'orange' },
  { brandId: 'easyjet', name: 'easyJet', shortName: 'easyJet', sector: 'Лоукостер', origin: 'Глобал', tier: 'B', group: 'transport' },
  { brandId: 'wizzair', name: 'Wizz Air', shortName: 'Wizz Air', sector: 'Лоукостер', origin: 'Глобал', tier: 'B', group: 'transport' },
  { brandId: 'wise', name: 'Wise', shortName: 'Wise', sector: 'Переводы', origin: 'Глобал', tier: 'B', group: 'amber' },
  { brandId: 'acer', name: 'Acer', shortName: 'Acer', sector: 'Ноутбуки и мониторы', origin: 'Глобал', tier: 'B', group: 'indigo' },
  { brandId: 'dropbox', name: 'Dropbox', shortName: 'Dropbox', sector: 'Облачное хранилище', origin: 'Глобал', tier: 'B', group: 'indigo' },
  { brandId: 'etsy', name: 'Etsy', shortName: 'Etsy', sector: 'Маркетплейс', origin: 'Глобал', tier: 'B', group: 'sky' },
  { brandId: 'soundcloud', name: 'SoundCloud', shortName: 'SoundCloud', sector: 'Музыка и аудио', origin: 'Глобал', tier: 'B', group: 'red' },
  { brandId: 'shazam', name: 'Shazam', shortName: 'Shazam', sector: 'Поиск музыки', origin: 'Глобал', tier: 'B', group: 'red' },

  // C — Mid-sized companies, secondary global chains & national networks (58)
  { brandId: 'bershka', name: 'Bershka', shortName: 'Bershka', sector: 'Молодёжная мода', origin: 'Глобал', tier: 'C', group: 'orange' },
  { brandId: 'pullbear', name: 'Pull&Bear', shortName: 'Pull&Bear', sector: 'Одежда', origin: 'Глобал', tier: 'C', group: 'orange' },
  { brandId: 'timberland', name: 'Timberland', shortName: 'Timberland', sector: 'Обувь', origin: 'Глобал', tier: 'C', group: 'orange' },
  { brandId: 'fila', name: 'Fila', shortName: 'Fila', sector: 'Спорт и стиль', origin: 'Глобал', tier: 'C', group: 'orange' },
  { brandId: 'krispykreme', name: 'Krispy Kreme', shortName: 'Krispy Kreme', sector: 'Пончики и кофе', origin: 'Глобал', tier: 'C', group: 'brown' },
  { brandId: 'littlecaesars', name: 'Little Caesars', shortName: 'Caesars', sector: 'Бюджетная пицца', origin: 'Глобал', tier: 'C', group: 'brown' },
  { brandId: 'baskinrobbins', name: 'Baskin-Robbins', shortName: 'BR', sector: 'Мороженое', origin: 'Глобал', tier: 'C', group: 'brown' },
  { brandId: 'cinnabon', name: 'Cinnabon', shortName: 'Cinnabon', sector: 'Выпечка и кофе', origin: 'Глобал', tier: 'C', group: 'brown' },
  { brandId: 'spirit', name: 'Spirit Air', shortName: 'Spirit', sector: 'Ультралоукостер', origin: 'Глобал', tier: 'C', group: 'transport' },
  { brandId: 'viber', name: 'Viber', shortName: 'Viber', sector: 'Мессенджер', origin: 'Глобал', tier: 'C', group: 'rose' },
  { brandId: 'coursera', name: 'Coursera', shortName: 'Coursera', sector: 'Онлайн-курсы', origin: 'Глобал', tier: 'C', group: 'indigo' },
  { brandId: 'udemy', name: 'Udemy', shortName: 'Udemy', sector: 'Видеокурсы', origin: 'Глобал', tier: 'C', group: 'indigo' },
  { brandId: 'trello', name: 'Trello', shortName: 'Trello', sector: 'Таск-менеджер', origin: 'Глобал', tier: 'C', group: 'indigo' },
  { brandId: 'opera', name: 'Opera', shortName: 'Opera', sector: 'Браузер', origin: 'Глобал', tier: 'C', group: 'indigo' },
  { brandId: 'fiverr', name: 'Fiverr', shortName: 'Fiverr', sector: 'Фриланс-биржа', origin: 'Глобал', tier: 'C', group: 'sky' },
  { brandId: 'kickstarter', name: 'Kickstarter', shortName: 'Kickstarter', sector: 'Краудфандинг', origin: 'Глобал', tier: 'C', group: 'sky' },
  { brandId: 'vimeo', name: 'Vimeo', shortName: 'Vimeo', sector: 'Видеохостинг', origin: 'Глобал', tier: 'C', group: 'red' },
  { brandId: 'patreon', name: 'Patreon', shortName: 'Patreon', sector: 'Подписки авторов', origin: 'Глобал', tier: 'C', group: 'red' },
  { brandId: 'behance', name: 'Behance', shortName: 'Behance', sector: 'Портфолио', origin: 'Глобал', tier: 'C', group: 'red' },
  { brandId: 'quora', name: 'Quora', shortName: 'Quora', sector: 'Вопросы и ответы', origin: 'Глобал', tier: 'C', group: 'red' },
  { brandId: 'lada', name: 'LADA', shortName: 'LADA', sector: 'Автопром', origin: 'СНГ', tier: 'C', group: 'emerald' },
  { brandId: 'tele2', name: 'T2 (Tele2)', shortName: 'T2', sector: 'Мобильная связь', origin: 'СНГ', tier: 'C', group: 'rose' },
  { brandId: 'mvideo', name: 'М.Видео', shortName: 'М.Видео', sector: 'Ритейл техники', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'lenta', name: 'Лента', shortName: 'Лента', sector: 'Гипермаркеты', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'perekrestok', name: 'Перекрёсток', shortName: 'Перекрёсток', sector: 'Супермаркеты', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'fixprice', name: 'Fix Price', shortName: 'Fix Price', sector: 'Дискаунтер', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'vkusvill', name: 'ВкусВилл', shortName: 'ВкусВилл', sector: 'Супермаркеты', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'samokat', name: 'Самокат', shortName: 'Самокат', sector: 'Доставка продуктов', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'sportmaster', name: 'Спортмастер', shortName: 'Спортмастер', sector: 'Спорттовары', origin: 'СНГ', tier: 'C', group: 'orange' },
  { brandId: 'svetofor', name: 'Светофор', shortName: 'Светофор', sector: 'Дискаунтер', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'dixy', name: 'Дикси', shortName: 'Дикси', sector: 'Магазины у дома', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'cian', name: 'Циан', shortName: 'Циан', sector: 'Недвижимость', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'detmir', name: 'Детский мир', shortName: 'Детский мир', sector: 'Детский ритейл', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'lamoda', name: 'Lamoda', shortName: 'Lamoda', sector: 'Онлайн-мода', origin: 'СНГ', tier: 'C', group: 'orange' },
  { brandId: 'goldapple', name: 'Золотое Яблоко', shortName: 'Зол. Яблоко', sector: 'Косметика и стиль', origin: 'СНГ', tier: 'C', group: 'orange' },
  { brandId: 'letual', name: 'ЛЭТУАЛЬ', shortName: 'ЛЭТУАЛЬ', sector: 'Парфюмерия', origin: 'СНГ', tier: 'C', group: 'orange' },
  { brandId: 'kari', name: 'Kari', shortName: 'Kari', sector: 'Обувь и аксессуары', origin: 'СНГ', tier: 'C', group: 'orange' },
  { brandId: 'gloriajeans', name: 'Gloria Jeans', shortName: 'GJ', sector: 'Одежда', origin: 'СНГ', tier: 'C', group: 'orange' },
  { brandId: 'ostin', name: "O'STIN", shortName: "O'STIN", sector: 'Повседневная мода', origin: 'СНГ', tier: 'C', group: 'orange' },
  { brandId: '2gis', name: '2ГИС', shortName: '2ГИС', sector: 'Карты и геосервис', origin: 'СНГ', tier: 'C', group: 'indigo' },
  { brandId: 's7', name: 'S7 Airlines', shortName: 'S7 Air', sector: 'Авиакомпания', origin: 'СНГ', tier: 'C', group: 'transport' },
  { brandId: 'pochta', name: 'Почта России', shortName: 'Почта РФ', sector: 'Почтовая сеть', origin: 'СНГ', tier: 'C', group: 'transport' },
  { brandId: 'pobeda', name: 'Победа', shortName: 'Победа', sector: 'Лоукостер', origin: 'СНГ', tier: 'C', group: 'transport' },
  { brandId: 'uralair', name: 'Уральские авиалинии', shortName: 'Урал Air', sector: 'Авиакомпания', origin: 'СНГ', tier: 'C', group: 'transport' },
  { brandId: 'cdek', name: 'СДЭК', shortName: 'СДЭК', sector: 'Доставка', origin: 'СНГ', tier: 'C', group: 'transport' },
  { brandId: 'delovlin', name: 'Деловые Линии', shortName: 'Дел. Линии', sector: 'Грузоперевозки', origin: 'СНГ', tier: 'C', group: 'transport' },
  { brandId: 'gaz', name: 'ГАЗ', shortName: 'ГАЗ', sector: 'Коммерческие авто', origin: 'СНГ', tier: 'C', group: 'emerald' },
  { brandId: 'belaz', name: 'БЕЛАЗ', shortName: 'БЕЛАЗ', sector: 'Карьерная техника', origin: 'СНГ', tier: 'C', group: 'emerald' },
  { brandId: 'mtz', name: 'МТЗ Беларус', shortName: 'Беларус', sector: 'Сельхозтехника', origin: 'СНГ', tier: 'C', group: 'emerald' },
  { brandId: 'citilink', name: 'Ситилинк', shortName: 'Ситилинк', sector: 'Цифровой ритейл', origin: 'СНГ', tier: 'C', group: 'sky' },
  { brandId: 'hh', name: 'HeadHunter', shortName: 'hh.ru', sector: 'Карьера и найм', origin: 'СНГ', tier: 'C', group: 'indigo' },
  { brandId: 'mailru', name: 'Mail.ru', shortName: 'Mail.ru', sector: 'Почта и портал', origin: 'СНГ', tier: 'C', group: 'indigo' },
  { brandId: 'dodo', name: 'Додо Пицца', shortName: 'Додо', sector: 'Пиццерии', origin: 'СНГ', tier: 'C', group: 'brown' },
  { brandId: 'kinopoisk', name: 'Кинопоиск', shortName: 'Кинопоиск', sector: 'Стриминг', origin: 'СНГ', tier: 'C', group: 'red' },
  { brandId: 'okru', name: 'Одноклассники', shortName: 'ОК', sector: 'Соцсеть', origin: 'СНГ', tier: 'C', group: 'red' },
  { brandId: 'ivi', name: 'Иви', shortName: 'Иви', sector: 'Онлайн-кинотеатр', origin: 'СНГ', tier: 'C', group: 'red' },
  { brandId: 'okko', name: 'Okko', shortName: 'Okko', sector: 'Стриминг', origin: 'СНГ', tier: 'C', group: 'red' },
  { brandId: 'rutube', name: 'RUTUBE', shortName: 'RUTUBE', sector: 'Видеохостинг', origin: 'СНГ', tier: 'C', group: 'red' },

  // D — Local, niche, starter & legacy companies (38 reserve + 28 on board = 66)
  { brandId: 'orienbank', name: 'Ориёнбанк', shortName: 'Ориёнбанк', sector: 'Банкинг', origin: 'Таджикистан', tier: 'D', group: 'amber' },
  { brandId: 'spitamen', name: 'Спитамен Банк', shortName: 'Спитамен', sector: 'Банкинг', origin: 'Таджикистан', tier: 'D', group: 'amber' },
  { brandId: 'zetmobile', name: 'ZET-Mobile', shortName: 'ZET-Mobile', sector: 'Мобильная связь', origin: 'Таджикистан', tier: 'D', group: 'rose' },
  { brandId: 'skype', name: 'Skype', shortName: 'Skype', sector: 'Видеозвонки', origin: 'Глобал', tier: 'D', group: 'rose' },
  { brandId: 'youla', name: 'Юла', shortName: 'Юла', sector: 'Классифайд', origin: 'СНГ', tier: 'D', group: 'sky' },
  { brandId: 'wish', name: 'Wish', shortName: 'Wish', sector: 'Дискаунт-маркет', origin: 'Глобал', tier: 'D', group: 'sky' },
  { brandId: 'somontj', name: 'Somon.tj', shortName: 'Somon.tj', sector: 'Классифайд', origin: 'Таджикистан', tier: 'D', group: 'sky' },
  { brandId: 'siyoma', name: 'Сиёма', shortName: 'Сиёма', sector: 'Напитки', origin: 'Таджикистан', tier: 'D', group: 'brown' },
  { brandId: 'obizulol', name: 'Оби Зулол', shortName: 'Оби Зулол', sector: 'Напитки', origin: 'Таджикистан', tier: 'D', group: 'brown' },
  { brandId: 'groupon', name: 'Groupon', shortName: 'Groupon', sector: 'Скидки и купоны', origin: 'Глобал', tier: 'D', group: 'sky' },
  { brandId: 'foursquare', name: 'Foursquare', shortName: 'Foursquare', sector: 'Геосервис', origin: 'Глобал', tier: 'D', group: 'indigo' },
  { brandId: 'icq', name: 'ICQ', shortName: 'ICQ', sector: 'Ретро-мессенджер', origin: 'Глобал', tier: 'D', group: 'rose' },
  { brandId: 'myspace', name: 'MySpace', shortName: 'MySpace', sector: 'Ретро-соцсеть', origin: 'Глобал', tier: 'D', group: 'red' },
  { brandId: 'litres', name: 'Литрес', shortName: 'Литрес', sector: 'Электронные книги', origin: 'СНГ', tier: 'D', group: 'red' },
  { brandId: 'dailymotion', name: 'Dailymotion', shortName: 'Dailymotion', sector: 'Видеохостинг', origin: 'Глобал', tier: 'D', group: 'red' },
  { brandId: 'flickr', name: 'Flickr', shortName: 'Flickr', sector: 'Фотохостинг', origin: 'Глобал', tier: 'D', group: 'red' },
  { brandId: 'imgur', name: 'Imgur', shortName: 'Imgur', sector: 'Хостинг картинок', origin: 'Глобал', tier: 'D', group: 'red' },
  { brandId: 'deviantart', name: 'DeviantArt', shortName: 'DeviantArt', sector: 'Арт-сообщество', origin: 'Глобал', tier: 'D', group: 'red' },
  { brandId: 'wattpad', name: 'Wattpad', shortName: 'Wattpad', sector: 'Онлайн-рассказы', origin: 'Глобал', tier: 'D', group: 'red' },
  { brandId: 'bandcamp', name: 'Bandcamp', shortName: 'Bandcamp', sector: 'Инди-музыка', origin: 'Глобал', tier: 'D', group: 'red' },
  { brandId: 'prezi', name: 'Prezi', shortName: 'Prezi', sector: 'Презентации', origin: 'Глобал', tier: 'D', group: 'indigo' },
  { brandId: 'bitly', name: 'Bitly', shortName: 'Bitly', sector: 'Сокращение ссылок', origin: 'Глобал', tier: 'D', group: 'indigo' },
  { brandId: 'wetransfer', name: 'WeTransfer', shortName: 'WeTransfer', sector: 'Обмен файлами', origin: 'Глобал', tier: 'D', group: 'indigo' },
  { brandId: 'regru', name: 'REG.RU', shortName: 'REG.RU', sector: 'Хостинг и DNS', origin: 'СНГ', tier: 'D', group: 'indigo' },
  { brandId: 'eldorado', name: 'Эльдорадо', shortName: 'Эльдорадо', sector: 'Ритейл техники', origin: 'СНГ', tier: 'D', group: 'sky' },
  { brandId: 'utair', name: 'Utair', shortName: 'Utair', sector: 'Региональные рейсы', origin: 'СНГ', tier: 'D', group: 'transport' },
  { brandId: 'boxberry', name: 'Boxberry', shortName: 'Boxberry', sector: 'Посылки и логистика', origin: 'СНГ', tier: 'D', group: 'transport' },
  { brandId: 'paz', name: 'ПАЗ', shortName: 'ПАЗ', sector: 'Автобусы', origin: 'СНГ', tier: 'D', group: 'emerald' },
  { brandId: 'kufar', name: 'Куфар', shortName: 'Куфар', sector: 'Классифайд', origin: 'СНГ', tier: 'D', group: 'sky' },
  { brandId: 'funday', name: 'FunDay', shortName: 'FunDay', sector: 'Семейная одежда', origin: 'СНГ', tier: 'D', group: 'orange' },
  { brandId: 'teremok', name: 'Теремок', shortName: 'Теремок', sector: 'Быстрое питание', origin: 'СНГ', tier: 'D', group: 'brown' },
  { brandId: 'kroshkakartoshka', name: 'Крошка Картошка', shortName: 'Картошка', sector: 'Фастфуд', origin: 'СНГ', tier: 'D', group: 'brown' },
  { brandId: 'onepricecoffee', name: 'One Price Coffee', shortName: 'One Price', sector: 'Кофейни', origin: 'СНГ', tier: 'D', group: 'brown' },
  { brandId: 'sushiwok', name: 'Суши Wok', shortName: 'Суши Wok', sector: 'Доставка суши', origin: 'СНГ', tier: 'D', group: 'brown' },
  { brandId: 'mumu', name: 'Му-Му', shortName: 'Му-Му', sector: 'Городские кафе', origin: 'СНГ', tier: 'D', group: 'brown' },
  { brandId: 'livejournal', name: 'Живой Журнал', shortName: 'ЖЖ', sector: 'Блог-платформа', origin: 'СНГ', tier: 'D', group: 'red' },
  { brandId: 'rambler', name: 'Рамблер', shortName: 'Рамблер', sector: 'Портал и новости', origin: 'СНГ', tier: 'D', group: 'indigo' },
  { brandId: 'drweb', name: 'Dr.Web', shortName: 'Dr.Web', sector: 'Антивирус', origin: 'СНГ', tier: 'D', group: 'indigo' },
];

export function getBoardTiles(_deckId: DeckId = 'default'): TileDefinition[] {
  const s = ACTIVE_BOARD_SPEC;
  const baseTiles: TileDefinition[] = [
    { index: 0, kind: 'go', name: 'Старт', shortName: 'Старт' },
    {
      index: 1,
      kind: 'property',
      ...s.brown[0],
      group: 'brown',
      price: 60,
      houseCost: 50,
      rents: [2, 10, 30, 90, 160, 250],
    },
    { index: 2, kind: 'chest', name: 'Казна', shortName: 'Казна' },
    {
      index: 3,
      kind: 'property',
      ...s.brown[1],
      group: 'brown',
      price: 60,
      houseCost: 50,
      rents: [4, 20, 60, 180, 320, 450],
    },
    { index: 4, kind: 'tax', name: 'Корпоративный налог', shortName: 'Налог', taxAmount: 200 },
    {
      index: 5,
      kind: 'transport',
      ...s.transports[0],
      group: 'transport',
      price: 200,
      rents: [25, 50, 100, 200],
    },
    {
      index: 6,
      kind: 'property',
      ...s.sky[0],
      group: 'sky',
      price: 100,
      houseCost: 50,
      rents: [6, 30, 90, 270, 400, 550],
    },
    { index: 7, kind: 'chance', name: 'Шанс', shortName: 'Шанс' },
    {
      index: 8,
      kind: 'property',
      ...s.sky[1],
      group: 'sky',
      price: 100,
      houseCost: 50,
      rents: [6, 30, 90, 270, 400, 550],
    },
    {
      index: 9,
      kind: 'property',
      ...s.sky[2],
      group: 'sky',
      price: 120,
      houseCost: 50,
      rents: [8, 40, 100, 300, 450, 600],
    },
    { index: 10, kind: 'jail', name: 'Тюрьма', shortName: 'Тюрьма', sector: 'Визит' },
    {
      index: 11,
      kind: 'property',
      ...s.rose[0],
      group: 'rose',
      price: 140,
      houseCost: 100,
      rents: [10, 50, 150, 450, 625, 750],
    },
    {
      index: 12,
      kind: 'utility',
      ...s.utilities[0],
      group: 'utility',
      price: 150,
    },
    {
      index: 13,
      kind: 'property',
      ...s.rose[1],
      group: 'rose',
      price: 140,
      houseCost: 100,
      rents: [10, 50, 150, 450, 625, 750],
    },
    {
      index: 14,
      kind: 'property',
      ...s.rose[2],
      group: 'rose',
      price: 160,
      houseCost: 100,
      rents: [12, 60, 180, 500, 700, 900],
    },
    {
      index: 15,
      kind: 'transport',
      ...s.transports[1],
      group: 'transport',
      price: 200,
      rents: [25, 50, 100, 200],
    },
    {
      index: 16,
      kind: 'property',
      ...s.orange[0],
      group: 'orange',
      price: 180,
      houseCost: 100,
      rents: [14, 70, 200, 550, 750, 950],
    },
    { index: 17, kind: 'chest', name: 'Казна', shortName: 'Казна' },
    {
      index: 18,
      kind: 'property',
      ...s.orange[1],
      group: 'orange',
      price: 180,
      houseCost: 100,
      rents: [14, 70, 200, 550, 750, 950],
    },
    {
      index: 19,
      kind: 'property',
      ...s.orange[2],
      group: 'orange',
      price: 200,
      houseCost: 100,
      rents: [16, 80, 220, 600, 800, 1000],
    },
    { index: 20, kind: 'dice_bet', name: 'Джекпот', shortName: 'Джекпот', sector: 'Ставка на кубик' },
    {
      index: 21,
      kind: 'property',
      ...s.red[0],
      group: 'red',
      price: 220,
      houseCost: 150,
      rents: [18, 90, 250, 700, 875, 1050],
    },
    { index: 22, kind: 'chance', name: 'Шанс', shortName: 'Шанс' },
    {
      index: 23,
      kind: 'property',
      ...s.red[1],
      group: 'red',
      price: 220,
      houseCost: 150,
      rents: [18, 90, 250, 700, 875, 1050],
    },
    {
      index: 24,
      kind: 'property',
      ...s.red[2],
      group: 'red',
      price: 240,
      houseCost: 150,
      rents: [20, 100, 300, 750, 925, 1100],
    },
    {
      index: 25,
      kind: 'transport',
      ...s.transports[2],
      group: 'transport',
      price: 200,
      rents: [25, 50, 100, 200],
    },
    {
      index: 26,
      kind: 'property',
      ...s.amber[0],
      group: 'amber',
      price: 260,
      houseCost: 150,
      rents: [22, 110, 330, 800, 975, 1150],
    },
    {
      index: 27,
      kind: 'property',
      ...s.amber[1],
      group: 'amber',
      price: 260,
      houseCost: 150,
      rents: [22, 110, 330, 800, 975, 1150],
    },
    {
      index: 28,
      kind: 'utility',
      ...s.utilities[1],
      group: 'utility',
      price: 150,
    },
    {
      index: 29,
      kind: 'property',
      ...s.amber[2],
      group: 'amber',
      price: 280,
      houseCost: 150,
      rents: [24, 120, 360, 850, 1025, 1200],
    },
    { index: 30, kind: 'go_to_jail', name: 'В тюрьму', shortName: 'В тюрьму', sector: 'Арест' },
    {
      index: 31,
      kind: 'property',
      ...s.emerald[0],
      group: 'emerald',
      price: 300,
      houseCost: 200,
      rents: [26, 130, 390, 900, 1100, 1275],
    },
    {
      index: 32,
      kind: 'property',
      ...s.emerald[1],
      group: 'emerald',
      price: 300,
      houseCost: 200,
      rents: [26, 130, 390, 900, 1100, 1275],
    },
    { index: 33, kind: 'chest', name: 'Казна', shortName: 'Казна' },
    {
      index: 34,
      kind: 'property',
      ...s.emerald[2],
      group: 'emerald',
      price: 320,
      houseCost: 200,
      rents: [28, 150, 450, 1000, 1200, 1400],
    },
    {
      index: 35,
      kind: 'transport',
      ...s.transports[3],
      group: 'transport',
      price: 200,
      rents: [25, 50, 100, 200],
    },
    { index: 36, kind: 'chance', name: 'Шанс', shortName: 'Шанс' },
    {
      index: 37,
      kind: 'property',
      ...s.indigo[0],
      group: 'indigo',
      price: 350,
      houseCost: 200,
      rents: [35, 175, 500, 1100, 1300, 1500],
    },
    { index: 38, kind: 'tax', name: 'Налог на капитал', shortName: 'Капитал', taxAmount: 100 },
    {
      index: 39,
      kind: 'property',
      ...s.indigo[1],
      group: 'indigo',
      price: 400,
      houseCost: 200,
      rents: [50, 200, 600, 1400, 1700, 2000],
    },
  ];

  return baseTiles.map((tile) => ({
    ...tile,
    price: tile.price !== undefined ? tile.price * ECONOMY_SCALE : undefined,
    houseCost: tile.houseCost !== undefined ? tile.houseCost * ECONOMY_SCALE : undefined,
    rents: tile.rents ? tile.rents.map((r) => r * ECONOMY_SCALE) : undefined,
    taxAmount: tile.taxAmount !== undefined ? tile.taxAmount * ECONOMY_SCALE : undefined,
  }));
}

export function getCardCatalog(): CatalogCard[] {
  const boardCards: CatalogCard[] = getBoardTiles('default')
    .filter(
      (t): t is TileDefinition & { brandId: string; group: PropertyGroup } =>
        (t.kind === 'property' || t.kind === 'transport' || t.kind === 'utility') &&
        Boolean(t.brandId && t.group)
    )
    .map((t) => ({
      brandId: t.brandId,
      name: t.name,
      shortName: t.shortName,
      sector: t.sector ?? '',
      origin: t.origin ?? 'Глобал',
      tier: t.tier ?? 'S',
      group: t.group,
      onBoard: true,
      boardTileIndex: t.index,
      boardPrice: t.price,
    }));

  const reserveCards: CatalogCard[] = RESERVE_CARDS.map((card) => ({
    brandId: card.brandId,
    name: card.name,
    shortName: card.shortName,
    sector: card.sector,
    origin: card.origin,
    tier: card.tier,
    group: card.group,
    onBoard: false,
  }));

  return [...boardCards, ...reserveCards].sort((a, b) => {
    const tierDiff = CARD_TIER_ORDER.indexOf(a.tier) - CARD_TIER_ORDER.indexOf(b.tier);
    if (tierDiff !== 0) return tierDiff;
    const boardDiff = Number(b.onBoard) - Number(a.onBoard);
    if (boardDiff !== 0) return boardDiff;
    const priceDiff = (b.boardPrice ?? 0) - (a.boardPrice ?? 0);
    if (priceDiff !== 0) return priceDiff;
    return a.name.localeCompare(b.name, 'ru');
  });
}

export const CHANCE_CARDS: CardEffect[] = [
  {
    id: 'ch_go',
    deck: 'chance',
    title: 'Успешное IPO',
    description: `Перейдите на клетку «Старт» и получите ${formatMoney(GO_SALARY)}.`,
    type: 'move',
    targetIndex: 0,
  },
  {
    id: 'ch_top',
    deck: 'chance',
    title: 'Совет директоров IT',
    description: `Перейдите в «${ACTIVE_BOARD_SPEC.indigo[1].name}».`,
    type: 'move',
    targetIndex: 39,
  },
  {
    id: 'ch_media',
    deck: 'chance',
    title: 'Медиа-экспансия',
    description: `Перейдите в «${ACTIVE_BOARD_SPEC.red[2].name}». За «Старт» — ${formatMoney(GO_SALARY)}.`,
    type: 'move',
    targetIndex: 24,
  },
  {
    id: 'ch_telecom',
    deck: 'chance',
    title: 'Телеком-контракт',
    description: `Перейдите в «${ACTIVE_BOARD_SPEC.rose[0].name}». За «Старт» — ${formatMoney(GO_SALARY)}.`,
    type: 'move',
    targetIndex: 11,
  },
  {
    id: 'ch_nearest_air',
    deck: 'chance',
    title: 'Срочный чартер',
    description: 'Перелетите к ближайшей авиакомпании. Если она занята, оплатите двойную аренду.',
    type: 'move_nearest',
    nearestKind: 'transport',
    rentMultiplier: 2,
  },
  {
    id: 'ch_nearest_util',
    deck: 'chance',
    title: 'Энергетический аудит',
    description: `Перейдите к ближайшему объекту энергетики и индустрии. Если он занят, бросьте кубики заново и оплатите ${formatMoney(UTILITY_BOTH_MULTIPLIER)}× суммы.`,
    type: 'move_nearest',
    nearestKind: 'utility',
    rentMultiplier: UTILITY_BOTH_MULTIPLIER,
  },
  {
    id: 'ch_hub',
    deck: 'chance',
    title: 'Деловой перелёт',
    description: `Перелетите в «${ACTIVE_BOARD_SPEC.transports[0].name}». За «Старт» — ${formatMoney(GO_SALARY)}.`,
    type: 'move',
    targetIndex: 5,
  },
  {
    id: 'ch_back3',
    deck: 'chance',
    title: 'Коррекция рынка',
    description: 'Откатитесь на 3 клетки назад.',
    type: 'move_relative',
    steps: -3,
  },
  {
    id: 'ch_dividend',
    deck: 'chance',
    title: 'Квартальные дивиденды',
    description: `Портфель акций принёс прибыль. Получите ${formatMoney(100 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: 100 * ECONOMY_SCALE,
  },
  {
    id: 'ch_bond',
    deck: 'chance',
    title: 'Погашение облигаций',
    description: `Купонный доход по корпоративным бумагам. Получите ${formatMoney(150 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: 150 * ECONOMY_SCALE,
  },
  {
    id: 'ch_fine',
    deck: 'chance',
    title: 'Штраф регулятора',
    description: `Оплатите штраф ${formatMoney(50 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: -50 * ECONOMY_SCALE,
  },
  {
    id: 'ch_board_pay',
    deck: 'chance',
    title: 'Председатель правления',
    description: `Выплатите каждому активному игроку по ${formatMoney(50 * ECONOMY_SCALE)}.`,
    type: 'pay_all',
    amount: 50 * ECONOMY_SCALE,
  },
  {
    id: 'ch_repairs',
    deck: 'chance',
    title: 'Ребрендинг сети',
    description: `Оплатите ${formatMoney(25 * ECONOMY_SCALE)} за каждый филиал и ${formatMoney(100 * ECONOMY_SCALE)} за каждый холдинг.`,
    type: 'repairs',
    perHouse: 25 * ECONOMY_SCALE,
    perHotel: 100 * ECONOMY_SCALE,
  },
  {
    id: 'ch_jail_free',
    deck: 'chance',
    title: 'Корпоративные юристы',
    description: 'Освобождение из тюрьмы без залога. Сохраняется до использования.',
    type: 'jail_free',
  },
  {
    id: 'ch_jail',
    deck: 'chance',
    title: 'Антимонопольный арест',
    description: 'Отправляйтесь прямо в тюрьму без прохождения «Старта».',
    type: 'jail',
  },
];

export const CHEST_CARDS: CardEffect[] = [
  {
    id: 'cc_go',
    deck: 'chest',
    title: 'Новый финансовый год',
    description: `Вернитесь на клетку «Старт» и получите ${formatMoney(GO_SALARY)}.`,
    type: 'move',
    targetIndex: 0,
  },
  {
    id: 'cc_error',
    deck: 'chest',
    title: 'Бонус биржи',
    description: `Удачное закрытие квартала. Получите ${formatMoney(200 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: 200 * ECONOMY_SCALE,
  },
  {
    id: 'cc_grant',
    deck: 'chest',
    title: 'Венчурный раунд',
    description: `Инвесторы оценили ваш рост. Получите ${formatMoney(100 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: 100 * ECONOMY_SCALE,
  },
  {
    id: 'cc_sale',
    deck: 'chest',
    title: 'Продажа доли стартапа',
    description: `Успешный выход из миноритарного пакета. Получите ${formatMoney(50 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: 50 * ECONOMY_SCALE,
  },
  {
    id: 'cc_tax_refund',
    deck: 'chest',
    title: 'Налоговый вычет R&D',
    description: `Возврат налога на инновации. Получите ${formatMoney(40 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: 40 * ECONOMY_SCALE,
  },
  {
    id: 'cc_consulting',
    deck: 'chest',
    title: 'Гонорар за консалтинг',
    description: `Вы помогли партнёрам выйти на рынок. Получите ${formatMoney(75 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: 75 * ECONOMY_SCALE,
  },
  {
    id: 'cc_collect',
    deck: 'chest',
    title: 'Роялти за патенты',
    description: `Получите по ${formatMoney(50 * ECONOMY_SCALE)} от каждого активного игрока.`,
    type: 'collect_all',
    amount: 50 * ECONOMY_SCALE,
  },
  {
    id: 'cc_insurance',
    deck: 'chest',
    title: 'Киберстрахование',
    description: `Оплатите защиту корпоративных активов ${formatMoney(50 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: -50 * ECONOMY_SCALE,
  },
  {
    id: 'cc_audit_fee',
    deck: 'chest',
    title: 'Внешний аудит',
    description: `Оплатите проверку финансовой отчётности — ${formatMoney(75 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: -75 * ECONOMY_SCALE,
  },
  {
    id: 'cc_charity',
    deck: 'chest',
    title: 'ESG-фонд',
    description: `Взнос в программу устойчивого развития — ${formatMoney(100 * ECONOMY_SCALE)}.`,
    type: 'money',
    amount: -100 * ECONOMY_SCALE,
  },
  {
    id: 'cc_capex',
    deck: 'chest',
    title: 'Модернизация офисов',
    description: `Оплатите ${formatMoney(40 * ECONOMY_SCALE)} за каждый филиал и ${formatMoney(115 * ECONOMY_SCALE)} за каждый холдинг.`,
    type: 'repairs',
    perHouse: 40 * ECONOMY_SCALE,
    perHotel: 115 * ECONOMY_SCALE,
  },
  {
    id: 'cc_jail_free',
    deck: 'chest',
    title: 'Поручительство правления',
    description: 'Освобождение из тюрьмы без залога. Сохраняется до использования.',
    type: 'jail_free',
  },
  {
    id: 'cc_jail',
    deck: 'chest',
    title: 'Налоговая проверка',
    description: 'Отправляйтесь прямо в тюрьму без прохождения «Старта».',
    type: 'jail',
  },
];

export function getTileGridPosition(index: number): {
  row: number;
  col: number;
  side: 'corner' | 'bottom' | 'left' | 'top' | 'right';
} {
  const i = ((index % 40) + 40) % 40;
  if (i === 0) return { row: 1, col: 1, side: 'corner' };
  if (i < 10) return { row: 1, col: 1 + i, side: 'top' };
  if (i === 10) return { row: 1, col: 11, side: 'corner' };
  if (i < 20) return { row: 1 + (i - 10), col: 11, side: 'right' };
  if (i === 20) return { row: 11, col: 11, side: 'corner' };
  if (i < 30) return { row: 11, col: 11 - (i - 20), side: 'bottom' };
  if (i === 30) return { row: 11, col: 1, side: 'corner' };
  return { row: 11 - (i - 30), col: 1, side: 'left' };
}

export function getTileCenterPercent(index: number): { x: number; y: number } {
  const { row, col } = getTileGridPosition(index);
  const total = 9 + BOARD_CORNER_FR * 2;
  const trackOffset = (idx: number): number => {
    if (idx === 1) return BOARD_CORNER_FR / 2;
    if (idx === 11) return BOARD_CORNER_FR + 9 + BOARD_CORNER_FR / 2;
    return BOARD_CORNER_FR + (idx - 2) + 0.5;
  };
  return {
    x: (trackOffset(col) / total) * 100,
    y: (trackOffset(row) / total) * 100,
  };
}

type TokenOffset = { dx: number; dy: number };

const TOKEN_INNER_LAYOUTS: Record<'corner' | 'vertical' | 'horizontal', Record<number, TokenOffset[]>> = {
  // Corner tiles (1.75fr x 1.75fr): balanced centered clusters inside the tile
  corner: {
    1: [{ dx: 0, dy: 0 }],
    2: [
      { dx: -0.25, dy: 0 },
      { dx: 0.25, dy: 0 },
    ],
    3: [
      { dx: -0.25, dy: -0.2 },
      { dx: 0.25, dy: -0.2 },
      { dx: 0, dy: 0.24 },
    ],
    4: [
      { dx: -0.25, dy: -0.24 },
      { dx: 0.25, dy: -0.24 },
      { dx: -0.25, dy: 0.24 },
      { dx: 0.25, dy: 0.24 },
    ],
    5: [
      { dx: -0.42, dy: -0.22 },
      { dx: 0, dy: -0.22 },
      { dx: 0.42, dy: -0.22 },
      { dx: -0.24, dy: 0.24 },
      { dx: 0.24, dy: 0.24 },
    ],
    6: [
      { dx: -0.42, dy: -0.22 },
      { dx: 0, dy: -0.22 },
      { dx: 0.42, dy: -0.22 },
      { dx: -0.42, dy: 0.22 },
      { dx: 0, dy: 0.22 },
      { dx: 0.42, dy: 0.22 },
    ],
  },
  // Top & Bottom tiles (1fr wide x 1.75fr tall): spread along taller vertical axis first
  vertical: {
    1: [{ dx: 0, dy: 0 }],
    2: [
      { dx: 0, dy: -0.25 },
      { dx: 0, dy: 0.25 },
    ],
    3: [
      { dx: 0, dy: -0.44 },
      { dx: 0, dy: 0 },
      { dx: 0, dy: 0.44 },
    ],
    4: [
      { dx: -0.24, dy: -0.25 },
      { dx: 0.24, dy: -0.25 },
      { dx: -0.24, dy: 0.25 },
      { dx: 0.24, dy: 0.25 },
    ],
    5: [
      { dx: -0.24, dy: -0.44 },
      { dx: 0.24, dy: -0.44 },
      { dx: 0, dy: 0 },
      { dx: -0.24, dy: 0.44 },
      { dx: 0.24, dy: 0.44 },
    ],
    6: [
      { dx: -0.24, dy: -0.44 },
      { dx: 0.24, dy: -0.44 },
      { dx: -0.24, dy: 0 },
      { dx: 0.24, dy: 0 },
      { dx: -0.24, dy: 0.44 },
      { dx: 0.24, dy: 0.44 },
    ],
  },
  // Left & Right tiles (1.75fr wide x 1fr tall): spread along wider horizontal axis first
  horizontal: {
    1: [{ dx: 0, dy: 0 }],
    2: [
      { dx: -0.25, dy: 0 },
      { dx: 0.25, dy: 0 },
    ],
    3: [
      { dx: -0.44, dy: 0 },
      { dx: 0, dy: 0 },
      { dx: 0.44, dy: 0 },
    ],
    4: [
      { dx: -0.25, dy: -0.24 },
      { dx: 0.25, dy: -0.24 },
      { dx: -0.25, dy: 0.24 },
      { dx: 0.25, dy: 0.24 },
    ],
    5: [
      { dx: -0.44, dy: -0.24 },
      { dx: -0.44, dy: 0.24 },
      { dx: 0, dy: 0 },
      { dx: 0.44, dy: -0.24 },
      { dx: 0.44, dy: 0.24 },
    ],
    6: [
      { dx: -0.44, dy: -0.24 },
      { dx: 0, dy: -0.24 },
      { dx: 0.44, dy: -0.24 },
      { dx: -0.44, dy: 0.24 },
      { dx: 0, dy: 0.24 },
      { dx: 0.44, dy: 0.24 },
    ],
  },
};

export function getTileTokenPositionPercent(
  index: number,
  slotIndex: number,
  siblingCount = 6
): { x: number; y: number } {
  const { side } = getTileGridPosition(index);
  const center = getTileCenterPercent(index);
  const total = 9 + BOARD_CORNER_FR * 2;
  const shapeKey: 'corner' | 'vertical' | 'horizontal' =
    side === 'corner' ? 'corner' : side === 'top' || side === 'bottom' ? 'vertical' : 'horizontal';
  const clampedCount = Math.min(6, Math.max(1, Math.round(siblingCount)));
  const slots = TOKEN_INNER_LAYOUTS[shapeKey][clampedCount];
  const offset = slots[Math.max(0, slotIndex) % slots.length];
  return {
    x: center.x + (offset.dx / total) * 100,
    y: center.y + (offset.dy / total) * 100,
  };
}

export function formatMoney(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return amount < 0 ? `-$${formatted}` : `$${formatted}`;
}

export type DeckId = 'default' | 'corp_world_cis' | 'corp_cis' | 'corp_global';

export type CardTier = 'SSS' | 'SS' | 'S' | 'A' | 'B' | 'C' | 'D';

export type CardOrigin = 'Таджикистан' | 'Глобал' | 'СНГ';

export interface CatalogCard {
  brandId: string;
  name: string;
  shortName: string;
  sector: string;
  origin: CardOrigin;
  tier: CardTier;
  group: PropertyGroup;
  onBoard: boolean;
  boardTileIndex?: number;
  boardPrice?: number;
}

export type TileKind =
  | 'go'
  | 'property'
  | 'transport'
  | 'utility'
  | 'chance'
  | 'chest'
  | 'tax'
  | 'jail'
  | 'dice_bet'
  | 'go_to_jail';

export type PropertyGroup =
  | 'brown'
  | 'sky'
  | 'rose'
  | 'orange'
  | 'red'
  | 'amber'
  | 'emerald'
  | 'indigo'
  | 'transport'
  | 'utility';

export interface TileDefinition {
  index: number;
  kind: TileKind;
  name: string;
  shortName: string;
  brandId?: string;
  sector?: string;
  origin?: CardOrigin;
  tier?: CardTier;
  group?: PropertyGroup;
  price?: number;
  houseCost?: number;
  rents?: number[]; // [base, 1 branch, 2, 3, 4, holding/hotel]
  taxAmount?: number;
}

export interface PropertyState {
  ownerId: string | null;
  houses: number; // 0..4 branches, 5 = holding (hotel)
  mortgaged: boolean;
  mortgageTurnsLeft?: number;
}

export interface TileActionInfo {
  isOwner: boolean;
  hasMonopoly: boolean;
  sectorOwnedCount: number;
  activeSectorOwnedCount: number;
  sectorTotalCount: number;
  currentRent: number;
  canBuild: boolean;
  buildReason?: string;
  canSell: boolean;
  sellReason?: string;
  canMortgage: boolean;
  mortgageReason?: string;
  canUnmortgage: boolean;
  unmortgageReason?: string;
  unmortgageCost: number;
  mortgageValue: number;
}

export type TokenShape = 'circle' | 'diamond' | 'square' | 'triangle' | 'hex' | 'ring';

export type DiceSkinId = 'classic' | 'obsidian' | 'ruby' | 'brass' | 'emerald';

export interface Player {
  id: string;
  name: string;
  color: string;
  token: TokenShape;
  diceSkin: DiceSkinId;
  isBot: boolean;
  connected: boolean;
  balance: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  jailFreeDecks?: Array<'chance' | 'chest'>;
  bankrupt: boolean;
  doublesStreak: number;
  stats: {
    turnsTaken: number;
    rentCollected: number;
    rentPaid: number;
    propertiesBought: number;
    lapsPassed: number;
  };
}

export interface CardEffect {
  id: string;
  deck: 'chance' | 'chest';
  title: string;
  description: string;
  type:
    | 'money'
    | 'move'
    | 'move_relative'
    | 'move_nearest'
    | 'jail'
    | 'jail_free'
    | 'collect_all'
    | 'pay_all'
    | 'repairs';
  amount?: number;
  targetIndex?: number;
  steps?: number;
  nearestKind?: 'transport' | 'utility';
  rentMultiplier?: number;
  perHouse?: number;
  perHotel?: number;
}

export interface RentEventNotice {
  id: string;
  tileIndex: number;
  payerId: string;
  ownerId: string;
  amount: number;
  timestamp: number;
}

export interface AuctionState {
  tileIndex: number;
  highestBid: number;
  highestBidderId: string | null;
  activeBidderIds: string[];
  currentTurnBidderId: string;
  startedAt: number;
}

export interface KickVoteState {
  id: string;
  targetPlayerId: string;
  initiatorPlayerId: string;
  eligibleVoterIds: string[];
  votes: Record<string, 'yes' | 'no'>;
  requiredYes: number;
  startedAt: number;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerProperties: number[];
  requestProperties: number[];
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string | null;
  senderName: string;
  senderColor?: string;
  recipientId?: string | null;
  recipientName?: string;
  recipientColor?: string;
  text: string;
  timestamp: number;
  kind: 'chat' | 'event';
}

export interface MoneyDelta {
  id: string;
  playerId: string;
  amount: number;
  reason: string;
  timestamp: number;
}

export interface LastMove {
  id: string;
  playerId: string;
  from: number;
  to: number;
  passedGo: boolean;
  dice: [number, number];
  isDouble: boolean;
  isTeleport?: boolean;
  /** Intermediate tile (Chance/Chest/Go-to-Jail) landed on before a secondary card jump */
  viaTileIndex?: number;
  /** Pause duration (ms) at viaTileIndex so players can read the triggered card before jumping */
  cardPauseMs?: number;
  /** True when the second leg moves backwards (e.g., Chance "-3 steps") */
  leg2Backward?: boolean;
  timestamp: number;
}

export interface DiceBetResult {
  id: string;
  playerId: string;
  picks: number[];
  rolled: number;
  won: boolean;
  delta: number;
  timestamp: number;
}

export type TurnPhase =
  | 'awaiting_roll'
  | 'awaiting_decision'
  | 'awaiting_auction'
  | 'awaiting_dice_bet'
  | 'awaiting_end_turn';

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export type StartingBalanceOption = 10000 | 15000 | 20000;
export type TurnTimerOption = 0 | 45 | 60 | 90;

export interface RoomSettings {
  startingBalance: StartingBalanceOption;
  turnTimerSec: TurnTimerOption;
  lateGameEconomy: boolean;
}

export interface GameSnapshot {
  winnerId: string;
  winnerName: string;
  winnerColor: string;
  rounds: number;
  durationSec: number;
  standings: Array<{
    id: string;
    name: string;
    color: string;
    netWorth: number;
    propertiesCount: number;
    lapsPassed: number;
    rentCollected: number;
    bankrupt: boolean;
  }>;
}

export interface PendingDebt {
  debtorId: string;
  creditorId: string | null;
  amount: number;
  isRent?: boolean;
  requireFullPayment?: boolean;
  reason?: string;
  /** Exact split when debt involves multiple creditors and/or the Bank (key '__bank__' = Bank) */
  creditorShares?: Record<string, number>;
}

export interface GamePauseState {
  pausedByPlayerId: string;
  pausedByName: string;
  pausedAt: number;
  remainingTurnMs: number | null;
}

export interface RoomState {
  code: string;
  deckId: DeckId;
  settings: RoomSettings;
  turnDeadlineAt: number | null;
  pause: GamePauseState | null;
  status: RoomStatus;
  hostId: string;
  players: Player[];
  properties: Record<number, PropertyState>;
  currentTurnIndex: number;
  turnPhase: TurnPhase;
  round: number;
  dice: [number, number];
  lastMove: LastMove | null;
  lastRentEvent: RentEventNotice | null;
  lastDiceBetResult: DiceBetResult | null;
  activeCard: (CardEffect & { drawnByPlayerId: string; drawnAt: number }) | null;
  auction: AuctionState | null;
  trades: TradeOffer[];
  chat: ChatMessage[];
  recentDeltas: MoneyDelta[];
  startedAt: number | null;
  finishedSnapshot: GameSnapshot | null;
  pendingDebt: PendingDebt | null;
  pendingDebtQueue?: PendingDebt[];
  chanceDeck?: string[];
  chestDeck?: string[];
  builtGroupsThisTurn?: PropertyGroup[];
  goBonusDisabledAnnounced?: boolean;
  lastAnnouncedLateTaxLevel?: number;
  lateTaxChargedThisTurn?: boolean;
  kickVote: KickVoteState | null;
  kickCooldowns?: Record<string, number>;
}

export type ClientMessage =
  | { type: 'room:create'; playerName: string; deckId: DeckId; sessionId: string; quickSolo?: boolean }
  | { type: 'room:join'; roomCode: string; playerName: string; sessionId: string }
  | { type: 'room:reconnect'; roomCode: string; sessionId: string }
  | { type: 'room:leave' }
  | { type: 'room:set_deck'; deckId: DeckId }
  | { type: 'room:update_settings'; settings: Partial<RoomSettings> }
  | { type: 'room:add_bot' }
  | { type: 'room:remove_bot'; botId: string }
  | { type: 'room:update_profile'; color: string; token: TokenShape }
  | { type: 'game:start' }
  | { type: 'game:restart' }
  | { type: 'game:pause' }
  | { type: 'game:resume' }
  | { type: 'game:roll' }
  | { type: 'game:buy' }
  | { type: 'game:start_auction' }
  | { type: 'game:auction_bid'; amount: number }
  | { type: 'game:auction_pass' }
  | { type: 'game:dice_bet_play'; picks: number[] }
  | { type: 'game:dice_bet_skip' }
  | { type: 'game:end_turn' }
  | { type: 'game:pay_jail' }
  | { type: 'game:use_jail_card' }
  | { type: 'game:build_house'; tileIndex: number }
  | { type: 'game:sell_house'; tileIndex: number }
  | { type: 'game:mortgage'; tileIndex: number }
  | { type: 'game:unmortgage'; tileIndex: number }
  | { type: 'game:declare_bankruptcy' }
  | { type: 'game:pay_debt' }
  | { type: 'game:kick_nominate'; targetPlayerId: string }
  | { type: 'game:kick_vote'; vote: 'yes' | 'no' }
  | { type: 'game:kick_cancel' }
  | { type: 'trade:propose'; toPlayerId: string; offerCash: number; requestCash: number; offerProperties: number[]; requestProperties: number[] }
  | { type: 'trade:respond'; tradeId: string; accept: boolean }
  | { type: 'chat:send'; text: string; recipientId?: string | null };

export type ServerMessage =
  | { type: 'room:state'; state: RoomState; playerId: string }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'error'; message: string };

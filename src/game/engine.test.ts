import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBotToRoom,
  addPlayerToRoom,
  buildHouse,
  buyCurrentProperty,
  calculateRent,
  canNominateKick,
  cancelKickVote,
  castKickVote,
  createRoom,
  declareBankruptcy,
  endTurn,
  getActiveHumanTurnActor,
  getBankSupply,
  getTileActionInfo,
  getTileDisplayAmount,
  getVisibleRoomStateForPlayer,
  isTileTradable,
  mortgageProperty,
  passAuction,
  pauseGame,
  payJailBail,
  payPendingDebt,
  placeAuctionBid,
  playDiceBet,
  proposeTrade,
  pushChatMessage,
  removeBotFromRoom,
  resolveTurnTimeout,
  respondTrade,
  resumeGame,
  rollDice,
  runBotStep,
  sellHouse,
  skipDiceBet,
  startAuction,
  startGame,
  startKickVote,
  unmortgageProperty,
  updateRoomSettings,
  useJailFreeCard,
  type EngineRng,
} from './engine';
import {
  AUCTION_BID_STEP,
  CARD_TIER_ORDER,
  CHANCE_CARDS,
  CHEST_CARDS,
  DICE_BET_REWARDS,
  DICE_BET_STAKE,
  DICE_SKIN_IDS,
  ECONOMY_SCALE,
  GO_BONUS_CUTOFF_MS,
  GO_EXACT_BONUS,
  GO_SALARY,
  GROUP_META,
  JAIL_BAIL,
  KICK_VOTE_COOLDOWN_MS,
  LATE_GAME_TAX_BASE,
  LATE_GAME_TAX_INCREMENT,
  LATE_GAME_TAX_START_MS,
  LATE_GAME_TAX_STEP_MS,
  MAX_BANK_HOTELS,
  MAX_BANK_HOUSES,
  MORTGAGE_EXPIRY_TURNS,
  PLAYER_COLORS,
  STARTING_BALANCE,
  START_TIMER_WARNING_WINDOW_MS,
  UTILITY_BOTH_MULTIPLIER,
  UTILITY_SINGLE_MULTIPLIER,
  formatMoney,
  getBoardTiles,
  getCardCatalog,
  getLateGameEconomyStatus,
  getStartTileCountdown,
  getTileCenterPercent,
  getTileGridPosition,
  getTileTokenPositionPercent,
} from '../shared/boardData';

function fixedRng(diceSeq: number[], pickSeq: number[] = [0]): EngineRng {
  let d = 0;
  let p = 0;
  return {
    die: () => diceSeq[d++ % diceSeq.length],
    pick: (len: number) => pickSeq[p++ % pickSeq.length] % len,
  };
}

const IDENTITY_SHUFFLE_RNG: EngineRng = {
  die: () => 1,
  pick: (len: number) => Math.max(0, len - 1),
};

function setupTwoPlayerGame() {
  const state = createRoom('ABCD', 'p1', 'Алиса', 'corp_world_cis');
  addPlayerToRoom(state, 'p2', 'Борис');
  const started = startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);
  assert.equal(started.ok, true);
  return state;
}

test('corporate decks expose 40 tiles with corporate brandIds and no city decks', () => {
  for (const deckId of ['corp_world_cis', 'corp_cis', 'corp_global'] as const) {
    const tiles = getBoardTiles(deckId);
    assert.equal(tiles.length, 40);
    const buyables = tiles.filter(
      (t) => t.kind === 'property' || t.kind === 'transport' || t.kind === 'utility'
    );
    assert.equal(buyables.length, 28);
    for (const tile of buyables) {
      assert.ok(tile.brandId && tile.brandId.length > 0, `Missing brandId on ${tile.name}`);
      assert.ok(tile.sector && tile.sector.length > 0, `Missing sector on ${tile.name}`);
    }
  }
});

test('rolls dice, moves player, buys corporation, and advances turn', () => {
  const state = setupTwoPlayerGame();
  // Roll 1 + 2 = 3 -> Tile 3 (Cofix, $6 000)
  const res = rollDice(state, 'p1', fixedRng([1, 2]));
  assert.equal(res.ok, true);
  assert.equal(state.players[0].position, 3);
  assert.equal(state.turnPhase, 'awaiting_decision');

  const buy = buyCurrentProperty(state, 'p1');
  assert.equal(buy.ok, true);
  assert.equal(state.properties[3].ownerId, 'p1');
  assert.equal(state.players[0].balance, STARTING_BALANCE - 60 * ECONOMY_SCALE);
  assert.equal(state.turnPhase, 'awaiting_end_turn');

  const end = endTurn(state, 'p1');
  assert.equal(end.ok, true);
  assert.equal(state.currentTurnIndex, 1);
  assert.equal(state.turnPhase, 'awaiting_roll');
});

test('passing GO awards $200 salary', () => {
  const state = setupTwoPlayerGame();
  state.players[0].position = 37;
  const res = rollDice(state, 'p1', fixedRng([2, 4]));
  assert.equal(res.ok, true);
  assert.equal(state.players[0].position, 3);
  assert.equal(state.players[0].balance, STARTING_BALANCE + GO_SALARY);
});

test('getTileActionInfo enforces sector monopoly, even branch building, and mortgage locks', () => {
  const state = setupTwoPlayerGame();
  // Brown sector: Додо Пицца (1) and Starbucks (3)
  state.properties[1].ownerId = 'p1';
  const partialInfo = getTileActionInfo(state, 'p1', 1);
  assert.equal(partialInfo.hasMonopoly, false);
  assert.equal(partialInfo.sectorOwnedCount, 1);
  assert.equal(partialInfo.sectorTotalCount, 2);
  assert.equal(partialInfo.canBuild, false);
  assert.match(partialInfo.buildReason ?? '', /1\/2/);
  assert.equal(calculateRent(state, 1, 7), 2 * ECONOMY_SCALE);

  state.properties[3].ownerId = 'p1';
  const monopolyInfo = getTileActionInfo(state, 'p1', 1);
  assert.equal(monopolyInfo.hasMonopoly, true);
  assert.equal(monopolyInfo.canBuild, true);
  // Regular monopolies have no ×2 rent bonus without branches (base rent remains $20)
  assert.equal(monopolyInfo.currentRent, 2 * ECONOMY_SCALE);

  // Build 1 branch on tile 1
  assert.equal(buildHouse(state, 'p1', 1).ok, true);
  assert.equal(state.properties[1].houses, 1);
  assert.equal(calculateRent(state, 1, 7), 10 * ECONOMY_SCALE);

  // Second build in same sector on same turn is blocked (1 per sector per turn)
  const sameTurnBlock = getTileActionInfo(state, 'p1', 3);
  assert.equal(sameTurnBlock.canBuild, false);
  assert.match(sameTurnBlock.buildReason ?? '', /1 филиала/i);
  assert.equal(buildHouse(state, 'p1', 3).ok, false);

  // Simulate next turn for p1 -> even-build rule blocks tile 1 until tile 3 catches up
  state.builtGroupsThisTurn = [];
  const unevenInfo = getTileActionInfo(state, 'p1', 1);
  assert.equal(unevenInfo.canBuild, false);
  assert.match(unevenInfo.buildReason ?? '', /равномерно/i);
  assert.equal(buildHouse(state, 'p1', 1).ok, false);

  // Mortgage blocked while sector has branches
  const mortBlocked = getTileActionInfo(state, 'p1', 3);
  assert.equal(mortBlocked.canMortgage, false);

  // Build 1 branch on tile 3, then next turn tile 1 can upgrade to 2
  assert.equal(buildHouse(state, 'p1', 3).ok, true);
  state.builtGroupsThisTurn = [];
  assert.equal(buildHouse(state, 'p1', 1).ok, true);
  assert.equal(state.properties[1].houses, 2);

  // Sell branch returns half cost
  const beforeSell = state.players[0].balance;
  assert.equal(sellHouse(state, 'p1', 1).ok, true);
  assert.equal(state.players[0].balance, beforeSell + 25 * ECONOMY_SCALE);
});

test('landing on opponent corporation records lastRentEvent and transfers rent', () => {
  const state = setupTwoPlayerGame();
  state.properties[6].ownerId = 'p2'; // base rent $600
  const p1Before = state.players[0].balance;
  const p2Before = state.players[1].balance;

  const res = rollDice(state, 'p1', fixedRng([2, 4])); // 6
  assert.equal(res.ok, true);
  assert.equal(state.players[0].balance, p1Before - 6 * ECONOMY_SCALE);
  assert.equal(state.players[1].balance, p2Before + 6 * ECONOMY_SCALE);
  assert.equal(state.lastRentEvent?.tileIndex, 6);
  assert.equal(state.lastRentEvent?.amount, 6 * ECONOMY_SCALE);
  assert.equal(state.lastRentEvent?.ownerId, 'p2');
});

test('three consecutive doubles sends player to jail, and bail releases them', () => {
  const state = setupTwoPlayerGame();
  // Ensure tile 2 (Chest) draws a non-jail card deterministically despite shuffled deck
  const safeChest = CHEST_CARDS.find((c) => c.type === 'money');
  assert.ok(safeChest);
  state.chestDeck = [safeChest.id, ...(state.chestDeck ?? []).filter((id) => id !== safeChest.id)];

  rollDice(state, 'p1', fixedRng([1, 1]));
  assert.equal(state.turnPhase, 'awaiting_roll');
  assert.equal(state.players[0].doublesStreak, 1);

  rollDice(state, 'p1', fixedRng([2, 2]));
  assert.equal(state.turnPhase, 'awaiting_decision');
  buyCurrentProperty(state, 'p1');
  assert.equal(state.turnPhase, 'awaiting_roll');
  assert.equal(state.players[0].doublesStreak, 2);

  rollDice(state, 'p1', fixedRng([3, 3]));
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.turnPhase, 'awaiting_end_turn');

  endTurn(state, 'p1');
  rollDice(state, 'p2', fixedRng([1, 3]));
  endTurn(state, 'p2');
  const balBefore = state.players[0].balance;
  const bail = payJailBail(state, 'p1');
  assert.equal(bail.ok, true);
  assert.equal(state.players[0].inJail, false);
  assert.equal(state.players[0].balance, balBefore - JAIL_BAIL);
});

test('auction excludes initiator, starts at card price from next player, enforces AUCTION_BID_STEP, and awards to last active bidder', () => {
  const state = createRoom('AU3P', 'p1', 'Алиса', 'default');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);

  // Roll 1 + 2 = 3 -> Tile 3 ($600). p1 sends to auction -> p1 is NOT asked again!
  rollDice(state, 'p1', fixedRng([1, 2]));
  assert.equal(startAuction(state, 'p1').ok, true);
  assert.equal(state.turnPhase, 'awaiting_auction');
  assert.deepEqual(state.auction?.activeBidderIds, ['p2', 'p3']);
  assert.equal(state.auction?.highestBid, 60 * ECONOMY_SCALE);
  assert.equal(state.auction?.highestBidderId, null);
  assert.equal(state.auction?.currentTurnBidderId, 'p2');

  const step = AUCTION_BID_STEP;
  const base = 60 * ECONOMY_SCALE;
  // Initiator or out-of-turn bid rejected; non-+step bid rejected
  assert.equal(placeAuctionBid(state, 'p1', base + step).ok, false);
  assert.equal(placeAuctionBid(state, 'p3', base + step).ok, false);
  assert.equal(placeAuctionBid(state, 'p2', base).ok, false);
  assert.equal(placeAuctionBid(state, 'p2', base + step + 50).ok, false);

  assert.equal(placeAuctionBid(state, 'p2', base + step).ok, true);
  assert.equal(placeAuctionBid(state, 'p3', base + 2 * step).ok, true);
  assert.equal(placeAuctionBid(state, 'p2', base + 3 * step).ok, true);
  assert.equal(passAuction(state, 'p3').ok, true);

  assert.equal(state.auction, null);
  assert.equal(state.properties[3].ownerId, 'p2');
  assert.equal(state.players[1].balance, STARTING_BALANCE - (base + 3 * step));
  assert.equal(state.turnPhase, 'awaiting_end_turn');
});

test('auction ends without buyer when all non-initiator players pass without bidding (initiator never asked twice)', () => {
  const state = setupTwoPlayerGame();
  rollDice(state, 'p1', fixedRng([1, 2])); // Tile 3 ($600)
  assert.equal(startAuction(state, 'p1').ok, true);
  assert.deepEqual(state.auction?.activeBidderIds, ['p2']);
  assert.equal(state.auction?.currentTurnBidderId, 'p2');
  assert.equal(passAuction(state, 'p2').ok, true);

  assert.equal(state.auction, null);
  assert.equal(state.properties[3].ownerId, null);
  assert.equal(state.turnPhase, 'awaiting_end_turn');
});

test('mortgage and unmortgage apply 50% payout and 10% interest', () => {
  const state = setupTwoPlayerGame();
  state.properties[6].ownerId = 'p1';
  const startBal = state.players[0].balance;

  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  assert.equal(state.properties[6].mortgaged, true);
  assert.equal(state.players[0].balance, startBal + 50 * ECONOMY_SCALE);
  assert.equal(calculateRent(state, 6, 7), 0);

  assert.equal(unmortgageProperty(state, 'p1', 6).ok, true);
  assert.equal(state.properties[6].mortgaged, false);
  assert.equal(state.players[0].balance, startBal + 50 * ECONOMY_SCALE - 55 * ECONOMY_SCALE);
});

test('trading transfers cash and corporations atomically and enforces 2x value ratio', () => {
  const state = setupTwoPlayerGame();
  state.properties[1].ownerId = 'p1'; // $6 000
  state.properties[3].ownerId = 'p2'; // $6 000

  // Imbalanced trade ($6 000 + $12 000 = $18 000 vs $6 000 -> 3x ratio) rejected
  assert.equal(proposeTrade(state, 'p1', 'p2', 120 * ECONOMY_SCALE, 0, [1], [3]).ok, false);

  // Balanced trade ($6 000 + $6 000 = $12 000 vs $6 000 -> exact 2x ratio) accepted
  const propRes = proposeTrade(state, 'p1', 'p2', 60 * ECONOMY_SCALE, 0, [1], [3]);
  assert.equal(propRes.ok, true);
  const tradeId = state.trades[0].id;

  const acceptRes = respondTrade(state, 'p2', tradeId, true);
  assert.equal(acceptRes.ok, true);
  assert.equal(state.properties[1].ownerId, 'p2');
  assert.equal(state.properties[3].ownerId, 'p1');
  assert.equal(state.players[0].balance, STARTING_BALANCE - 60 * ECONOMY_SCALE);
  assert.equal(state.players[1].balance, STARTING_BALANCE + 60 * ECONOMY_SCALE);
});

test('bankruptcy triggers victory snapshot when one player remains', () => {
  const state = setupTwoPlayerGame();
  state.properties[1].ownerId = 'p2';
  const res = declareBankruptcy(state, 'p2');
  assert.equal(res.ok, true);
  assert.equal(state.status, 'finished');
  assert.equal(state.finishedSnapshot?.winnerId, 'p1');
  assert.equal(state.properties[1].ownerId, null);
});

test('private chat messages are visible only to sender and recipient', () => {
  const state = createRoom('PRIV', 'p1', 'Алиса', 'corp_world_cis');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');

  const pub = pushChatMessage(state, 'p1', 'Всем привет');
  const dm = pushChatMessage(state, 'p1', 'Давай поменяемся на Ozon', 'p2');
  assert.ok(pub);
  assert.equal(pub.recipientId, null);
  assert.ok(dm);
  assert.equal(dm.recipientId, 'p2');
  assert.equal(dm.recipientName, 'Борис');

  const p1View = getVisibleRoomStateForPlayer(state, 'p1');
  const p2View = getVisibleRoomStateForPlayer(state, 'p2');
  const p3View = getVisibleRoomStateForPlayer(state, 'p3');

  assert.equal(p1View.chat.some((m) => m.id === dm.id), true);
  assert.equal(p2View.chat.some((m) => m.id === dm.id), true);
  assert.equal(p3View.chat.some((m) => m.id === dm.id), false);
  assert.equal(p3View.chat.some((m) => m.id === pub.id), true);
});

test('Chance and Chest decks initialize shuffled without repeats and return jail-free cards on use', () => {
  const state = setupTwoPlayerGame();
  assert.equal(state.chanceDeck?.length, CHANCE_CARDS.length);
  assert.equal(state.chestDeck?.length, CHEST_CARDS.length);
  assert.equal(new Set(state.chanceDeck).size, CHANCE_CARDS.length);
  assert.equal(new Set(state.chestDeck).size, CHEST_CARDS.length);

  // Place jail-free card on top of Chance deck and land p1 on Chance (tile 7)
  const jailCard = CHANCE_CARDS.find((c) => c.type === 'jail_free');
  assert.ok(jailCard);
  state.chanceDeck = [jailCard.id, ...(state.chanceDeck ?? []).filter((id) => id !== jailCard.id)];
  state.players[0].position = 4;
  rollDice(state, 'p1', fixedRng([1, 2])); // 4 + 3 = 7 (Chance)

  assert.equal(state.players[0].jailFreeCards, 1);
  assert.deepEqual(state.players[0].jailFreeDecks, ['chance']);
  assert.equal(state.chanceDeck?.includes(jailCard.id), false);

  // Use card from jail -> returns card to bottom of Chance deck
  state.players[0].inJail = true;
  state.players[0].position = 10;
  state.turnPhase = 'awaiting_roll';
  assert.equal(useJailFreeCard(state, 'p1').ok, true);
  assert.equal(state.players[0].jailFreeCards, 0);
  assert.equal(state.chanceDeck?.includes(jailCard.id), true);
});

test('move_nearest applies 2x airline rent and 10x utility dice rent, and pay_all distributes fairly', () => {
  const state = setupTwoPlayerGame();
  // Own nearest transport from tile 7 -> tile 15 (1 transport = $25, 2x = $50)
  state.properties[15].ownerId = 'p2';
  const nearestTransport = CHANCE_CARDS.find(
    (c) => c.type === 'move_nearest' && c.nearestKind === 'transport'
  );
  assert.ok(nearestTransport);
  state.chanceDeck = [nearestTransport.id];
  state.players[0].position = 4;
  const p1Start = state.players[0].balance;
  const p2Start = state.players[1].balance;

  rollDice(state, 'p1', fixedRng([1, 2])); // sum = 3 -> tile 7 -> nearest transport 15
  assert.equal(state.players[0].position, 15);
  assert.equal(state.players[0].balance, p1Start - 50 * ECONOMY_SCALE);
  assert.equal(state.players[1].balance, p2Start + 50 * ECONOMY_SCALE);

  // Next test move_nearest utility (tile 7 -> tile 12, rolls fresh dice 4+4=8 -> $100 * 8 = $800)
  state.properties[12].ownerId = 'p2';
  const nearestUtil = CHANCE_CARDS.find(
    (c) => c.type === 'move_nearest' && c.nearestKind === 'utility'
  );
  assert.ok(nearestUtil);
  state.chanceDeck = [nearestUtil.id];
  state.players[0].position = 2;
  state.turnPhase = 'awaiting_roll';
  const p1BeforeUtil = state.players[0].balance;
  const p2BeforeUtil = state.players[1].balance;

  rollDice(state, 'p1', fixedRng([2, 3, 4, 4])); // arrival 2+3=5 -> tile 7 -> tile 12 -> fresh 4+4=8 -> 80 * 10 = $800
  assert.equal(state.players[0].position, 12);
  assert.equal(state.players[0].balance, p1BeforeUtil - 80 * ECONOMY_SCALE);
  assert.equal(state.players[1].balance, p2BeforeUtil + 80 * ECONOMY_SCALE);

  // Test pay_all card ($500 per player)
  const payAllCard = CHANCE_CARDS.find((c) => c.type === 'pay_all');
  assert.ok(payAllCard);
  state.chanceDeck = [payAllCard.id];
  state.players[0].position = 4;
  state.turnPhase = 'awaiting_roll';
  const p1BeforePay = state.players[0].balance;
  const p2BeforePay = state.players[1].balance;
  rollDice(state, 'p1', fixedRng([1, 2])); // tile 7
  assert.equal(state.players[0].balance, p1BeforePay - 50 * ECONOMY_SCALE);
  assert.equal(state.players[1].balance, p2BeforePay + 50 * ECONOMY_SCALE);
});

test('chargePlayer prevents phantom money creation and bankruptcy liquidates assets cleanly to creditor', () => {
  const state = createRoom('DEBT', 'p1', 'Алиса', 'corp_world_cis');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);

  // Give p2 monopoly on dark blue (37 & 39) with 2 houses on 39 ($60 000 rent)
  state.properties[37].ownerId = 'p2';
  state.properties[39].ownerId = 'p2';
  state.properties[37].houses = 2;
  state.properties[39].houses = 2;

  // p1 has $10 000 liquid cash + brown monopoly (1 & 3) with 1 branch on tile 1 ($2 500 liquidation) + 1 jail card
  state.players[0].balance = 100 * ECONOMY_SCALE;
  state.players[0].position = 35;
  state.players[0].jailFreeCards = 1;
  state.players[0].jailFreeDecks = ['chance'];
  state.properties[1].ownerId = 'p1';
  state.properties[3].ownerId = 'p1';
  state.properties[1].houses = 1;

  const p2Start = state.players[1].balance;
  rollDice(state, 'p1', fixedRng([1, 3])); // 35 + 4 = 39 ($60 000 rent)

  // Only liquid $10 000 paid immediately; $50 000 stays in pendingDebt
  assert.equal(state.players[0].balance, 0);
  assert.equal(state.players[1].balance, p2Start + 100 * ECONOMY_SCALE);
  assert.equal(state.pendingDebt?.debtorId, 'p1');
  assert.equal(state.pendingDebt?.creditorId, 'p2');
  assert.equal(state.pendingDebt?.amount, 500 * ECONOMY_SCALE);
  assert.equal(state.pendingDebt?.isRent, true);

  // Selling p1's branch ($2 500) pays down debt to p2 automatically
  assert.equal(sellHouse(state, 'p1', 1).ok, true);
  assert.equal(state.players[0].balance, 0);
  assert.equal(state.players[1].balance, p2Start + 125 * ECONOMY_SCALE);
  assert.equal(state.pendingDebt?.amount, 475 * ECONOMY_SCALE);

  // Rebuild branch on tile 1 manually to test bankruptcy branch liquidation (50% of $5 000 = $2 500)
  state.properties[1].houses = 1;
  assert.equal(declareBankruptcy(state, 'p1').ok, true);
  assert.equal(state.players[0].bankrupt, true);
  assert.equal(state.properties[1].ownerId, 'p2');
  assert.equal(state.properties[1].houses, 0);
  assert.equal(state.properties[3].ownerId, 'p2');
  assert.equal(state.players[1].balance, p2Start + 150 * ECONOMY_SCALE);
  assert.equal(state.players[1].jailFreeCards, 1);
  assert.equal(state.pendingDebt, null);
});

test('bank housing supply limits block building when 32 branches or 12 holdings are exhausted', () => {
  const state = setupTwoPlayerGame();
  state.players[0].balance = 10000;
  // Give p1 brown monopoly (1, 3) and fill other properties with 32 branches total
  state.properties[1].ownerId = 'p1';
  state.properties[3].ownerId = 'p1';

  const fillerTiles = [6, 8, 9, 11, 13, 14, 16, 18]; // 8 tiles × 4 branches = 32
  for (const idx of fillerTiles) {
    state.properties[idx].ownerId = 'p2';
    state.properties[idx].houses = 4;
  }

  const supply = getBankSupply(state);
  assert.equal(supply.housesLeft, 0);
  assert.equal(MAX_BANK_HOUSES - supply.housesLeft, MAX_BANK_HOUSES);
  assert.equal(supply.hotelsLeft, MAX_BANK_HOTELS);

  const info = getTileActionInfo(state, 'p1', 1);
  assert.equal(info.canBuild, false);
  assert.match(info.buildReason ?? '', /32/);
  assert.equal(buildHouse(state, 'p1', 1).ok, false);
});

test('sector-wide branch lock prevents trading sibling tiles and blocks duplicate pending trades', () => {
  const state = setupTwoPlayerGame();
  state.properties[1].ownerId = 'p1';
  state.properties[3].ownerId = 'p1';
  state.properties[6].ownerId = 'p2';

  assert.equal(buildHouse(state, 'p1', 1).ok, true);
  // Tile 3 has 0 branches itself, but sibling tile 1 has 1 branch -> untradable
  assert.equal(isTileTradable(state, 'p1', 3), false);
  const blockedTrade = proposeTrade(state, 'p1', 'p2', 0, 0, [3], [6]);
  assert.equal(blockedTrade.ok, false);

  // Sell branch -> now tradable, and duplicate pending trade between same pair is blocked
  assert.equal(sellHouse(state, 'p1', 1).ok, true);
  assert.equal(isTileTradable(state, 'p1', 3), true);
  assert.equal(proposeTrade(state, 'p1', 'p2', 0, 0, [3], [6]).ok, true);
  const dupTrade = proposeTrade(state, 'p1', 'p2', 50, 0, [1], [6]);
  assert.equal(dupTrade.ok, false);
});

test('bot resolves uneven-branch debt without deadlock and unmortgages assets when holding surplus cash', () => {
  const state = createRoom('BOT1', 'p1', 'Алиса', 'corp_world_cis');
  addBotToRoom(state, 'p1');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);
  const bot = state.players[1];
  state.currentTurnIndex = 1;
  state.turnPhase = 'awaiting_end_turn';

  // Bot owns brown monopoly with uneven branches: tile 1 has 1 branch, tile 3 has 2 branches
  // Even-selling rule ONLY allows selling tile 3 first!
  state.properties[1].ownerId = bot.id;
  state.properties[3].ownerId = bot.id;
  state.properties[1].houses = 1;
  state.properties[3].houses = 2;
  bot.balance = 0;
  state.pendingDebt = { debtorId: bot.id, creditorId: 'p1', amount: 25 };

  const acted = runBotStep(state);
  assert.equal(acted, true);
  assert.equal(state.properties[3].houses, 1);
  assert.equal(state.pendingDebt, null);

  // Surplus cash unmortgaging
  state.properties[6].ownerId = bot.id;
  state.properties[6].mortgaged = true;
  bot.balance = 500 * ECONOMY_SCALE;
  const unmortgaged = runBotStep(state);
  assert.equal(unmortgaged, true);
  assert.equal(state.properties[6].mortgaged, false);
});

test('landing directly on Start awards GO_SALARY + GO_EXACT_BONUS ($300) and increments lapsPassed', () => {
  const state = setupTwoPlayerGame();
  assert.equal(state.players[0].stats.lapsPassed, 0);
  state.players[0].position = 34;
  const startBal = state.players[0].balance;

  const res = rollDice(state, 'p1', fixedRng([2, 4])); // 34 + 6 = 40 -> 0 (exact Start)
  assert.equal(res.ok, true);
  assert.equal(state.players[0].position, 0);
  assert.equal(state.players[0].balance, startBal + GO_SALARY + GO_EXACT_BONUS);
  assert.equal(state.players[0].stats.lapsPassed, 1);
});

test('branch building enforces own turn, not in jail, no auction/debt, and 1 branch per sector per turn', () => {
  const state = setupTwoPlayerGame();
  // Give p1 brown monopoly (1, 3) and dark blue monopoly (37, 39)
  state.properties[1].ownerId = 'p1';
  state.properties[3].ownerId = 'p1';
  state.properties[37].ownerId = 'p1';
  state.properties[39].ownerId = 'p1';
  state.players[0].balance = 2000 * ECONOMY_SCALE;

  // 1. Blocked on opponent's turn
  state.currentTurnIndex = 1;
  assert.equal(buildHouse(state, 'p1', 1).ok, false);
  assert.match(getTileActionInfo(state, 'p1', 1).buildReason ?? '', /свой ход/i);
  state.currentTurnIndex = 0;

  // 2. Blocked while in jail
  state.players[0].inJail = true;
  assert.equal(buildHouse(state, 'p1', 1).ok, false);
  assert.match(getTileActionInfo(state, 'p1', 1).buildReason ?? '', /тюрьм/i);
  state.players[0].inJail = false;

  // 3. Blocked during auction
  state.turnPhase = 'awaiting_auction';
  assert.equal(buildHouse(state, 'p1', 1).ok, false);
  assert.match(getTileActionInfo(state, 'p1', 1).buildReason ?? '', /аукцион/i);
  state.turnPhase = 'awaiting_roll';

  // 4. Blocked while owing debt
  state.pendingDebt = { debtorId: 'p1', creditorId: null, amount: 100 };
  assert.equal(buildHouse(state, 'p1', 1).ok, false);
  assert.match(getTileActionInfo(state, 'p1', 1).buildReason ?? '', /задолженн/i);
  state.pendingDebt = null;

  // 5. Can build 1 in brown AND 1 in indigo in the same turn, but not a 2nd in brown until next turn
  assert.equal(buildHouse(state, 'p1', 1).ok, true);
  assert.equal(buildHouse(state, 'p1', 3).ok, false);
  assert.equal(buildHouse(state, 'p1', 37).ok, true);

  // End turn for p1 -> p2 rolls & ends turn -> p1 can build in brown again
  state.turnPhase = 'awaiting_end_turn';
  assert.equal(endTurn(state, 'p1').ok, true);
  assert.equal(rollDice(state, 'p2', fixedRng([1, 3])).ok, true); // tile 4 (tax) -> awaiting_end_turn
  assert.equal(endTurn(state, 'p2').ok, true);
  assert.equal(buildHouse(state, 'p1', 3).ok, true);
});

test('getTileTokenPositionPercent centers solo tokens inside tiles and keeps 2..6 tokens non-overlapping', () => {
  const sampleTiles = [0, 3, 10, 14, 20, 24, 30, 35]; // all 4 corners + all 4 sides
  for (const tileIdx of sampleTiles) {
    const center = getTileCenterPercent(tileIdx);

    // Solo player sits cleanly at tile center
    const soloPos = getTileTokenPositionPercent(tileIdx, 0, 1);
    assert.ok(
      Math.hypot(soloPos.x - center.x, soloPos.y - center.y) < 0.01,
      `solo token should be centered on tile ${tileIdx}`
    );

    // 2..6 players stay in bounds and never overlap each other
    for (let count = 2; count <= 6; count += 1) {
      const positions: { x: number; y: number }[] = [];
      for (let slot = 0; slot < count; slot += 1) {
        const pos = getTileTokenPositionPercent(tileIdx, slot, count);
        assert.ok(pos.x > 0 && pos.x < 100, `x out of bounds for tile ${tileIdx} slot ${slot}`);
        assert.ok(pos.y > 0 && pos.y < 100, `y out of bounds for tile ${tileIdx} slot ${slot}`);
        positions.push(pos);
      }
      for (let i = 0; i < positions.length; i += 1) {
        for (let j = i + 1; j < positions.length; j += 1) {
          const dist = Math.hypot(
            positions[i].x - positions[j].x,
            positions[i].y - positions[j].y
          );
          assert.ok(
            dist >= 1.5,
            `tokens ${i} and ${j} overlap on tile ${tileIdx} (count=${count}): dist=${dist}`
          );
        }
      }
    }
  }
});

test('chat event logs include concrete amounts, targets, and actors for Chance cards, trades, auctions, and builds', () => {
  const state = setupTwoPlayerGame();

  // 1. Chance card: Штраф регулятора (-$500)
  state.chanceDeck = ['ch_fine', 'ch_dividend', 'ch_jail_free'];
  state.players[0].position = 4; // +3 -> tile 7 (Chance)
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, true);
  const fineMsg = state.chat[state.chat.length - 1]?.text ?? '';
  assert.match(fineMsg, /Штраф регулятора/);
  assert.ok(
    fineMsg.includes(`оплатил ${formatMoney(50 * ECONOMY_SCALE)}`),
    `Unexpected fine message: ${fineMsg}`
  );

  // 2. Chance card: Квартальные дивиденды (+$1 000)
  state.players[0].position = 4;
  state.turnPhase = 'awaiting_roll';
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, true);
  const divMsg = state.chat[state.chat.length - 1]?.text ?? '';
  assert.match(divMsg, /Квартальные дивиденды/);
  assert.ok(
    divMsg.includes(`получил ${formatMoney(100 * ECONOMY_SCALE)}`),
    `Unexpected dividend message: ${divMsg}`
  );

  // 3. Chance card: Корпоративные юристы (jail_free)
  state.players[0].position = 4;
  state.turnPhase = 'awaiting_roll';
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, true);
  const jfMsg = state.chat[state.chat.length - 1]?.text ?? '';
  assert.match(jfMsg, /Корпоративные юристы/);
  assert.match(jfMsg, /карту освобождения/);

  // 4. Trade propose + accept + monopoly completion sector name
  state.properties[1].ownerId = 'p1';
  state.properties[3].ownerId = 'p2';
  assert.equal(proposeTrade(state, 'p1', 'p2', 80 * ECONOMY_SCALE, 0, [], [3]).ok, true);
  const propMsg = state.chat[state.chat.length - 1]?.text ?? '';
  assert.ok(propMsg.includes(formatMoney(80 * ECONOMY_SCALE)), `Unexpected trade message: ${propMsg}`);
  assert.match(propMsg, /Шоколадница/);

  const tradeId = state.trades[state.trades.length - 1].id;
  assert.equal(respondTrade(state, 'p2', tradeId, true).ok, true);
  const recentTexts = state.chat.slice(-2).map((m) => m.text).join(' | ');
  assert.match(recentTexts, /принял обмен/);
  assert.match(recentTexts, /Шоколадница/);
  assert.match(recentTexts, /Кафе и напитки/);

  // 5. Build branch logs cost
  assert.equal(buildHouse(state, 'p1', 1).ok, true);
  const buildMsg = state.chat[state.chat.length - 1]?.text ?? '';
  assert.match(buildMsg, /филиал #1/);
  assert.ok(
    buildMsg.includes(`за ${formatMoney(50 * ECONOMY_SCALE)}`),
    `Unexpected build message: ${buildMsg}`
  );

  // 6. Auction pass logs player name
  state.players[0].position = 6;
  state.turnPhase = 'awaiting_decision';
  assert.equal(startAuction(state, 'p1').ok, true);
  assert.equal(passAuction(state, 'p2').ok, true);
  assert.ok(
    state.chat.some((m) => /Аукцион: Борис спасовал/.test(m.text)),
    'Expected passAuction to log bidder name'
  );
});

test('auction disables auto-pass and auto-decline so all other active players stay in auction until they manually pass (initiator excluded)', () => {
  const state = createRoom('AUC1', 'p1', 'Алиса', 'corp_world_cis');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');
  addPlayerToRoom(state, 'p4', 'Галина');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);

  // Tile 3 costs $600 -> opening bid $700.
  // p1 initiates auction and is excluded; p3 has $500 (< $700) yet stays in activeBidderIds until passing manually.
  state.players[0].balance = 500 * ECONOMY_SCALE;
  state.players[1].balance = 75 * ECONOMY_SCALE;
  state.players[2].balance = 50 * ECONOMY_SCALE;
  state.players[3].balance = 120 * ECONOMY_SCALE;

  rollDice(state, 'p1', fixedRng([1, 2])); // tile 3
  assert.equal(state.turnPhase, 'awaiting_decision');
  assert.equal(startAuction(state, 'p1').ok, true);
  assert.equal(state.turnPhase, 'awaiting_auction');
  assert.deepEqual(state.auction?.activeBidderIds, ['p2', 'p3', 'p4']);
  assert.equal(state.auction?.currentTurnBidderId, 'p2');

  // p2 bids +1 -> p3 passes manually -> p4 raises +2 -> p2 passes manually -> p4 wins (p1 never prompted!)
  assert.equal(placeAuctionBid(state, 'p2', 70 * ECONOMY_SCALE).ok, true);
  assert.equal(state.auction?.currentTurnBidderId, 'p3');
  assert.equal(passAuction(state, 'p3').ok, true);
  assert.equal(state.auction?.currentTurnBidderId, 'p4');
  assert.equal(placeAuctionBid(state, 'p4', 80 * ECONOMY_SCALE).ok, true);
  assert.equal(state.auction?.currentTurnBidderId, 'p2');
  assert.equal(passAuction(state, 'p2').ok, true);

  assert.equal(state.auction, null);
  assert.equal(state.properties[3].ownerId, 'p4');
  assert.equal(state.players[3].balance, 120 * ECONOMY_SCALE - 80 * ECONOMY_SCALE);
  assert.equal(state.turnPhase, 'awaiting_end_turn');
});

test('broke player landing on unowned property stays in awaiting_decision and sends to other players in 1v1 without self-bidding', () => {
  const s1 = setupTwoPlayerGame();
  s1.players[0].balance = 30 * ECONOMY_SCALE;
  s1.players[1].balance = 200 * ECONOMY_SCALE;
  rollDice(s1, 'p1', fixedRng([1, 2])); // tile 3 ($600)
  assert.equal(s1.turnPhase, 'awaiting_decision');

  assert.equal(startAuction(s1, 'p1').ok, true);
  assert.equal(s1.turnPhase, 'awaiting_auction');
  assert.deepEqual(s1.auction?.activeBidderIds, ['p2']);
  assert.equal(s1.auction?.currentTurnBidderId, 'p2');
  assert.equal(placeAuctionBid(s1, 'p2', 70 * ECONOMY_SCALE).ok, true);
  assert.equal(s1.auction, null);
  assert.equal(s1.properties[3].ownerId, 'p2');
  assert.equal(s1.turnPhase, 'awaiting_end_turn');
});

test('Chance movement cards preserve original roll start and populate viaTileIndex + cardPauseMs for readable two-leg transitions', () => {
  const state = setupTwoPlayerGame();
  const moveBackCard = CHANCE_CARDS.find((c) => c.type === 'move_relative');
  assert.ok(moveBackCard);
  state.chanceDeck = [moveBackCard.id];
  state.players[0].position = 4; // +3 -> tile 7 (Chance) -> -3 -> tile 4 (Tax)

  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, true);
  assert.equal(state.players[0].position, 4);
  assert.equal(state.lastMove?.from, 4);
  assert.equal(state.lastMove?.viaTileIndex, 7);
  assert.equal(state.lastMove?.to, 4);
  assert.equal(state.lastMove?.cardPauseMs, 1400);
  assert.equal(state.lastMove?.leg2Backward, true);
  assert.equal(state.lastMove?.isTeleport, false);
});

test('Dice Bet corner tile 20 awards +$600/+$350/+$200 on hit, -$100 on miss, supports skip and auto-skips when broke', () => {
  const tiles = getBoardTiles('corp_world_cis');
  assert.equal(tiles[20].kind, 'dice_bet');

  // 1. Land on tile 20 and win with 3 picks (+$200)
  const s1 = setupTwoPlayerGame();
  s1.players[0].position = 17;
  assert.equal(rollDice(s1, 'p1', fixedRng([1, 2])).ok, true); // 17 + 3 = 20
  assert.equal(s1.turnPhase, 'awaiting_dice_bet');
  assert.equal(playDiceBet(s1, 'p1', []).ok, false);
  assert.equal(playDiceBet(s1, 'p1', [1, 2, 3, 4]).ok, false);
  assert.equal(playDiceBet(s1, 'p1', [2, 2]).ok, false);
  assert.equal(playDiceBet(s1, 'p1', [0, 7]).ok, false);

  const bal1 = s1.players[0].balance;
  assert.equal(playDiceBet(s1, 'p1', [2, 4, 6], fixedRng([4])).ok, true);
  assert.equal(s1.players[0].balance, bal1 + DICE_BET_REWARDS[3]);
  assert.equal(s1.lastDiceBetResult?.won, true);
  assert.equal(s1.lastDiceBetResult?.rolled, 4);
  assert.equal(s1.lastDiceBetResult?.delta, DICE_BET_REWARDS[3]);
  assert.equal(s1.turnPhase, 'awaiting_end_turn');

  // 2. Win with 2 picks and 1 pick while preserving double-roll extra turn
  const s2 = setupTwoPlayerGame();
  s2.players[0].position = 16;
  assert.equal(rollDice(s2, 'p1', fixedRng([2, 2])).ok, true); // double -> 20
  assert.equal(s2.turnPhase, 'awaiting_dice_bet');
  const bal2 = s2.players[0].balance;
  assert.equal(playDiceBet(s2, 'p1', [1, 5], fixedRng([5])).ok, true);
  assert.equal(s2.players[0].balance, bal2 + DICE_BET_REWARDS[2]);
  assert.equal(s2.turnPhase, 'awaiting_roll'); // double preserved!

  s2.players[0].position = 17;
  assert.equal(rollDice(s2, 'p1', fixedRng([1, 2])).ok, true);
  const bal3 = s2.players[0].balance;
  assert.equal(playDiceBet(s2, 'p1', [6], fixedRng([6])).ok, true);
  assert.equal(s2.players[0].balance, bal3 + DICE_BET_REWARDS[1]);

  // 3. Miss always loses DICE_BET_STAKE regardless of pick count
  const s3 = setupTwoPlayerGame();
  s3.players[0].position = 17;
  assert.equal(rollDice(s3, 'p1', fixedRng([1, 2])).ok, true);
  const balMiss = s3.players[0].balance;
  assert.equal(playDiceBet(s3, 'p1', [1, 2, 3], fixedRng([6])).ok, true);
  assert.equal(s3.players[0].balance, balMiss - DICE_BET_STAKE);
  assert.equal(s3.lastDiceBetResult?.won, false);
  assert.equal(s3.lastDiceBetResult?.delta, -DICE_BET_STAKE);

  // 4. Voluntary skip + auto-skip when balance < DICE_BET_STAKE
  const s4 = setupTwoPlayerGame();
  s4.players[0].position = 17;
  assert.equal(rollDice(s4, 'p1', fixedRng([1, 2])).ok, true);
  assert.equal(skipDiceBet(s4, 'p1').ok, true);
  assert.equal(s4.turnPhase, 'awaiting_end_turn');

  const s5 = setupTwoPlayerGame();
  s5.players[0].position = 17;
  s5.players[0].balance = DICE_BET_STAKE - 20 * ECONOMY_SCALE;
  assert.equal(rollDice(s5, 'p1', fixedRng([1, 2])).ok, true);
  assert.equal(s5.turnPhase, 'awaiting_end_turn');
});

test('advanceTurn increments round only once per wrap even when early-index players are bankrupt', () => {
  const state = createRoom('RND1', 'p1', 'Алиса', 'corp_world_cis');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');
  addPlayerToRoom(state, 'p4', 'Галина');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);

  // Make players 0 and 1 bankrupt; active turn is player 3 (index 3)
  state.players[0].bankrupt = true;
  state.players[1].bankrupt = true;
  state.currentTurnIndex = 3;
  state.turnPhase = 'awaiting_end_turn';
  state.round = 1;

  assert.equal(endTurn(state, 'p4').ok, true);
  assert.equal(state.currentTurnIndex, 2);
  // Should increment by exactly 1 (round 2), not 3!
  assert.equal(state.round, 2);
});

test('mortgageProperty logs mortgage before debt clearance and active auction blocks cash-draining unmortgage/trade', () => {
  const state = setupTwoPlayerGame();
  state.properties[6].ownerId = 'p1'; // $100 -> mortgage $50
  state.players[0].balance = 0;
  state.pendingDebt = { debtorId: 'p1', creditorId: null, amount: 40 };

  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  const lastTwo = state.chat.slice(-2).map((m) => m.text);
  assert.match(lastTwo[0], /заложил/);
  assert.match(lastTwo[1], /погасил долг/);

  // Enter auction -> unmortgage & trade are blocked so bidder cannot drain committed cash
  state.players[0].balance = 200;
  state.players[1].balance = 200;
  state.players[0].position = 3;
  state.turnPhase = 'awaiting_decision';
  assert.equal(startAuction(state, 'p1').ok, true);
  assert.equal(unmortgageProperty(state, 'p1', 6).ok, false);
  assert.equal(proposeTrade(state, 'p1', 'p2', 50, 0, [], []).ok, false);
});

test('getTileDisplayAmount shows purchase price before purchase and live rent after purchase (monopoly, branches, airlines, utilities, mortgage)', () => {
  const state = setupTwoPlayerGame();

  // Unowned property tile 1 (price $6 000, base rent $200)
  assert.equal(getTileDisplayAmount(state, 1)?.text, formatMoney(60 * ECONOMY_SCALE));
  assert.equal(getTileDisplayAmount(state, 1)?.kind, 'price');

  // Owned single property -> base rent $200
  state.properties[1].ownerId = 'p1';
  assert.equal(getTileDisplayAmount(state, 1)?.text, formatMoney(2 * ECONOMY_SCALE));
  assert.equal(getTileDisplayAmount(state, 1)?.kind, 'rent');

  // Complete brown monopoly (1 & 3) -> base rent ($20) without ×2 bonus until branches are built
  state.properties[3].ownerId = 'p1';
  assert.equal(getTileDisplayAmount(state, 1)?.text, formatMoney(2 * ECONOMY_SCALE));

  // Build 1 branch -> $100 rent
  assert.equal(buildHouse(state, 'p1', 1).ok, true);
  assert.equal(getTileDisplayAmount(state, 1)?.text, formatMoney(10 * ECONOMY_SCALE));

  // Owned transport (airlines: 1 -> $250, 2 -> $500)
  state.properties[5].ownerId = 'p1';
  assert.equal(getTileDisplayAmount(state, 5)?.text, formatMoney(25 * ECONOMY_SCALE));
  state.properties[15].ownerId = 'p1';
  assert.equal(getTileDisplayAmount(state, 5)?.text, formatMoney(50 * ECONOMY_SCALE));

  // Owned utility (infrastructure: 1 -> $40×, 2 -> $100×)
  state.properties[12].ownerId = 'p1';
  assert.equal(getTileDisplayAmount(state, 12)?.text, `${formatMoney(UTILITY_SINGLE_MULTIPLIER)}×`);
  state.properties[28].ownerId = 'p1';
  assert.equal(getTileDisplayAmount(state, 12)?.text, `${formatMoney(UTILITY_BOTH_MULTIPLIER)}×`);

  // Mortgaged owned tile -> empty price bar text (lock badge displays countdown on tile)
  state.properties[5].mortgaged = true;
  assert.equal(getTileDisplayAmount(state, 5)?.text, '');
  assert.equal(getTileDisplayAmount(state, 5)?.kind, 'mortgaged');
  // Remaining unmortgaged transport drops back to $250
  assert.equal(getTileDisplayAmount(state, 15)?.text, formatMoney(25 * ECONOMY_SCALE));

  // Corner tile 20 is named «Джекпот»
  const boardTiles = getBoardTiles('corp_world_cis');
  assert.equal(boardTiles[20].name, 'Джекпот');

  // Economy calibration: $15 000 start, $600 cheapest, $4 000 most expensive
  assert.equal(STARTING_BALANCE, 15_000);
  const prices = boardTiles
    .map((t) => t.price)
    .filter((p): p is number => typeof p === 'number');
  assert.equal(Math.min(...prices), 600);
  assert.equal(Math.max(...prices), 4_000);
});

test('mortgage expiry ticks down per owner turn, keeps price bar empty with ariaLabel, clears on unmortgage, and returns expired asset to Bank', () => {
  const state = setupTwoPlayerGame();
  state.properties[6].ownerId = 'p1';
  state.properties[8].ownerId = 'p1';

  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  assert.equal(mortgageProperty(state, 'p1', 8).ok, true);
  assert.equal(state.properties[6].mortgageTurnsLeft, MORTGAGE_EXPIRY_TURNS);
  assert.equal(getTileDisplayAmount(state, 6)?.text, '');
  assert.equal(getTileDisplayAmount(state, 6)?.kind, 'mortgaged');
  assert.ok(getTileDisplayAmount(state, 6)?.ariaLabel.includes(String(MORTGAGE_EXPIRY_TURNS)));

  // Unmortgaging clears timer
  assert.equal(unmortgageProperty(state, 'p1', 8).ok, true);
  assert.equal(state.properties[8].mortgaged, false);
  assert.equal(state.properties[8].mortgageTurnsLeft, undefined);

  // Create balanced pending trade involving mortgaged tile 6 (value $5 000 vs cash $5 000) to verify auto-cancellation on expiry
  assert.equal(proposeTrade(state, 'p1', 'p2', 0, 50 * ECONOMY_SCALE, [6], []).ok, true);
  assert.equal(state.trades.length, 1);

  // Complete 1 owner turn -> 14 left; opponent turn does NOT tick p1's mortgage
  state.currentTurnIndex = 0;
  state.turnPhase = 'awaiting_end_turn';
  assert.equal(endTurn(state, 'p1').ok, true);
  assert.equal(state.properties[6].mortgageTurnsLeft, MORTGAGE_EXPIRY_TURNS - 1);

  state.turnPhase = 'awaiting_end_turn';
  assert.equal(endTurn(state, 'p2').ok, true);
  assert.equal(state.properties[6].mortgageTurnsLeft, MORTGAGE_EXPIRY_TURNS - 1);

  // Fast-forward to last turn before expiry
  state.properties[6].mortgageTurnsLeft = 1;
  state.currentTurnIndex = 0;
  state.turnPhase = 'awaiting_end_turn';
  assert.equal(endTurn(state, 'p1').ok, true);

  // Asset returned to Bank cleanly and pending trade cancelled
  assert.equal(state.properties[6].ownerId, null);
  assert.equal(state.properties[6].mortgaged, false);
  assert.equal(state.properties[6].mortgageTurnsLeft, undefined);
  assert.equal(state.trades[0].status, 'cancelled');
  assert.equal(
    state.chat.some((m) => m.text.includes('истёк — корпорация вернулась в банк')),
    true
  );
});

test('voluntary trade preserves mortgageTurnsLeft while bankruptcy to creditor resets grace window', () => {
  const state = setupTwoPlayerGame();
  state.properties[6].ownerId = 'p1';
  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  state.properties[6].mortgageTurnsLeft = 3;

  // Mortgaged tile 6 value is $5 000 -> requesting $3 000 is within 2x ratio
  assert.equal(proposeTrade(state, 'p1', 'p2', 0, 30 * ECONOMY_SCALE, [6], []).ok, true);
  assert.equal(respondTrade(state, 'p2', state.trades[0].id, true).ok, true);
  assert.equal(state.properties[6].ownerId, 'p2');
  assert.equal(state.properties[6].mortgageTurnsLeft, 3);

  // Creditor bankruptcy transfer resets mortgage timer to full MORTGAGE_EXPIRY_TURNS
  state.pendingDebt = { debtorId: 'p2', creditorId: 'p1', amount: 500 * ECONOMY_SCALE };
  assert.equal(declareBankruptcy(state, 'p2').ok, true);
  assert.equal(state.properties[6].ownerId, 'p1');
  assert.equal(state.properties[6].mortgageTurnsLeft, MORTGAGE_EXPIRY_TURNS);
});

test('kick nomination and voting in 3-player game frees all target properties, advances turn, and transfers host', () => {
  const state = createRoom('KCK1', 'p3', 'Виктор', 'corp_world_cis');
  addPlayerToRoom(state, 'p1', 'Алиса');
  addPlayerToRoom(state, 'p2', 'Борис');
  startGame(state, 'p3', IDENTITY_SHUFFLE_RNG);

  // Give p3 (host, current turn index 0) a developed monopoly + mortgaged asset
  state.properties[1].ownerId = 'p3';
  state.properties[3].ownerId = 'p3';
  state.properties[1].houses = 2;
  state.properties[5].ownerId = 'p3';
  state.properties[5].mortgaged = true;
  state.properties[5].mortgageTurnsLeft = 9;

  const t0 = 1_000_000;
  assert.equal(startKickVote(state, 'p1', 'p3', t0).ok, true);
  assert.ok(state.kickVote);
  assert.equal(state.kickVote?.targetPlayerId, 'p3');
  assert.equal(state.kickVote?.requiredYes, 2);
  assert.equal(state.kickVote?.votes['p1'], 'yes');

  // Target cannot vote; duplicate nomination blocked
  assert.equal(castKickVote(state, 'p3', 'no', t0 + 1000).ok, false);
  assert.equal(startKickVote(state, 'p2', 'p1', t0 + 1000).ok, false);

  // Second eligible voter votes yes -> p3 kicked and ALL properties released to Bank
  assert.equal(castKickVote(state, 'p2', 'yes', t0 + 2000).ok, true);
  assert.equal(state.kickVote, null);
  assert.equal(state.players[0].bankrupt, true);
  assert.equal(state.players[0].balance, 0);
  for (const idx of [1, 3, 5]) {
    assert.equal(state.properties[idx].ownerId, null);
    assert.equal(state.properties[idx].houses, 0);
    assert.equal(state.properties[idx].mortgaged, false);
    assert.equal(state.properties[idx].mortgageTurnsLeft, undefined);
  }
  // Host transferred & turn advanced off kicked player
  assert.notEqual(state.hostId, 'p3');
  assert.equal(state.currentTurnIndex, 1);
  assert.equal(
    state.chat.some((m) => m.text.includes('исключён голосованием — освобождено 3 актива')),
    true
  );
});

test('kick vote has no timer, supports initiator cancel, rejection cooldown, and 1v1 online protection', () => {
  const state = createRoom('KCK2', 'p1', 'Алиса', 'default');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);

  const t0 = 2_000_000;
  assert.equal(startKickVote(state, 'p1', 'p3', t0).ok, true);
  // Voting 'no' makes 2/2 impossible -> immediate rejection + cooldown
  assert.equal(castKickVote(state, 'p2', 'no', t0 + 500).ok, true);
  assert.equal(state.kickVote, null);
  assert.equal(state.players[2].bankrupt, false);
  assert.equal(startKickVote(state, 'p1', 'p3', t0 + 10_000).ok, false);

  // After cooldown passes, start new vote — remains open indefinitely with no timer
  const t1 = t0 + 500 + KICK_VOTE_COOLDOWN_MS + 100;
  assert.equal(startKickVote(state, 'p1', 'p3', t1).ok, true);
  assert.ok(state.kickVote);
  assert.equal('expiresAt' in state.kickVote, false);

  // Non-initiator cannot cancel; initiator can cancel cleanly
  assert.equal(cancelKickVote(state, 'p2').ok, false);
  assert.equal(cancelKickVote(state, 'p3').ok, false);
  assert.equal(cancelKickVote(state, 'p1').ok, true);
  assert.equal(state.kickVote, null);

  // Even hours later, a timerless vote still accepts votes until resolved
  assert.equal(startKickVote(state, 'p1', 'p3', t1 + 1000).ok, true);
  assert.equal(castKickVote(state, 'p2', 'yes', t1 + 10_000_000).ok, true);
  assert.equal(state.players[2].bankrupt, true);

  // 1v1 protection: blocks kicking online human, allows kicking offline human or bot
  const duel = setupTwoPlayerGame();
  assert.equal(canNominateKick(duel, 'p1', 'p2', t0).ok, false);
  duel.players[1].connected = false;
  assert.equal(canNominateKick(duel, 'p1', 'p2', t0).ok, true);
  assert.equal(startKickVote(duel, 'p1', 'p2', t0).ok, true);
  assert.equal(duel.players[1].bankrupt, true);
  assert.equal(duel.status, 'finished');

  // Solo vs bot: human can kick bot cleanly
  const solo = createRoom('BOTK', 'p1', 'Алиса', 'default');
  addBotToRoom(solo, 'p1');
  startGame(solo, 'p1', IDENTITY_SHUFFLE_RNG);
  const botId = solo.players[1].id;
  assert.equal(startKickVote(solo, 'p1', botId, t0).ok, true);
  assert.equal(solo.players[1].bankrupt, true);
});

test('active board is 100% D-tier by default, preserves full 296-card global pyramid, and has zero Uzbek/Kazakh/Turkish cards anywhere', () => {
  const tiles = getBoardTiles('default');
  const buyables = tiles.filter(
    (t) => t.kind === 'property' || t.kind === 'transport' || t.kind === 'utility'
  );
  assert.equal(buyables.length, 28);
  assert.ok(
    buyables.every((t) => t.tier === 'D'),
    `Expected all 28 default board tiles to be Tier D, got: ${buyables
      .filter((t) => t.tier !== 'D')
      .map((t) => `${t.brandId}:${t.tier}`)
      .join(', ')}`
  );

  const forbiddenBrandIds = new Set([
    'kaspi',
    'uzum',
    'kmg',
    'airastana',
    'uzair',
    'turkishair',
  ]);
  const forbiddenNames = /kaspi|uzum|казмунайгаз|air astana|uzbekistan|turkish/i;

  const catalog = getCardCatalog();
  assert.equal(catalog.length, 296);
  assert.deepEqual(CARD_TIER_ORDER, ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D']);

  const seenIds = new Set<string>();
  const totalCountByTier: Record<string, number> = {};
  const tierByBrand = new Map<string, string>();
  let lastTierIdx = 0;
  for (const card of catalog) {
    assert.equal(seenIds.has(card.brandId), false, `Duplicate brandId: ${card.brandId}`);
    seenIds.add(card.brandId);
    tierByBrand.set(card.brandId, card.tier);

    assert.equal(forbiddenBrandIds.has(card.brandId), false, `Forbidden brandId: ${card.brandId}`);
    assert.equal(forbiddenNames.test(card.name), false, `Forbidden name: ${card.name}`);

    const tierIdx = CARD_TIER_ORDER.indexOf(card.tier);
    assert.ok(tierIdx >= 0);
    assert.ok(tierIdx >= lastTierIdx, `Catalog not sorted by tier at ${card.brandId}`);
    lastTierIdx = tierIdx;

    totalCountByTier[card.tier] = (totalCountByTier[card.tier] ?? 0) + 1;
  }

  // Exact unified global pyramid: D (66) > C (58) > B (48) > A (39) > S (36) > SS (28) > SSS (21)
  assert.deepEqual(totalCountByTier, {
    SSS: 21,
    SS: 28,
    S: 36,
    A: 39,
    B: 48,
    C: 58,
    D: 66,
  });
  assert.ok(totalCountByTier.D > totalCountByTier.C);
  assert.ok(totalCountByTier.C > totalCountByTier.B);
  assert.ok(totalCountByTier.B > totalCountByTier.A);
  assert.ok(totalCountByTier.A > totalCountByTier.S);
  assert.ok(totalCountByTier.S > totalCountByTier.SS);
  assert.ok(totalCountByTier.SS > totalCountByTier.SSS);

  // Unified global scale: every brand judged on one worldwide scale without regional tier boosts
  assert.equal(catalog.filter((c) => c.tier === 'SSS' && c.origin !== 'Глобал').length, 0);
  assert.equal(catalog.filter((c) => c.tier === 'SS' && c.origin !== 'Глобал').length, 0);
  const allTajik = catalog.filter((c) => c.origin === 'Таджикистан');
  assert.equal(allTajik.length, 17);
  assert.ok(
    allTajik.every((c) => c.tier === 'D'),
    `Expected all 17 Tajik cards in D on global scale, got: ${allTajik
      .filter((c) => c.tier !== 'D')
      .map((c) => `${c.brandId}:${c.tier}`)
      .join(', ')}`
  );

  // Final unified global ranking spot-checks across all 7 tiers
  assert.equal(tierByBrand.get('apple'), 'SSS');
  assert.equal(tierByBrand.get('nvidia'), 'SSS');
  assert.equal(tierByBrand.get('toyota'), 'SSS');
  assert.equal(tierByBrand.get('aramco'), 'SSS');
  assert.equal(tierByBrand.get('youtube'), 'SSS');
  assert.equal(tierByBrand.get('aws'), 'SS');
  assert.equal(tierByBrand.get('ikea'), 'SS');
  assert.equal(tierByBrand.get('netflix'), 'SS');
  assert.equal(tierByBrand.get('airbus'), 'SS');
  assert.equal(tierByBrand.get('nike'), 'SS');
  assert.equal(tierByBrand.get('mercedes'), 'S');
  assert.equal(tierByBrand.get('nintendo'), 'S');
  assert.equal(tierByBrand.get('lenovo'), 'S');
  assert.equal(tierByBrand.get('hp'), 'S');
  assert.equal(tierByBrand.get('gazprom'), 'S');
  assert.equal(tierByBrand.get('rosatom'), 'S');
  assert.equal(tierByBrand.get('lukoil'), 'A');
  assert.equal(tierByBrand.get('sber'), 'A');
  assert.equal(tierByBrand.get('nornickel'), 'A');
  assert.equal(tierByBrand.get('kaspersky'), 'A');
  assert.equal(tierByBrand.get('pizzahut'), 'A');
  assert.equal(tierByBrand.get('notion'), 'A');
  assert.equal(tierByBrand.get('rzd'), 'A');
  assert.equal(tierByBrand.get('yandex'), 'A');
  assert.equal(tierByBrand.get('magnit'), 'B');
  assert.equal(tierByBrand.get('wildberries'), 'B');
  assert.equal(tierByBrand.get('ozon'), 'B');
  assert.equal(tierByBrand.get('dacia'), 'B');
  assert.equal(tierByBrand.get('costacoffee'), 'B');
  assert.equal(tierByBrand.get('primark'), 'B');
  assert.equal(tierByBrand.get('skechers'), 'B');
  assert.equal(tierByBrand.get('soundcloud'), 'B');
  assert.equal(tierByBrand.get('aeroflot'), 'B');
  assert.equal(tierByBrand.get('vk'), 'B');
  assert.equal(tierByBrand.get('lada'), 'C');
  assert.equal(tierByBrand.get('bershka'), 'C');
  assert.equal(tierByBrand.get('belaz'), 'C');
  assert.equal(tierByBrand.get('mtz'), 'C');
  assert.equal(tierByBrand.get('dodo'), 'C');
  assert.equal(tierByBrand.get('kinopoisk'), 'C');
  assert.equal(tierByBrand.get('belavia'), 'D');
  assert.equal(tierByBrand.get('utair'), 'D');
  assert.equal(tierByBrand.get('verny'), 'D');
  assert.equal(tierByBrand.get('eldorado'), 'D');
  assert.equal(tierByBrand.get('alif'), 'D');
  assert.equal(tierByBrand.get('talco'), 'D');
  assert.equal(tierByBrand.get('siyoma'), 'D');
  assert.equal(tierByBrand.get('skype'), 'D');
  assert.equal(tierByBrand.get('winrar'), 'D');
  assert.equal(tierByBrand.get('uaz'), 'D');
  assert.equal(tierByBrand.get('smartavia'), 'D');
  assert.equal(tierByBrand.get('regru'), 'D');

  // All 28 active board cards are represented with onBoard: true and all are Tier D
  const onBoardCards = catalog.filter((c) => c.onBoard);
  assert.equal(onBoardCards.length, 28);
  assert.ok(onBoardCards.every((c) => c.tier === 'D'));
  assert.equal(catalog.filter((c) => !c.onBoard && c.origin === 'Таджикистан').length, 6);
  assert.ok(catalog.filter((c) => !c.onBoard && c.origin === 'Глобал').length >= 160);
  assert.ok(catalog.filter((c) => !c.onBoard && c.origin === 'СНГ').length >= 75);
});

test('late-game 50-minute Start cutoff disables all GO bonuses (pass, exact landing, Chance/Chest) while keeping lapsPassed', () => {
  const t0 = 10_000_000;
  const at49m = t0 + 49 * 60_000;
  const at50m = t0 + GO_BONUS_CUTOFF_MS;

  assert.equal(getLateGameEconomyStatus(t0, at49m).goBonusActive, true);
  assert.equal(getLateGameEconomyStatus(t0, at50m).goBonusActive, false);

  // 1. At 49m: passing GO still awards $200
  const s1 = setupTwoPlayerGame();
  s1.startedAt = t0;
  s1.players[0].position = 37;
  const b49 = s1.players[0].balance;
  assert.equal(rollDice(s1, 'p1', fixedRng([2, 4]), at49m).ok, true);
  assert.equal(s1.players[0].balance, b49 + GO_SALARY);
  assert.equal(s1.players[0].stats.lapsPassed, 1);

  // 2. At 50m: passing GO awards $0, logs one-time cutoff announcement, still increments lapsPassed
  const s2 = setupTwoPlayerGame();
  s2.startedAt = t0;
  s2.players[0].position = 37;
  const b50 = s2.players[0].balance;
  assert.equal(rollDice(s2, 'p1', fixedRng([2, 4]), at50m).ok, true);
  assert.equal(s2.players[0].balance, b50);
  assert.equal(s2.players[0].stats.lapsPassed, 1);
  assert.equal(s2.goBonusDisabledAnnounced, true);
  assert.equal(
    s2.chat.filter((m) => m.text.includes('50 минут партии')).length,
    1
  );

  // 3. Exact landing on Start at 50m+ awards $0 (neither $200 nor +$100 exact bonus)
  s2.players[0].position = 34;
  s2.turnPhase = 'awaiting_roll';
  const bExact = s2.players[0].balance;
  assert.equal(rollDice(s2, 'p1', fixedRng([2, 4]), at50m + 60_000).ok, true);
  assert.equal(s2.players[0].position, 0);
  assert.equal(s2.players[0].balance, bExact);
  assert.equal(s2.players[0].stats.lapsPassed, 2);
  // One-time announcement must NOT duplicate
  assert.equal(
    s2.chat.filter((m) => m.text.includes('50 минут партии')).length,
    1
  );

  // 4. Chance "move to Start" card at 50m+ also awards $0
  const goCard = CHANCE_CARDS.find((c) => c.type === 'move' && c.targetIndex === 0);
  assert.ok(goCard);
  s2.chanceDeck = [goCard.id];
  s2.players[0].position = 4;
  s2.turnPhase = 'awaiting_roll';
  const bCard = s2.players[0].balance;
  assert.equal(rollDice(s2, 'p1', fixedRng([1, 2]), at50m + 120_000).ok, true);
  assert.equal(s2.players[0].position, 0);
  assert.equal(s2.players[0].balance, bCard);
  assert.equal(s2.players[0].stats.lapsPassed, 3);
});

test('late-game 90-minute escalating crisis tax charges once per turn (not on doubles), scales +$50 every 10m, and integrates with pendingDebt', () => {
  const t0 = 20_000_000;
  assert.equal(getLateGameEconomyStatus(t0, t0 + 89 * 60_000).taxActive, false);
  assert.equal(getLateGameEconomyStatus(t0, t0 + 89 * 60_000).taxAmount, 0);
  assert.equal(getLateGameEconomyStatus(t0, t0 + LATE_GAME_TAX_START_MS).taxAmount, LATE_GAME_TAX_BASE);
  assert.equal(
    getLateGameEconomyStatus(t0, t0 + LATE_GAME_TAX_START_MS + LATE_GAME_TAX_STEP_MS).taxAmount,
    LATE_GAME_TAX_BASE + LATE_GAME_TAX_INCREMENT
  );
  assert.equal(
    getLateGameEconomyStatus(t0, t0 + LATE_GAME_TAX_START_MS + 2 * LATE_GAME_TAX_STEP_MS).taxAmount,
    LATE_GAME_TAX_BASE + 2 * LATE_GAME_TAX_INCREMENT
  );
  assert.equal(
    getLateGameEconomyStatus(t0, t0 + LATE_GAME_TAX_START_MS + 3 * LATE_GAME_TAX_STEP_MS).taxAmount,
    LATE_GAME_TAX_BASE + 3 * LATE_GAME_TAX_INCREMENT
  );

  const state = setupTwoPlayerGame();
  state.startedAt = t0;
  const t90 = t0 + LATE_GAME_TAX_START_MS;
  const t100 = t90 + LATE_GAME_TAX_STEP_MS;

  // Roll doubles at 90m: charged $50 once on first roll, NOT charged again on extra doubles roll
  const safeChest = CHEST_CARDS.find((c) => c.type === 'money' && (c.amount ?? 0) > 0);
  assert.ok(safeChest);
  state.chestDeck = [safeChest.id];
  const p1Start = state.players[0].balance;
  // Tile 0 + (1,1) = tile 2 (Chest +amount), charged $50 crisis tax once
  assert.equal(rollDice(state, 'p1', fixedRng([1, 1]), t90).ok, true);
  assert.equal(state.lateTaxChargedThisTurn, true);
  const afterFirstDouble = state.players[0].balance;
  assert.equal(afterFirstDouble, p1Start - LATE_GAME_TAX_BASE + (safeChest.amount ?? 0));
  assert.equal(state.turnPhase, 'awaiting_roll');

  // Second roll on same turn (doubles continuation): tile 2 + (3,4) = tile 9 (unowned, no tax charged again!)
  assert.equal(rollDice(state, 'p1', fixedRng([3, 4]), t90 + 5_000).ok, true);
  assert.equal(state.players[0].balance, afterFirstDouble);

  // End p1 turn at 100m -> p2 enters turn and is charged $10 000 crisis tax
  state.turnPhase = 'awaiting_end_turn';
  const p2Before = state.players[1].balance;
  assert.equal(endTurn(state, 'p1', t100).ok, true);
  assert.equal(state.currentTurnIndex, 1);
  assert.equal(state.players[1].balance, p2Before - (LATE_GAME_TAX_BASE + LATE_GAME_TAX_INCREMENT));
  assert.equal(state.lateTaxChargedThisTurn, true);

  // Broke player at 110m ($15 000 tax) gets pendingDebt, cannot rollDice until liquidating via mortgage
  const t110 = t90 + 2 * LATE_GAME_TAX_STEP_MS;
  state.players[0].balance = 100 * ECONOMY_SCALE;
  state.properties[6].ownerId = 'p1'; // $10 000 tile -> $5 000 mortgage value
  state.turnPhase = 'awaiting_end_turn';
  assert.equal(endTurn(state, 'p2', t110).ok, true);
  assert.equal(state.currentTurnIndex, 0);
  assert.equal(state.players[0].balance, 0);
  assert.equal(state.pendingDebt?.debtorId, 'p1');
  assert.equal(state.pendingDebt?.creditorId, null);
  assert.equal(state.pendingDebt?.amount, 50 * ECONOMY_SCALE);

  // Blocked from rolling while in debt
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2]), t110 + 1000).ok, false);

  // Mortgaging tile 6 (+$5 000) clears crisis tax debt and lets p1 roll cleanly
  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  assert.equal(state.pendingDebt, null);
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2]), t110 + 2000).ok, true);
});

test('money math audit: pay_all & collect_all conserve cash without rent stat pollution or Bank leakage', () => {
  const state = createRoom('MATH', 'p1', 'Алиса', 'default');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);

  // 1. pay_all ($500 each to p2 & p3 = $1 000 total) when p1 only has $510 cash
  const payAllCard = CHANCE_CARDS.find((c) => c.type === 'pay_all');
  assert.ok(payAllCard);
  state.chanceDeck = [payAllCard.id];
  state.players[0].position = 4;
  state.players[0].balance = 51 * ECONOMY_SCALE;
  state.properties[6].ownerId = 'p1'; // $1 000 -> $500 mortgage
  const p2Start = state.players[1].balance;
  const p3Start = state.players[2].balance;

  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, true); // tile 7 (Chance)
  assert.equal(state.players[0].balance, 0);
  assert.equal(state.players[1].balance + state.players[2].balance, p2Start + p3Start + 51 * ECONOMY_SCALE);
  assert.equal(state.players[0].stats.rentPaid, 0);
  assert.equal(state.players[1].stats.rentCollected, 0);
  assert.equal(state.players[2].stats.rentCollected, 0);
  assert.equal(state.pendingDebt?.amount, 49 * ECONOMY_SCALE);

  // Mortgage tile 6 (+$500) -> exact remaining $490 goes to p2 & p3, $10 stays with p1
  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  assert.equal(state.pendingDebt, null);
  assert.equal(state.players[0].balance, 1 * ECONOMY_SCALE);
  assert.equal(state.players[1].balance, p2Start + 50 * ECONOMY_SCALE);
  assert.equal(state.players[2].balance, p3Start + 50 * ECONOMY_SCALE);
  assert.equal(state.players[0].stats.rentPaid, 0);
  assert.equal(state.players[1].stats.rentCollected, 0);

  // 2. collect_all ($500 from each opponent) when p3 only has $200 cash -> p3 enters pendingDebt for $300!
  const collectCard = CHEST_CARDS.find((c) => c.type === 'collect_all');
  assert.ok(collectCard);
  state.chestDeck = [collectCard.id];
  state.players[0].position = 0;
  state.players[0].balance = 100 * ECONOMY_SCALE;
  state.players[1].balance = 200 * ECONOMY_SCALE;
  state.players[2].balance = 20 * ECONOMY_SCALE;
  state.properties[8].ownerId = 'p3'; // $1 000 -> $500 mortgage
  state.turnPhase = 'awaiting_roll';

  assert.equal(rollDice(state, 'p1', fixedRng([1, 1])).ok, true); // tile 2 (Chest)
  assert.equal(state.players[0].balance, 170 * ECONOMY_SCALE);
  assert.equal(state.players[1].balance, 150 * ECONOMY_SCALE);
  assert.equal(state.players[2].balance, 0);
  const collectDebt = ((): ReturnType<typeof createRoom>['pendingDebt'] => state.pendingDebt)();
  assert.equal(collectDebt?.debtorId, 'p3');
  assert.equal(collectDebt?.creditorId, 'p1');
  assert.equal(collectDebt?.amount, 30 * ECONOMY_SCALE);
  // Active player cannot roll their double extra turn until p3 resolves debt
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, false);
  // p3 mortgages tile 8 (+$500) -> $300 settles debt to p1, $200 stays with p3
  assert.equal(mortgageProperty(state, 'p3', 8).ok, true);
  assert.equal(state.pendingDebt, null);
  assert.equal(state.players[0].balance, 200 * ECONOMY_SCALE);
  assert.equal(state.players[2].balance, 20 * ECONOMY_SCALE);
  assert.equal(state.players[0].stats.rentCollected, 0);
});

test('money math audit: mixed Bank+player debt splits cleanly, input validation rejects bad numbers, trade cancels stale offers, and activeSectorOwnedCount tracks unmortgaged count', () => {
  const state = createRoom('AUD2', 'p1', 'Алиса', 'default');
  addPlayerToRoom(state, 'p2', 'Борис');
  addPlayerToRoom(state, 'p3', 'Виктор');
  startGame(state, 'p1', IDENTITY_SHUFFLE_RNG);

  // 1. Mixed debt: p1 in jail on 3rd turn with $0 cash rolls non-double and lands on p2's property (tile 13, $1 000 rent)
  state.players[0].inJail = true;
  state.players[0].jailTurns = 2;
  state.players[0].position = 10;
  state.players[0].balance = 0;
  state.properties[13].ownerId = 'p2'; // rent $1 000
  state.properties[6].ownerId = 'p1';  // $5 000 mortgage
  state.properties[8].ownerId = 'p1';  // $5 000 mortgage
  const p2Before = state.players[1].balance;

  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, true); // 10 + 3 = 13
  assert.equal(state.pendingDebt?.amount, 60 * ECONOMY_SCALE); // $5 000 Bank bail + $1 000 p2 rent

  // Mortgage tile 6 (+$5 000) & tile 8 (+$5 000): p2 receives ONLY $1 000, Bank gets $5 000, p1 keeps $4 000
  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  assert.equal(mortgageProperty(state, 'p1', 8).ok, true);
  assert.equal(state.pendingDebt, null);
  assert.equal(state.players[1].balance, p2Before + 10 * ECONOMY_SCALE);
  assert.equal(state.players[0].balance, 40 * ECONOMY_SCALE);

  // 2. activeSectorOwnedCount excludes mortgaged siblings on transports & utilities
  state.properties[5].ownerId = 'p2';
  state.properties[15].ownerId = 'p2';
  state.properties[15].mortgaged = true;
  const trInfo = getTileActionInfo(state, 'p2', 5);
  assert.equal(trInfo.sectorOwnedCount, 2);
  assert.equal(trInfo.activeSectorOwnedCount, 1);
  assert.equal(trInfo.currentRent, 25 * ECONOMY_SCALE);

  // 3. Input validation rejects negative/float/NaN amounts in proposeTrade and placeAuctionBid
  assert.equal(proposeTrade(state, 'p1', 'p2', -10, 0, [], []).ok, false);
  assert.equal(proposeTrade(state, 'p1', 'p2', 12.5, 0, [], []).ok, false);
  assert.equal(proposeTrade(state, 'p1', 'p2', Number.NaN, 0, [], []).ok, false);

  // 4. Accepting one trade auto-cancels another pending trade invalidated by ownership change
  state.properties[1].ownerId = 'p1'; // $6 000
  state.players[0].balance = 500 * ECONOMY_SCALE;
  state.players[1].balance = 500 * ECONOMY_SCALE;
  state.players[2].balance = 500 * ECONOMY_SCALE;
  assert.equal(proposeTrade(state, 'p1', 'p2', 0, 100 * ECONOMY_SCALE, [1], []).ok, true);
  assert.equal(proposeTrade(state, 'p1', 'p3', 0, 120 * ECONOMY_SCALE, [1], []).ok, true);
  const t1Id = state.trades[0].id;
  const t2Id = state.trades[1].id;
  assert.equal(respondTrade(state, 'p2', t1Id, true).ok, true);
  assert.equal(state.trades.find((t) => t.id === t2Id)?.status, 'cancelled');

  // 5. Creditor voluntary bankruptcy reassigns debtor's pendingDebt to Bank
  state.pendingDebt = { debtorId: 'p1', creditorId: 'p3', amount: 80 * ECONOMY_SCALE, isRent: true };
  assert.equal(declareBankruptcy(state, 'p3').ok, true);
  assert.equal(state.pendingDebt?.creditorId, null);
  assert.equal(state.pendingDebt?.amount, 80 * ECONOMY_SCALE);
});

test('mirrored board places Start at top-left (1,1) and wraps clockwise around the perimeter', () => {
  assert.deepEqual(getTileGridPosition(0), { row: 1, col: 1, side: 'corner' });
  assert.deepEqual(getTileGridPosition(1), { row: 1, col: 2, side: 'top' });
  assert.deepEqual(getTileGridPosition(10), { row: 1, col: 11, side: 'corner' });
  assert.deepEqual(getTileGridPosition(11), { row: 2, col: 11, side: 'right' });
  assert.deepEqual(getTileGridPosition(20), { row: 11, col: 11, side: 'corner' });
  assert.deepEqual(getTileGridPosition(21), { row: 11, col: 10, side: 'bottom' });
  assert.deepEqual(getTileGridPosition(30), { row: 11, col: 1, side: 'corner' });
  assert.deepEqual(getTileGridPosition(31), { row: 10, col: 1, side: 'left' });
});

test('getStartTileCountdown activates only during the 5-minute windows before GO cutoff (50m) and crisis tax start (90m)', () => {
  const start = 1_700_000_000_000;
  assert.equal(START_TIMER_WARNING_WINDOW_MS, 5 * 60_000);
  assert.equal(getStartTileCountdown(null, start), null);
  assert.equal(getStartTileCountdown(start, start), null);
  assert.equal(getStartTileCountdown(start, start + 44 * 60_000 + 59_000), null);

  const goWarnStart = getStartTileCountdown(start, start + 45 * 60_000);
  assert.deepEqual(goWarnStart, {
    kind: 'go_cutoff',
    remainingMs: 5 * 60_000,
    formatted: '05:00',
  });

  const goWarnEnd = getStartTileCountdown(start, start + 49 * 60_000 + 59_200);
  assert.equal(goWarnEnd?.kind, 'go_cutoff');
  assert.equal(goWarnEnd?.formatted, '00:01');

  assert.equal(getStartTileCountdown(start, start + GO_BONUS_CUTOFF_MS), null);
  assert.equal(getStartTileCountdown(start, start + 84 * 60_000 + 59_000), null);

  const taxWarnStart = getStartTileCountdown(start, start + 85 * 60_000);
  assert.deepEqual(taxWarnStart, {
    kind: 'tax_start',
    remainingMs: 5 * 60_000,
    formatted: '05:00',
  });

  const taxWarnMid = getStartTileCountdown(start, start + 88 * 60_000 + 30_000);
  assert.equal(taxWarnMid?.kind, 'tax_start');
  assert.equal(taxWarnMid?.formatted, '01:30');

  assert.equal(getStartTileCountdown(start, start + LATE_GAME_TAX_START_MS), null);
  assert.equal(getStartTileCountdown(start, start + 100 * 60_000), null);
});

test('turn-order slots always receive fixed colors (red, sky blue, green, purple, ...) while player order is randomized on startGame', () => {
  const validSkinSet = new Set(DICE_SKIN_IDS);
  assert.equal(validSkinSet.size, 5);
  assert.deepEqual(
    PLAYER_COLORS.slice(0, 4).map((c) => c.hex),
    ['#C95B63', '#1EB6F0', '#24B457', '#8667BA']
  );

  // 1. 4-player lobby assigns fixed slot colors sequentially and 4 unique dice skins
  const room4 = createRoom('RND4', 'p1', 'Алиса', 'default', fixedRng([1, 2], [3, 2]));
  assert.equal(addPlayerToRoom(room4, 'p2', 'Боб', fixedRng([1, 2], [2, 1])).ok, true);
  assert.equal(addBotToRoom(room4, 'p1', fixedRng([1, 2], [1, 2])).ok, true);
  assert.equal(addBotToRoom(room4, 'p1', fixedRng([1, 2], [0, 0])).ok, true);
  assert.equal(room4.players.length, 4);

  assert.deepEqual(
    room4.players.map((p) => p.color),
    PLAYER_COLORS.slice(0, 4).map((c) => c.hex)
  );
  assert.equal(new Set(room4.players.map((p) => p.diceSkin)).size, 4);

  // Removing a bot re-syncs lobby slot colors cleanly
  const firstBotId = room4.players[2].id;
  assert.equal(removeBotFromRoom(room4, 'p1', firstBotId).ok, true);
  assert.deepEqual(
    room4.players.map((p) => p.color),
    PLAYER_COLORS.slice(0, 3).map((c) => c.hex)
  );
  assert.equal(addBotToRoom(room4, 'p1').ok, true);

  // 2. Starting the game shuffles player order randomly, while ALWAYS binding fixed colors to turn-order slots
  const roomA = createRoom('SHF1', 'p1', 'Алиса');
  addPlayerToRoom(roomA, 'p2', 'Боб');
  addPlayerToRoom(roomA, 'p3', 'Вика');
  addPlayerToRoom(roomA, 'p4', 'Глеб');
  // Picks [0, 0, 0] rotates order during Fisher-Yates shuffle
  assert.equal(startGame(roomA, 'p1', fixedRng([1, 1], [0, 0, 0])).ok, true);
  assert.deepEqual(
    roomA.players.map((p) => p.color),
    ['#C95B63', '#1EB6F0', '#24B457', '#8667BA']
  );

  const roomB = createRoom('SHF2', 'p1', 'Алиса');
  addPlayerToRoom(roomB, 'p2', 'Боб');
  addPlayerToRoom(roomB, 'p3', 'Вика');
  addPlayerToRoom(roomB, 'p4', 'Глеб');
  // Picks [3, 2, 1] preserves original order during Fisher-Yates shuffle
  assert.equal(startGame(roomB, 'p1', fixedRng([1, 1], [3, 2, 1])).ok, true);
  assert.deepEqual(
    roomB.players.map((p) => p.color),
    ['#C95B63', '#1EB6F0', '#24B457', '#8667BA']
  );
  // Different RNG outcomes produce different players in slot 0 (random distribution of fixed slot colors)
  assert.notEqual(roomA.players[0].id, roomB.players[0].id);

  // 3. Adding players 5 and 6 gives all 6 unique colors and all 5 unique dice skins
  assert.equal(addBotToRoom(room4, 'p1').ok, true);
  assert.equal(addBotToRoom(room4, 'p1').ok, true);
  assert.equal(room4.players.length, 6);
  assert.deepEqual(
    room4.players.map((p) => p.color),
    PLAYER_COLORS.map((c) => c.hex)
  );
  assert.equal(new Set(room4.players.slice(0, 5).map((p) => p.diceSkin)).size, 5);
  assert.ok(validSkinSet.has(room4.players[5].diceSkin));

  // 4. Default board airlines are all authentic Tier D airlines (including Belavia on tile 35)
  const board = getBoardTiles('default');
  assert.equal(board[35].brandId, 'belavia');
  assert.equal(board[35].tier, 'D');
});

test('Tax & Capital require full payment without draining partial cash or releasing the turn until fully paid', () => {
  const state = setupTwoPlayerGame();
  // p1 has $450 cash and two properties ($1 000 each -> $500 mortgage each)
  state.players[0].balance = 450;
  state.players[0].position = 1;
  state.properties[6].ownerId = 'p1'; // mortgage +500 -> $950 (still < $2 000)
  state.properties[11].ownerId = 'p1'; // price $1 400 -> mortgage +700 -> $1 650 (still < $2 000)
  state.properties[16].ownerId = 'p1'; // price $1 800 -> mortgage +900 -> $2 550 (>= $2 000!)

  // Roll 1 + 2 = 3 -> Tile 4 (Корпоративный налог: $2 000)
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2])).ok, true);
  assert.equal(state.players[0].position, 4);
  // Must NOT partially drain $450 or release turn!
  assert.equal(state.players[0].balance, 450);
  assert.equal(state.pendingDebt?.debtorId, 'p1');
  assert.equal(state.pendingDebt?.amount, 2000);
  assert.equal(state.pendingDebt?.requireFullPayment, true);
  assert.equal(state.turnPhase, 'awaiting_end_turn');
  assert.equal(endTurn(state, 'p1').ok, false);
  assert.equal(payPendingDebt(state, 'p1').ok, false);

  // Even mortgaging tile 6 (+$500 -> $950) does not partially clear or release
  assert.equal(mortgageProperty(state, 'p1', 6).ok, true);
  assert.equal(state.players[0].balance, 950);
  assert.equal(state.pendingDebt?.amount, 2000);
  assert.equal(endTurn(state, 'p1').ok, false);

  // Mortgaging tiles 11 & 16 brings balance to $2 550 >= $2 000 -> settles full $2 000 cleanly
  assert.equal(mortgageProperty(state, 'p1', 11).ok, true);
  assert.equal(state.players[0].balance, 1650);
  assert.equal(state.pendingDebt?.amount, 2000);

  assert.equal(mortgageProperty(state, 'p1', 16).ok, true);
  assert.equal(state.pendingDebt, null);
  assert.equal(state.players[0].balance, 550);
  assert.equal(endTurn(state, 'p1').ok, true);

  // Now check Capital Tax (tile 38: $1 000) when p2 has $300 and rolls doubles (2+2 from 34)
  state.players[1].balance = 300;
  state.players[1].position = 34;
  state.properties[8].ownerId = 'p2'; // mortgage +500 -> $800 (< $1 000)
  state.properties[9].ownerId = 'p2'; // mortgage +600 -> $1 400 (>= $1 000)
  const getDebt = () => state.pendingDebt;

  assert.equal(rollDice(state, 'p2', fixedRng([2, 2])).ok, true);
  assert.equal(state.players[1].position, 38);
  assert.equal(state.players[1].balance, 300);
  assert.equal(getDebt()?.amount, 1000);
  assert.equal(getDebt()?.requireFullPayment, true);
  assert.equal(state.turnPhase, 'awaiting_end_turn');
  assert.equal(endTurn(state, 'p2').ok, false);
  assert.equal(rollDice(state, 'p2', fixedRng([1, 2])).ok, false);

  assert.equal(mortgageProperty(state, 'p2', 8).ok, true);
  assert.equal(state.players[1].balance, 800);
  assert.equal(getDebt()?.amount, 1000);

  assert.equal(mortgageProperty(state, 'p2', 9).ok, true);
  assert.equal(getDebt(), null);
  assert.equal(state.players[1].balance, 400);
  assert.equal(endTurn(state, 'p2').ok, true);
});

test('updateRoomSettings validates host-only lobby rules, applies startingBalance, and toggles lateGameEconomy', () => {
  const room = createRoom('SET1', 'p1', 'Хост');
  assert.equal(addPlayerToRoom(room, 'p2', 'Гость').ok, true);

  // Non-host cannot modify settings
  assert.equal(updateRoomSettings(room, 'p2', { startingBalance: 20000 }).ok, false);

  // Host updates all 3 settings cleanly
  assert.equal(
    updateRoomSettings(room, 'p1', {
      startingBalance: 20000,
      turnTimerSec: 45,
      lateGameEconomy: false,
    }).ok,
    true
  );
  assert.equal(room.settings.startingBalance, 20000);
  assert.equal(room.settings.turnTimerSec, 45);
  assert.equal(room.settings.lateGameEconomy, false);
  assert.equal(room.players[0].balance, 20000);
  assert.equal(room.players[1].balance, 20000);

  // New player joining after settings update also inherits 20000
  assert.equal(addBotToRoom(room, 'p1').ok, true);
  assert.equal(room.players[2].balance, 20000);

  // Starting game preserves 20000 balance and blocks further settings changes
  assert.equal(startGame(room, 'p1', IDENTITY_SHUFFLE_RNG).ok, true);
  assert.equal(room.players[0].balance, 20000);
  assert.equal(room.players[1].balance, 20000);
  assert.equal(updateRoomSettings(room, 'p1', { startingBalance: 10000 }).ok, false);

  // With lateGameEconomy = false, Start bonus stays active at 100 min and crisis tax never charges
  const startTs = 1_700_000_000_000;
  room.startedAt = startTs;
  const farFuture = startTs + 105 * 60_000;
  assert.equal(getStartTileCountdown(startTs, startTs + 47 * 60_000, false), null);
  room.players[0].position = 38;
  assert.equal(rollDice(room, 'p1', fixedRng([1, 2]), farFuture).ok, true);
  // Tile 38 + 3 = tile 1 (passed GO -> +$2 000, no crisis tax deducted)
  assert.equal(room.players[0].position, 1);
  assert.equal(room.players[0].balance, 20000 + GO_SALARY);
  assert.equal(room.players[0].stats.lapsPassed, 1);
});

test('resolveTurnTimeout cleanly advances awaiting_roll, awaiting_decision, auction, dice_bet, and debt', () => {
  const state = setupTwoPlayerGame();

  // 1. awaiting_roll -> auto-rolls (1+2 = 3 -> unowned property tile 3 -> awaiting_decision)
  const actorRoll = getActiveHumanTurnActor(state);
  assert.equal(actorRoll?.actorId, 'p1');
  assert.equal(actorRoll?.isAuction, false);
  assert.equal(resolveTurnTimeout(state, fixedRng([1, 2])), true);
  assert.equal(state.players[0].position, 3);
  assert.equal(state.turnPhase, 'awaiting_decision');

  // 2. awaiting_decision -> starts auction
  assert.equal(resolveTurnTimeout(state, fixedRng([1, 2])), true);
  assert.equal(state.turnPhase, 'awaiting_auction');
  assert.ok(state.auction);
  const auctionActor = getActiveHumanTurnActor(state);
  assert.equal(auctionActor?.isAuction, true);

  // 3. awaiting_auction -> current bidder passes
  const firstBidder = state.auction!.currentTurnBidderId;
  assert.equal(resolveTurnTimeout(state), true);
  assert.ok(!state.auction || !state.auction.activeBidderIds.includes(firstBidder));

  // Finish auction if still active
  while (state.turnPhase === 'awaiting_auction') {
    assert.equal(resolveTurnTimeout(state), true);
  }
  assert.equal(state.turnPhase, 'awaiting_end_turn');
  assert.equal(endTurn(state, 'p1').ok, true);

  // 4. awaiting_dice_bet -> skips dice bet cleanly
  state.players[1].position = 17;
  assert.equal(rollDice(state, 'p2', fixedRng([1, 2])).ok, true); // 17 + 3 = 20 (dice_bet)
  assert.equal(state.turnPhase, 'awaiting_dice_bet');
  assert.equal(resolveTurnTimeout(state), true);
  assert.equal(state.turnPhase, 'awaiting_end_turn');
  assert.equal(endTurn(state, 'p2').ok, true);

  // 5. Unpayable pendingDebt -> declares bankruptcy & populates enriched victory standings
  state.players[0].stats.lapsPassed = 3;
  state.players[0].stats.rentCollected = 4200;
  state.players[1].stats.lapsPassed = 2;
  state.players[1].stats.rentCollected = 1500;
  state.players[0].balance = 100;
  state.pendingDebt = {
    debtorId: 'p1',
    creditorId: 'p2',
    amount: 5000,
    isRent: true,
    reason: 'Аренда',
  };
  assert.equal(resolveTurnTimeout(state), true);
  assert.equal(state.status, 'finished');
  assert.ok(state.finishedSnapshot);
  const p2Row = state.finishedSnapshot!.standings.find((s) => s.id === 'p2');
  const p1Row = state.finishedSnapshot!.standings.find((s) => s.id === 'p1');
  assert.equal(p2Row?.lapsPassed, 2);
  assert.equal(p2Row?.rentCollected, 1600);
  assert.equal(p1Row?.lapsPassed, 3);
  assert.equal(p1Row?.rentCollected, 4200);
});

test('startGame randomizes turn order and first player via RNG', () => {
  const room = createRoom('SHUF', 'p1', 'Алиса', 'default');
  addPlayerToRoom(room, 'p2', 'Борис');
  addPlayerToRoom(room, 'p3', 'Виктор');

  // pick(len) => 0 rotates [p1, p2, p3] -> [p2, p3, p1] so host is NOT first
  const rotateRng: EngineRng = { die: () => 1, pick: () => 0 };
  assert.equal(startGame(room, 'p1', rotateRng).ok, true);
  assert.equal(room.players[0].id, 'p2');
  assert.equal(room.currentTurnIndex, 0);
  assert.ok(room.chat.some((m) => m.text.includes('Первым ходит Борис')));

  // Across multiple starts with defaultRng, first player varies
  const firstPlayers = new Set<string>();
  for (let i = 0; i < 30; i += 1) {
    const trial = createRoom('TRL1', 'p1', 'Алиса', 'default');
    addPlayerToRoom(trial, 'p2', 'Борис');
    addPlayerToRoom(trial, 'p3', 'Виктор');
    startGame(trial, 'p1');
    firstPlayers.add(trial.players[0].id);
  }
  assert.ok(firstPlayers.size >= 2, 'Expected startGame to produce varied starting players');
});

test('Chance and Chest decks discard drawn cards and reshuffle when empty instead of repeating cyclically', () => {
  const state = setupTwoPlayerGame();
  const initialLen = CHANCE_CARDS.length;
  assert.equal(state.chanceDeck?.length, initialLen);

  // Set deterministic 2-card queue to verify discard -> empty -> reshuffle
  state.chanceDeck = ['ch_dividend', 'ch_bond'];
  state.players[0].position = 4;
  rollDice(state, 'p1', fixedRng([1, 2])); // tile 7 -> draws ch_dividend
  assert.deepEqual(state.chanceDeck, ['ch_bond']);

  state.players[0].position = 4;
  state.turnPhase = 'awaiting_roll';
  rollDice(state, 'p1', fixedRng([1, 2])); // tile 7 -> draws ch_bond, queue now empty
  assert.deepEqual(state.chanceDeck, []);

  // Next draw triggers full reshuffle of all CHANCE_CARDS minus the 1 drawn card
  state.players[0].position = 4;
  state.turnPhase = 'awaiting_roll';
  rollDice(state, 'p1', fixedRng([1, 2])); // tile 7 -> reshuffles & draws 1
  assert.equal(state.chanceDeck?.length, initialLen - 1);
});

test('Chance card descriptions use actual brand names, dynamic 50m Start cutoff text, and fresh dice roll for utility without breaking doubles', () => {
  const tiles = getBoardTiles('default');
  const chTop = CHANCE_CARDS.find((c) => c.id === 'ch_top');
  const chMedia = CHANCE_CARDS.find((c) => c.id === 'ch_media');
  const chTelecom = CHANCE_CARDS.find((c) => c.id === 'ch_telecom');
  const chHub = CHANCE_CARDS.find((c) => c.id === 'ch_hub');
  const chUtil = CHANCE_CARDS.find((c) => c.id === 'ch_nearest_util');

  assert.ok(chTop?.description.includes(tiles[39].name));
  assert.ok(chMedia?.description.includes(tiles[24].name));
  assert.ok(chTelecom?.description.includes(tiles[11].name));
  assert.ok(chHub?.description.includes(tiles[5].name));
  assert.ok(chUtil?.description.includes('$100×'));

  // Fresh dice roll on ch_nearest_util preserves doubles streak and extra roll
  const state = setupTwoPlayerGame();
  state.properties[12].ownerId = 'p2';
  state.chanceDeck = ['ch_nearest_util'];
  state.players[0].position = 1;
  const p1Before = state.players[0].balance;
  // Arrival roll: double 3+3=6 -> tile 7 -> nearest utility tile 12 -> fresh non-double roll 2+5=7 -> $700 rent
  assert.equal(rollDice(state, 'p1', fixedRng([3, 3, 2, 5])).ok, true);
  assert.equal(state.players[0].position, 12);
  assert.equal(state.players[0].balance, p1Before - 70 * ECONOMY_SCALE);
  assert.deepEqual(state.dice, [3, 3]);
  assert.equal(state.turnPhase, 'awaiting_roll');

  // After 50m, ch_go activeCard description accurately reflects disabled Start bonus
  const startTs = 1_700_000_000_000;
  state.startedAt = startTs;
  state.chanceDeck = ['ch_go'];
  state.players[0].position = 4;
  const after50m = startTs + GO_BONUS_CUTOFF_MS + 1000;
  assert.equal(rollDice(state, 'p1', fixedRng([1, 2]), after50m).ok, true);
  assert.ok(
    state.activeCard?.description.includes('отключён'),
    `Expected disabled Start notice in activeCard, got: ${state.activeCard?.description}`
  );
  assert.equal(state.activeCard?.description.includes('$2 000'), false);
});

test('collect_all queues multiple insolvent opponents symmetrically and lets bots liquidate off-turn before turn resumes', () => {
  const state = createRoom('COLL', 'p1', 'Алиса', 'default');
  addBotToRoom(state, 'p1');
  addBotToRoom(state, 'p1');
  assert.equal(startGame(state, 'p1', IDENTITY_SHUFFLE_RNG).ok, true);

  const [p1, bot1, bot2] = state.players;
  const collectCard = CHEST_CARDS.find((c) => c.type === 'collect_all');
  assert.ok(collectCard);
  state.chestDeck = [collectCard.id];
  p1.position = 0;
  p1.balance = 1000;
  bot1.balance = 100; // owes $500 -> $400 unpaid
  bot2.balance = 0; // owes $500 -> $500 unpaid
  state.properties[6].ownerId = bot1.id; // $500 mortgage value
  state.properties[8].ownerId = bot2.id; // $500 mortgage value

  // p1 rolls 1+1=2 (Chest, double) -> collects $100 immediately, queues debts for bot1 & bot2
  assert.equal(rollDice(state, p1.id, fixedRng([1, 1])).ok, true);
  assert.equal(p1.balance, 1100);
  assert.equal(state.pendingDebt?.debtorId, bot1.id);
  assert.equal(state.pendingDebt?.amount, 400);
  assert.equal(state.pendingDebtQueue?.length, 1);
  assert.equal(state.pendingDebtQueue?.[0].debtorId, bot2.id);

  // p1 cannot act while opponents owe collect_all debt
  assert.equal(rollDice(state, p1.id, fixedRng([1, 2])).ok, false);

  // Bot step 1: bot1 mortgages tile 6 (+$500), pays $400 to p1 -> bot2 debt promotes automatically
  assert.equal(runBotStep(state), true);
  assert.equal(p1.balance, 1500);
  assert.equal(bot1.balance, 100);
  assert.equal(state.pendingDebt?.debtorId, bot2.id);
  assert.equal(state.pendingDebt?.amount, 500);

  // Bot step 2: bot2 mortgages tile 8 (+$500), pays $500 to p1 -> all debts cleared!
  assert.equal(runBotStep(state), true);
  assert.equal(p1.balance, 2000);
  assert.equal(bot2.balance, 0);
  assert.equal(state.pendingDebt, null);
  assert.equal(state.pendingDebtQueue?.length, 0);

  // Now p1 can legally take their double extra roll
  assert.equal(rollDice(state, p1.id, fixedRng([1, 2])).ok, true);
});

test('shared pause freezes timers and gameplay for all players and shifts match clock on resume', () => {
  const state = setupTwoPlayerGame();
  const tStart = 1_000_000;
  const tPause = tStart + 25_000;
  const tResume = tPause + 120_000; // 2 minutes paused
  state.startedAt = tStart;
  state.turnDeadlineAt = tPause + 37_500;

  // Non-active player (p2) can also pause for everyone
  const pauseRes = pauseGame(state, 'p2', tPause);
  assert.equal(pauseRes.ok, true);
  assert.equal(state.pause?.pausedByPlayerId, 'p2');
  assert.equal(state.pause?.pausedByName, 'Борис');
  assert.equal(state.pause?.pausedAt, tPause);
  assert.equal(state.pause?.remainingTurnMs, 37_500);
  assert.equal(state.turnDeadlineAt, null);

  // Gameplay actions & timeout resolution are blocked while paused
  assert.equal(rollDice(state, 'p1', fixedRng([2, 3]), tPause + 10_000).ok, false);
  assert.equal(resolveTurnTimeout(state, fixedRng([2, 3]), tPause + 10_000), false);
  assert.equal(runBotStep(state, fixedRng([2, 3]), tPause + 10_000), false);

  // Any player (p1) can resume; match startedAt shifts forward by pauseDurationMs and remainingTurnMs is returned
  const resumeRes = resumeGame(state, 'p1', tResume);
  assert.equal(resumeRes.ok, true);
  assert.equal(resumeRes.restoredTurnMs, 37_500);
  assert.equal(state.pause, null);
  assert.equal(state.startedAt, tStart + 120_000);

  // Elapsed match time right after resume still equals 25s (not 2m25s)
  const econ = getLateGameEconomyStatus(state.startedAt, tResume, true);
  assert.equal(econ.elapsedMs, 25_000);

  // Gameplay resumes cleanly
  assert.equal(rollDice(state, 'p1', fixedRng([2, 3]), tResume + 1000).ok, true);

  // Restarting game clears an active pause
  assert.equal(pauseGame(state, 'p1', tResume + 2000).ok, true);
  assert.ok(state.pause);
  assert.equal(startGame(state, 'p1', IDENTITY_SHUFFLE_RNG).ok, true);
  assert.equal(state.pause, null);
});

test('reorganized categories and default board monopolies are concrete, unique, and cohesive', () => {
  const tiles = getBoardTiles('default');
  const catalog = getCardCatalog();

  // Zero duplicate brandIds across entire catalog (board + reserve)
  const seen = new Set<string>();
  for (const c of catalog) {
    assert.equal(seen.has(c.brandId), false, `Duplicate brandId in catalog: ${c.brandId}`);
    seen.add(c.brandId);
  }

  // Verify concrete default-board monopolies
  const brandsIn = (group: string) =>
    tiles.filter((t) => t.group === group).map((t) => t.brandId);

  assert.deepEqual(brandsIn('brown'), ['cofix', 'shokoladnitsa']);
  assert.deepEqual(brandsIn('sky'), ['paykar', 'amid', 'verny']);
  assert.deepEqual(brandsIn('rose'), ['tcell', 'babilon', 'megafontj']);
  assert.deepEqual(brandsIn('orange'), ['befree', 'sela', 'forever21']);
  assert.deepEqual(brandsIn('red'), ['pikabu', 'tumblr', '9gag']);
  assert.deepEqual(brandsIn('amber'), ['alif', 'dushanbecity', 'eskhata']);
  assert.deepEqual(brandsIn('emerald'), ['uaz', 'moskvich', 'smart']);
  assert.deepEqual(brandsIn('indigo'), ['evernote', 'winrar']);
  assert.deepEqual(brandsIn('transport'), ['somonair', 'nordwind', 'smartavia', 'belavia']);
  assert.deepEqual(brandsIn('utility'), ['barqitojik', 'talco']);

  // Verify concrete category labels & reserve re-sorting spot checks
  assert.equal(GROUP_META.brown.label, 'Кафе и напитки');
  assert.equal(GROUP_META.emerald.label, 'Автопром');
  assert.equal(GROUP_META.indigo.label, 'IT и софт');
  assert.equal(GROUP_META.utility.label, 'Энергетика и индустрия');

  const groupByBrand = new Map(catalog.map((c) => [c.brandId, c.group]));
  assert.equal(groupByBrand.get('telegram'), 'rose');
  assert.equal(groupByBrand.get('avito'), 'sky');
  assert.equal(groupByBrand.get('lukoil'), 'utility');
  assert.equal(groupByBrand.get('nornickel'), 'utility');
  assert.equal(groupByBrand.get('siemens'), 'utility');
  assert.equal(groupByBrand.get('regru'), 'indigo');
  assert.equal(groupByBrand.get('2gis'), 'indigo');
  assert.equal(groupByBrand.get('dns'), 'sky');
  assert.equal(groupByBrand.get('vkusvill'), 'sky');
});





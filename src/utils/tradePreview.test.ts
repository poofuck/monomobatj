import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, addBotToRoom, startGame, isTileTradable } from '../game/engine';
import { ECONOMY_SCALE } from '../shared/boardData';
import {
  computeLiquidationPotential,
  computePostTradePreview,
  evaluateTradeBalance,
  getTileTradeVisualState,
  resolveBoardTileTradeAction,
  toggleTradeTileIndex,
} from './tradePreview';

const IDENTITY_SHUFFLE_RNG = {
  die: () => 1,
  pick: (len: number) => Math.max(0, len - 1),
};

test('computePostTradePreview reflects swapped ownership and detects newly formed monopolies', () => {
  const room = createRoom('TRD1', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  const botId = room.players[1].id;

  // Brown sector is tiles 1 & 3; Light-blue sector is tiles 6, 8, 9
  room.properties[1].ownerId = 'p1';
  room.properties[3].ownerId = botId;
  room.properties[6].ownerId = botId;
  room.properties[8].ownerId = botId;
  room.properties[9].ownerId = 'p1';

  const preview = computePostTradePreview(room, 'p1', botId, [9], [3]);

  assert.equal(preview.ownerByTile[3], 'p1');
  assert.equal(preview.ownerByTile[9], botId);
  assert.equal(preview.gainedByMe.has(3), true);
  assert.equal(preview.givenToPartner.has(9), true);
  assert.deepEqual(preview.newMonopoliesForMe, ['brown']);
  assert.deepEqual(preview.newMonopoliesForPartner, ['sky']);
});

test('computeLiquidationPotential calculates recoverable cash from branches and unmortgaged assets', () => {
  const room = createRoom('LIQ1', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);

  // Tile 1 ($6 000, houseCost $5 000) with 2 branches -> 2*2500 + 3000 = $8 000
  room.properties[1].ownerId = 'p1';
  room.properties[1].houses = 2;
  // Tile 3 ($6 000) already mortgaged -> $0
  room.properties[3].ownerId = 'p1';
  room.properties[3].mortgaged = true;

  const potential = computeLiquidationPotential(room, 'p1');
  assert.equal(potential.sellableBranches, 2);
  assert.equal(potential.mortgageableAssets, 1);
  assert.equal(potential.estimatedCash, 80 * ECONOMY_SCALE);
});

test('board-tile trade selection toggles owned/partner assets, flags branch-locked sectors, and computes visual states', () => {
  const room = createRoom('TRD2', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  const botId = room.players[1].id;

  room.properties[1].ownerId = 'p1';
  room.properties[3].ownerId = 'p1';
  room.properties[1].houses = 1; // locks brown sector (1 & 3)
  room.properties[6].ownerId = 'p1';
  room.properties[8].ownerId = botId;

  assert.deepEqual(
    resolveBoardTileTradeAction(room, 'p1', botId, 6, isTileTradable),
    { kind: 'toggle_offer' }
  );
  assert.deepEqual(
    resolveBoardTileTradeAction(room, 'p1', botId, 8, isTileTradable),
    { kind: 'toggle_request' }
  );
  assert.deepEqual(
    resolveBoardTileTradeAction(room, 'p1', botId, 3, isTileTradable),
    { kind: 'locked_branches', ownerSide: 'me' }
  );
  assert.deepEqual(
    resolveBoardTileTradeAction(room, 'p1', botId, 9, isTileTradable),
    { kind: 'ineligible' }
  );

  let offer: number[] = [];
  offer = toggleTradeTileIndex(offer, 6);
  assert.deepEqual(offer, [6]);
  assert.equal(
    getTileTradeVisualState(room, 'p1', botId, offer, [8], 6, isTileTradable),
    'selected_offer'
  );
  assert.equal(
    getTileTradeVisualState(room, 'p1', botId, offer, [8], 8, isTileTradable),
    'selected_request'
  );
  assert.equal(
    getTileTradeVisualState(room, 'p1', botId, offer, [8], 3, isTileTradable),
    'locked'
  );
  assert.equal(
    getTileTradeVisualState(room, 'p1', botId, offer, [8], 9, isTileTradable),
    'inactive'
  );

  offer = toggleTradeTileIndex(offer, 6);
  assert.deepEqual(offer, []);
  assert.equal(
    getTileTradeVisualState(room, 'p1', botId, offer, [], 6, isTileTradable),
    'eligible_mine'
  );
  assert.equal(
    getTileTradeVisualState(room, 'p1', botId, offer, [], 8, isTileTradable),
    'eligible_partner'
  );
});

test('evaluateTradeBalance enforces min/max 2x ratio across cash and assets', () => {
  const room = createRoom('BAL1', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  const botId = room.players[1].id;
  room.properties[1].ownerId = 'p1'; // $6 000
  room.properties[6].ownerId = botId; // $10 000

  // Empty -> invalid
  const empty = evaluateTradeBalance(room, 0, 0, [], []);
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.isValid, false);

  // One-sided -> invalid
  const oneSided = evaluateTradeBalance(room, 0, 0, [1], []);
  assert.equal(oneSided.isValid, false);

  // Exact 2x bounds -> valid ($6 000 vs $12 000 and $6 000 vs $3 000)
  const exactMax = evaluateTradeBalance(room, 0, 120 * ECONOMY_SCALE, [1], []);
  assert.equal(exactMax.isValid, true);
  assert.equal(exactMax.minRequest, 30 * ECONOMY_SCALE);
  assert.equal(exactMax.maxRequest, 120 * ECONOMY_SCALE);

  const exactMin = evaluateTradeBalance(room, 0, 30 * ECONOMY_SCALE, [1], []);
  assert.equal(exactMin.isValid, true);

  // Beyond 2x -> invalid ($6 000 vs $12 001 and $6 000 vs $2 999)
  const overMax = evaluateTradeBalance(room, 0, 120 * ECONOMY_SCALE + 1, [1], []);
  assert.equal(overMax.isValid, false);

  const underMin = evaluateTradeBalance(room, 0, 30 * ECONOMY_SCALE - 1, [1], []);
  assert.equal(underMin.isValid, false);

  // Mortgaged asset counts at 50% value ($3 000 for tile 1) -> $1 500 to $6 000 valid
  room.properties[1].mortgaged = true;
  const mortEval = evaluateTradeBalance(room, 0, 60 * ECONOMY_SCALE, [1], []);
  assert.equal(mortEval.totalOffer, 30 * ECONOMY_SCALE);
  assert.equal(mortEval.isValid, true);
  const mortTooHigh = evaluateTradeBalance(room, 0, 60 * ECONOMY_SCALE + 1, [1], []);
  assert.equal(mortTooHigh.isValid, false);
});



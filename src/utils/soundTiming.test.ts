import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createRoom,
  addBotToRoom,
  startGame,
  buyCurrentProperty,
  startAuction,
  placeAuctionBid,
  playDiceBet,
} from '../game/engine';
import {
  CUE_SPACING_MS,
  STAGE_BREATH_MS,
  buildOrderedSoundTimeline,
  computeBotActionDelayMs,
  computeMoveAnimationTiming,
  planTransitionSoundEvents,
} from './soundTiming';
import { SOUND_SAMPLE_URLS, nextSoundMode, shouldPlaySoundCue } from './sound';
import { AUCTION_BID_STEP, ECONOMY_SCALE } from '../shared/boardData';
import { RoomState } from '../shared/types';

const IDENTITY_SHUFFLE_RNG = {
  die: () => 1,
  pick: (len: number) => Math.max(0, len - 1),
};

function cloneRoom(room: RoomState): RoomState {
  return JSON.parse(JSON.stringify(room)) as RoomState;
}

test('buildOrderedSoundTimeline schedules cues in strict non-overlapping chronological order', () => {
  const timeline = buildOrderedSoundTimeline(1200, [
    { cue: 'card_flip', stage: 'action' },
    { cue: 'money_pay', stage: 'payout' },
    { cue: 'cash_register', stage: 'register' },
    { cue: 'turn_start', stage: 'notification' },
  ]);

  assert.equal(timeline.length, 4);
  assert.equal(timeline[0].delayMs, 1200);
  assert.equal(timeline[1].delayMs, 1200 + CUE_SPACING_MS.card_flip);
  assert.equal(
    timeline[2].delayMs,
    timeline[1].delayMs + CUE_SPACING_MS.money_pay
  );
  assert.equal(
    timeline[3].delayMs,
    timeline[2].delayMs + CUE_SPACING_MS.cash_register
  );

  // Strictly monotonic with clean non-overlapping gaps
  for (let i = 1; i < timeline.length; i += 1) {
    assert.ok(
      timeline[i].delayMs - timeline[i - 1].delayMs >= 200,
      `Cues ${timeline[i - 1].cue} and ${timeline[i].cue} overlap`
    );
  }
});

test('buildOrderedSoundTimeline respects real decoded sample durations + stage breath', () => {
  const durations: Record<string, number> = {
    money_pay: 420,
    cash_register: 310,
    turn_start: 210,
  };
  const timeline = buildOrderedSoundTimeline(
    0,
    [
      { cue: 'money_pay', stage: 'payout' },
      { cue: 'cash_register', stage: 'register' },
      { cue: 'turn_start', stage: 'notification' },
    ],
    (cue) => durations[cue] ?? null
  );

  assert.equal(timeline[0].delayMs, 0);
  assert.equal(timeline[1].delayMs, 420 + STAGE_BREATH_MS.payout);
  assert.equal(
    timeline[2].delayMs,
    420 + STAGE_BREATH_MS.payout + 310 + STAGE_BREATH_MS.register
  );
});

test('planTransitionSoundEvents orders property purchase as payout -> cash_register -> notification', () => {
  const room = createRoom('SEQ1', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  const botId = room.players[1].id;

  // Position player on unowned tile 1 and enter decision phase
  room.players[0].position = 1;
  room.turnPhase = 'awaiting_decision';
  const prev = cloneRoom(room);

  buyCurrentProperty(room, 'p1');
  // Simulate turn passing to bot right away to verify notification order when viewing as bot
  room.currentTurnIndex = 1;
  const freshDeltas = room.recentDeltas.filter(
    (d) => !prev.recentDeltas.some((pd) => pd.id === d.id)
  );

  const planForBot = planTransitionSoundEvents(prev, room, botId, freshDeltas, null);
  assert.deepEqual(
    planForBot.cues.map((c) => c.cue),
    ['money_pay', 'cash_register', 'turn_start']
  );
  assert.deepEqual(
    planForBot.cues.map((c) => c.stage),
    ['payout', 'register', 'notification']
  );
});

test('planTransitionSoundEvents orders Chance card fine + turn change as action -> payout -> register -> notification', () => {
  const room = createRoom('SEQ2', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  const prev = cloneRoom(room);

  const now = Date.now();
  room.activeCard = {
    id: 'c1',
    deck: 'chance',
    type: 'money',
    amount: -50,
    title: 'Штраф регулятора',
    description: 'Выплата штрафа $50',
    drawnByPlayerId: 'p1',
    drawnAt: now,
  };
  const delta = {
    id: 'd_fine',
    playerId: 'p1',
    amount: -50,
    reason: 'Штраф регулятора',
    timestamp: now,
  };
  room.recentDeltas.push(delta);
  room.currentTurnIndex = 1;

  const plan = planTransitionSoundEvents(prev, room, room.players[1].id, [delta], null);
  assert.deepEqual(
    plan.cues.map((c) => c.cue),
    ['card_flip', 'money_pay', 'cash_register', 'turn_start']
  );
  assert.equal(plan.consumedCardAt, now);
});

test('planTransitionSoundEvents orders auction win as gavel -> payout -> cash_register', () => {
  const room = createRoom('SEQ3', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  const botId = room.players[1].id;

  room.players[0].position = 1;
  room.turnPhase = 'awaiting_decision';
  startAuction(room, 'p1');
  const prev = cloneRoom(room);
  const bidAmount = (room.auction?.highestBid ?? 60 * ECONOMY_SCALE) + AUCTION_BID_STEP;
  placeAuctionBid(room, botId, bidAmount); // Bot is sole other bidder and wins immediately
  const freshDeltas = room.recentDeltas.filter(
    (d) => !prev.recentDeltas.some((pd) => pd.id === d.id)
  );

  const plan = planTransitionSoundEvents(prev, room, 'p1', freshDeltas, null);
  assert.deepEqual(
    plan.cues.map((c) => c.cue),
    ['auction_gavel', 'money_pay', 'cash_register']
  );
});

test('planTransitionSoundEvents orders mortgage as deed slide -> banknote receive -> cash register', () => {
  const room = createRoom('SEQ4', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  room.properties[1].ownerId = 'p1';
  const prev = cloneRoom(room);

  room.properties[1].mortgaged = true;
  const delta = {
    id: 'd_mort',
    playerId: 'p1',
    amount: 30,
    reason: 'Залог актива',
    timestamp: Date.now(),
  };
  room.recentDeltas.push(delta);

  const plan = planTransitionSoundEvents(prev, room, 'p1', [delta], null);
  assert.deepEqual(
    plan.cues.map((c) => c.cue),
    ['paper_slide', 'money_receive', 'cash_register']
  );
});

test('computeMoveAnimationTiming calculates dice settle + step hops accurately', () => {
  const normal = computeMoveAnimationTiming({
    id: 'm1',
    playerId: 'p1',
    from: 0,
    to: 8,
    dice: [3, 5],
    isDouble: false,
    passedGo: false,
    timestamp: Date.now(),
  });
  assert.equal(normal.diceSettleMs, 540);
  assert.equal(normal.steps, 8);
  assert.equal(normal.stepMs, 112);
  assert.equal(normal.landingMs, 540 + 8 * 112);

  const jailTeleport = computeMoveAnimationTiming(
    {
      id: 'm2',
      playerId: 'p1',
      from: 30,
      to: 10,
      dice: [4, 2],
      isDouble: false,
      passedGo: false,
      isTeleport: true,
      timestamp: Date.now(),
    },
    true
  );
  assert.equal(jailTeleport.diceSettleMs, 0);
  assert.equal(jailTeleport.landingMs, 140);
});

test('computeBotActionDelayMs waits for full move animation + post-landing audio buffer', () => {
  const room = createRoom('TEST', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  const botId = room.players[1].id;

  room.turnPhase = 'awaiting_decision';
  room.lastMove = {
    id: 'mv_long',
    playerId: botId,
    from: 0,
    to: 11,
    dice: [5, 6],
    isDouble: false,
    passedGo: false,
    timestamp: Date.now(),
  };

  const timing = computeMoveAnimationTiming(room.lastMove, false);
  const delayWhenMoveJustBroadcast = computeBotActionDelayMs(room, true);
  assert.ok(
    delayWhenMoveJustBroadcast >= timing.landingMs + 800,
    `Expected bot delay (${delayWhenMoveJustBroadcast}ms) >= landing (${timing.landingMs}ms) + 800ms`
  );

  const steadyDelay = computeBotActionDelayMs(room, false);
  assert.equal(steadyDelay, 1350);
});

test('computeMoveAnimationTiming calculates two-leg Chance pause + backward step timings accurately', () => {
  const twoLeg = computeMoveAnimationTiming({
    id: 'm_via',
    playerId: 'p1',
    from: 4,
    viaTileIndex: 7,
    to: 4,
    cardPauseMs: 1400,
    leg2Backward: true,
    dice: [1, 2],
    isDouble: false,
    passedGo: false,
    isTeleport: false,
    timestamp: Date.now(),
  });
  assert.equal(twoLeg.hasViaLeg, true);
  assert.equal(twoLeg.leg1Steps, 3);
  assert.equal(twoLeg.leg1EndMs, 540 + 3 * 112);
  assert.equal(twoLeg.cardPauseMs, 1400);
  assert.equal(twoLeg.leg2Steps, 3);
  assert.equal(twoLeg.leg2Backward, true);
  assert.equal(twoLeg.landingMs, 540 + 3 * 112 + 1400 + 3 * 112);
});

test('all configured real sound samples exist on disk as valid non-empty MP3 files', () => {
  for (const [key, urlPath] of Object.entries(SOUND_SAMPLE_URLS)) {
    const absPath = path.resolve(process.cwd(), 'public', urlPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(absPath), `Missing sound asset for ${key}: ${absPath}`);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size > 1500, `Sound asset ${key} looks too small (${stat.size} bytes)`);
  }
});

test('planTransitionSoundEvents orders Dice Bet win/loss as dice_roll -> payout -> cash_register', () => {
  const room = createRoom('DBET', 'p1', 'Игрок', 'corp_world_cis');
  addBotToRoom(room, 'p1');
  startGame(room, 'p1', IDENTITY_SHUFFLE_RNG);
  room.players[0].position = 20;
  room.turnPhase = 'awaiting_dice_bet';
  const prevWin = cloneRoom(room);

  playDiceBet(room, 'p1', [1, 2, 3], { die: () => 2, pick: () => 0 });
  const winDeltas = room.recentDeltas.filter(
    (d) => !prevWin.recentDeltas.some((pd) => pd.id === d.id)
  );
  const winPlan = planTransitionSoundEvents(prevWin, room, 'p1', winDeltas, null);
  assert.deepEqual(
    winPlan.cues.map((c) => c.cue),
    ['dice_roll', 'money_receive', 'cash_register']
  );

  room.turnPhase = 'awaiting_dice_bet';
  const prevLoss = cloneRoom(room);
  playDiceBet(room, 'p1', [1], { die: () => 6, pick: () => 0 });
  const lossDeltas = room.recentDeltas.filter(
    (d) => !prevLoss.recentDeltas.some((pd) => pd.id === d.id)
  );
  const lossPlan = planTransitionSoundEvents(prevLoss, room, 'p1', lossDeltas, null);
  assert.deepEqual(
    lossPlan.cues.map((c) => c.cue),
    ['dice_roll', 'money_pay', 'cash_register']
  );
});

test('3-state sound mode cycles all -> turn_only -> muted -> all and filters cues accurately', () => {
  assert.equal(nextSoundMode('all'), 'turn_only');
  assert.equal(nextSoundMode('turn_only'), 'muted');
  assert.equal(nextSoundMode('muted'), 'all');

  // 'all' allows everything
  assert.equal(shouldPlaySoundCue('all', 'turn_start'), true);
  assert.equal(shouldPlaySoundCue('all', 'dice_roll'), true);
  assert.equal(shouldPlaySoundCue('all', 'money_pay'), true);
  assert.equal(shouldPlaySoundCue('all', 'chat_public'), true);

  // 'turn_only' plays ONLY the player's turn start notification
  assert.equal(shouldPlaySoundCue('turn_only', 'turn_start'), true);
  assert.equal(shouldPlaySoundCue('turn_only', 'dice_roll'), false);
  assert.equal(shouldPlaySoundCue('turn_only', 'pawn_step'), false);
  assert.equal(shouldPlaySoundCue('turn_only', 'money_pay'), false);
  assert.equal(shouldPlaySoundCue('turn_only', 'cash_register'), false);
  assert.equal(shouldPlaySoundCue('turn_only', 'chat_public'), false);
  assert.equal(shouldPlaySoundCue('turn_only', 'chat_private'), false);
  assert.equal(shouldPlaySoundCue('turn_only', 'error'), false);

  // 'muted' blocks everything including turn_start
  assert.equal(shouldPlaySoundCue('muted', 'turn_start'), false);
  assert.equal(shouldPlaySoundCue('muted', 'dice_roll'), false);
});



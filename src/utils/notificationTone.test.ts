import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveCardNotificationStyle,
  resolveDiceBetNotificationStyle,
  resolveRentNotificationStyle,
} from './notificationTone';

test('resolveRentNotificationStyle returns red for payer, green for receiver, grey for observer', () => {
  const rent = {
    id: 'r1',
    tileIndex: 9,
    payerId: 'p1',
    ownerId: 'p2',
    amount: 120,
    timestamp: 1000,
  };

  const payerStyle = resolveRentNotificationStyle(rent, 'p1');
  assert.equal(payerStyle.tone, 'loss');
  assert.equal(payerStyle.signedAmount, -120);

  const ownerStyle = resolveRentNotificationStyle(rent, 'p2');
  assert.equal(ownerStyle.tone, 'gain');
  assert.equal(ownerStyle.signedAmount, 120);

  const observerStyle = resolveRentNotificationStyle(rent, 'p3');
  assert.equal(observerStyle.tone, 'other');
});

test('resolveCardNotificationStyle reflects viewer gains, losses, and opponent neutral events', () => {
  const now = 5000;
  const fineCard = {
    id: 'c1',
    deck: 'chance' as const,
    type: 'money' as const,
    amount: -50,
    title: 'Штраф регулятора',
    description: 'Выплата штрафа $50',
    drawnByPlayerId: 'p1',
    drawnAt: now,
  };
  const fineDelta = [
    { id: 'd1', playerId: 'p1', amount: -50, reason: 'Штраф регулятора', timestamp: now },
  ];

  // Drawer sees red loss border
  assert.equal(resolveCardNotificationStyle(fineCard, 'p1', fineDelta).tone, 'loss');
  // Opponent who didn't lose money sees neutral grey border
  assert.equal(resolveCardNotificationStyle(fineCard, 'p2', fineDelta).tone, 'other');

  // Opponent draws pay_all -> viewer receives $50 -> viewer sees green gain border!
  const payAllCard = {
    id: 'c2',
    deck: 'chance' as const,
    type: 'pay_all' as const,
    amount: 50,
    title: 'Дивиденды партнёрам',
    description: 'Выплатите по $50 каждому',
    drawnByPlayerId: 'p2',
    drawnAt: now,
  };
  const payAllDeltas = [
    { id: 'd2', playerId: 'p2', amount: -50, reason: 'Дивиденды партнёрам', timestamp: now },
    { id: 'd3', playerId: 'p1', amount: 50, reason: 'Дивиденды партнёрам', timestamp: now },
  ];
  const viewerReceive = resolveCardNotificationStyle(payAllCard, 'p1', payAllDeltas);
  assert.equal(viewerReceive.tone, 'gain');
  assert.equal(viewerReceive.signedAmount, 50);

  // Opponent draws collect_all -> viewer pays $50 -> viewer sees red loss border!
  const collectAllCard = {
    id: 'c3',
    deck: 'chest' as const,
    type: 'collect_all' as const,
    amount: 50,
    title: 'Взнос на саммит',
    description: 'Соберите по $50 с каждого',
    drawnByPlayerId: 'p2',
    drawnAt: now,
  };
  const collectAllDeltas = [
    { id: 'd4', playerId: 'p1', amount: -50, reason: 'Взнос на саммит', timestamp: now },
    { id: 'd5', playerId: 'p2', amount: 50, reason: 'Взнос на саммит', timestamp: now },
  ];
  const viewerLoss = resolveCardNotificationStyle(collectAllCard, 'p1', collectAllDeltas);
  assert.equal(viewerLoss.tone, 'loss');
  assert.equal(viewerLoss.signedAmount, -50);
});

test('resolveDiceBetNotificationStyle returns green on viewer win, red on viewer loss, grey for observer', () => {
  const winRes = {
    id: 'db1',
    playerId: 'p1',
    picks: [2, 5],
    rolled: 5,
    won: true,
    delta: 350,
    timestamp: 1000,
  };
  assert.equal(resolveDiceBetNotificationStyle(winRes, 'p1').tone, 'gain');
  assert.equal(resolveDiceBetNotificationStyle(winRes, 'p2').tone, 'other');

  const lossRes = {
    id: 'db2',
    playerId: 'p1',
    picks: [1, 2, 3],
    rolled: 6,
    won: false,
    delta: -100,
    timestamp: 2000,
  };
  assert.equal(resolveDiceBetNotificationStyle(lossRes, 'p1').tone, 'loss');
  assert.equal(resolveDiceBetNotificationStyle(lossRes, 'p2').tone, 'other');
});


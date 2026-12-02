import test from 'node:test';
import assert from 'node:assert/strict';
import { getCardCatalog } from '../shared/boardData';
import { buildBackdropColumns } from './backdropColumns';

test('buildBackdropColumns partitions 21 SSS cards so every 3 consecutive columns share zero cards', () => {
  const sssCards = getCardCatalog().filter((card) => card.tier === 'SSS');
  assert.equal(sssCards.length, 21);

  const columns = buildBackdropColumns(sssCards, 6, 7);
  assert.equal(columns.length, 6);

  // 1. Every column has exactly 7 unique cards
  for (let c = 0; c < columns.length; c++) {
    assert.equal(columns[c].length, 7);
    const uniqueIds = new Set(columns[c].map((card) => card.brandId));
    assert.equal(uniqueIds.size, 7, `Column ${c} must contain 7 unique cards`);
  }

  // 2. Every window of 3 consecutive columns contains all 21 unique SSS cards (0 repeats!)
  for (let start = 0; start <= columns.length - 3; start++) {
    const windowIds = new Set([
      ...columns[start].map((c) => c.brandId),
      ...columns[start + 1].map((c) => c.brandId),
      ...columns[start + 2].map((c) => c.brandId),
    ]);
    assert.equal(
      windowIds.size,
      21,
      `Columns ${start}..${start + 2} must contain all 21 unique SSS cards with zero overlap, got ${windowIds.size}`
    );
  }

  // 3. Every SSS card appears exactly twice across the entire 6-column backdrop
  const counts = new Map<string, number>();
  for (const card of sssCards) counts.set(card.brandId, 0);
  for (const col of columns) {
    for (const card of col) {
      counts.set(card.brandId, (counts.get(card.brandId) ?? 0) + 1);
    }
  }
  for (const [brandId, count] of counts.entries()) {
    assert.equal(count, 2, `Card ${brandId} should appear exactly twice across 6 columns, got ${count}`);
  }

  // 4. Columns 3 apart do not mirror each other in the same row order
  for (let c = 0; c < 3; c++) {
    const orderA = columns[c].map((x) => x.brandId).join(',');
    const orderB = columns[c + 3].map((x) => x.brandId).join(',');
    assert.notEqual(orderA, orderB, `Columns ${c} and ${c + 3} must not mirror the same order`);
  }

  // 5. No two consecutive cards (including wrap-around) in any column share the same group color
  for (let c = 0; c < columns.length; c++) {
    const col = columns[c];
    for (let i = 0; i < col.length; i++) {
      const next = col[(i + 1) % col.length];
      assert.notEqual(
        col[i].group,
        next.group,
        `Column ${c} has consecutive same-group cards: ${col[i].name} -> ${next.name} (${col[i].group})`
      );
    }
  }
});

test('buildBackdropColumns handles empty and small inputs gracefully', () => {
  assert.deepEqual(buildBackdropColumns([], 6, 7), [[], [], [], [], [], []]);
  const tiny = [
    { brandId: 'a', group: 'indigo' },
    { brandId: 'b', group: 'amber' },
    { brandId: 'c', group: 'red' },
  ];
  const cols = buildBackdropColumns(tiny, 3, 2);
  assert.equal(cols.length, 3);
  for (const col of cols) {
    assert.equal(col.length, 2);
    assert.equal(new Set(col.map((c) => c.brandId)).size, 2);
  }
});

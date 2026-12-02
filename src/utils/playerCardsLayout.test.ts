import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLeftSidebarBoardSlotPx,
  computeLeftSidebarWidthPx,
  computePlayerCardsLayout,
} from './playerCardsLayout';

test('portrait mobile keeps 2-3 players on top and splits 4, 5, 6 players neatly above and below the board', () => {
  const p2 = computePlayerCardsLayout(2, 390, 844, false);
  assert.equal(p2.topCount, 2);
  assert.equal(p2.bottomCount, 0);
  assert.equal(p2.isSplitPortrait, false);
  assert.equal(p2.density, 'regular');

  const p3 = computePlayerCardsLayout(3, 390, 844, false);
  assert.equal(p3.topCount, 3);
  assert.equal(p3.bottomCount, 0);
  assert.equal(p3.isSplitPortrait, false);

  const p4 = computePlayerCardsLayout(4, 390, 844, false);
  assert.equal(p4.topCount, 2);
  assert.equal(p4.bottomCount, 2);
  assert.equal(p4.isSplitPortrait, true);
  assert.equal(p4.density, 'regular');

  const p5 = computePlayerCardsLayout(5, 390, 844, false);
  assert.equal(p5.topCount, 3);
  assert.equal(p5.bottomCount, 2);
  assert.equal(p5.isSplitPortrait, true);

  const p6 = computePlayerCardsLayout(6, 390, 844, false);
  assert.equal(p6.topCount, 3);
  assert.equal(p6.bottomCount, 3);
  assert.equal(p6.isSplitPortrait, true);
});

test('portrait mobile automatically shrinks card density on shorter screens so all cards and the board stay on screen', () => {
  // 360x600 with 6 players: 600 - 360 - 14 = 226px -> 113px per row -> compact
  const compact = computePlayerCardsLayout(6, 360, 600, false);
  assert.equal(compact.density, 'compact');
  assert.equal(compact.topCount, 3);
  assert.equal(compact.bottomCount, 3);

  // 375x540 with 6 players: very tight vertical budget -> tight
  const tight = computePlayerCardsLayout(6, 375, 540, false);
  assert.equal(tight.density, 'tight');
});

test('landscape mobile and desktop adapt sidebar columns and density so 6 players never overflow off screen', () => {
  // Desktop 1440x900 with 6 players fits in 1 regular column (6*122 + 30 = 762 <= 880)
  const desktop6 = computePlayerCardsLayout(6, 1440, 900, true);
  assert.equal(desktop6.sidebarColumns, 1);
  assert.equal(desktop6.density, 'regular');

  // Short laptop 1280x680 with 6 players compacts to 1 compact column (6*98 + 30 = 618 <= 660)
  const laptop6 = computePlayerCardsLayout(6, 1280, 680, true);
  assert.equal(laptop6.sidebarColumns, 1);
  assert.equal(laptop6.density, 'compact');

  // Landscape mobile 844x390 with 4 players fits in 1 tight column
  const landscape4 = computePlayerCardsLayout(4, 844, 390, true);
  assert.equal(landscape4.sidebarColumns, 1);
  assert.equal(landscape4.density, 'tight');

  // Landscape mobile 844x390 with 6 players switches to 2 columns so all 6 fit on screen
  const landscape6 = computePlayerCardsLayout(6, 844, 390, true);
  assert.equal(landscape6.sidebarColumns, 2);
  assert.equal(landscape6.density, 'compact');
});

test('left-sidebar board slot keeps cards flush next to board without clipping on desktop and landscape mobile', () => {
  const desktopW = computeLeftSidebarWidthPx(1, false);
  const desktopSlot = computeLeftSidebarBoardSlotPx(1440, 900, desktopW, false);
  assert.equal(desktopSlot, 880);
  assert.ok(desktopW + 12 + desktopSlot + 20 <= 1440);

  // Tight square desktop (900x900) shrinks board slot cleanly so sidebar + board fit inside 900px
  const squareSlot = computeLeftSidebarBoardSlotPx(900, 900, desktopW, false);
  assert.ok(desktopW + 12 + squareSlot + 20 <= 900);
  assert.equal(squareSlot, 762);

  // Landscape mobile 844x390 with 2-col 6-player sidebar preserves full 382px board next to sidebar
  const landscape2W = computeLeftSidebarWidthPx(2, true);
  const landscapeSlot = computeLeftSidebarBoardSlotPx(844, 390, landscape2W, true);
  assert.equal(landscapeSlot, 382);
  assert.ok(landscape2W + 6 + landscapeSlot + 8 <= 844);
});

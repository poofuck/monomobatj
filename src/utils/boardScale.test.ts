import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_BASE_SIZE, computeBoardScaleMetrics } from './boardScale';

test('computeBoardScaleMetrics produces identical proportional ratios across desktop, portrait mobile, and landscape mobile', () => {
  const desktop = computeBoardScaleMetrics(1304, 880);
  const portrait = computeBoardScaleMetrics(390, 720);
  const landscape = computeBoardScaleMetrics(746, 382);

  assert.equal(desktop.boardSizePx, 880);
  assert.equal(portrait.boardSizePx, 390);
  assert.equal(landscape.boardSizePx, 382);

  assert.equal(desktop.isCompactCenter, false);
  assert.equal(portrait.isCompactCenter, true);
  assert.equal(landscape.isCompactCenter, true);

  // Center court ratio must remain virtually identical across all 3 layouts
  const desktopRatio = desktop.centerCourtSizePx / desktop.boardSizePx;
  const portraitRatio = portrait.centerCourtSizePx / portrait.boardSizePx;
  const landscapeRatio = landscape.centerCourtSizePx / landscape.boardSizePx;

  assert.ok(Math.abs(desktopRatio - portraitRatio) < 0.015);
  assert.ok(Math.abs(desktopRatio - landscapeRatio) < 0.015);

  // Uniform scale matches boardSizePx / BOARD_BASE_SIZE
  assert.equal(desktop.scale, 880 / BOARD_BASE_SIZE);
  assert.equal(portrait.scale, 390 / BOARD_BASE_SIZE);
  assert.equal(landscape.scale, 382 / BOARD_BASE_SIZE);

  // Native-DPI pixel metrics stay cleanly inside the white card interior on every viewport
  for (const m of [desktop, portrait, landscape]) {
    assert.ok(m.tileBarPx >= 13 && m.tileBarPx < m.cornerTrackPx);
    assert.ok(m.brandBoxWidthPx <= m.cornerTrackPx - m.tileBarPx);
    assert.ok(m.brandBoxHeightPx <= m.unitTrackPx);
    assert.ok(m.brandLogoPx + m.brandGapPx + m.brandNameFontPx <= m.brandBoxHeightPx + 1);
    assert.ok(m.longPriceFontPx <= m.priceFontPx);
    assert.ok(m.tokenIdlePx <= m.tokenActivePx && m.tokenActivePx <= m.tokenBoxPx);
  }
});

test('computeBoardScaleMetrics guards tiny or non-finite dimensions safely', () => {
  const tiny = computeBoardScaleMetrics(100, 120);
  assert.equal(tiny.boardSizePx, 240);
  assert.ok(tiny.centerCourtSizePx >= 120);

  const fallback = computeBoardScaleMetrics(Number.NaN, Number.POSITIVE_INFINITY);
  assert.equal(fallback.boardSizePx, BOARD_BASE_SIZE);
});

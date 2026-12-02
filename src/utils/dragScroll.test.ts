import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DRAG_SCROLL_THRESHOLD_PX,
  computeNextDragScrollLeft,
  hasHorizontalOverflow,
  isDragScrollActivated,
} from './dragScroll';

test('hasHorizontalOverflow detects true horizontal overflow with 1px tolerance', () => {
  assert.equal(hasHorizontalOverflow(390, 390), false);
  assert.equal(hasHorizontalOverflow(391, 390), false);
  assert.equal(hasHorizontalOverflow(392, 390), true);
  assert.equal(hasHorizontalOverflow(620, 390), true);
});

test('isDragScrollActivated distinguishes taps from horizontal drags', () => {
  assert.equal(isDragScrollActivated(100, 100), false);
  assert.equal(isDragScrollActivated(100, 104), false);
  assert.equal(isDragScrollActivated(100, 96), false);
  assert.equal(isDragScrollActivated(100, 100 + DRAG_SCROLL_THRESHOLD_PX), true);
  assert.equal(isDragScrollActivated(100, 100 - DRAG_SCROLL_THRESHOLD_PX), true);
});

test('computeNextDragScrollLeft pans naturally and clamps within [0, maxScrollLeft]', () => {
  // Dragging finger/mouse left (currentX < startX) scrolls content right (increases scrollLeft)
  assert.equal(computeNextDragScrollLeft(0, 200, 140, 300), 60);
  // Dragging right (currentX > startX) scrolls back toward 0 and clamps at 0
  assert.equal(computeNextDragScrollLeft(40, 200, 280, 300), 0);
  // Dragging far left clamps at maxScrollLeft
  assert.equal(computeNextDragScrollLeft(250, 200, 100, 300), 300);
  // Negative maxScrollLeft safely clamps to 0
  assert.equal(computeNextDragScrollLeft(10, 100, 50, -5), 0);
});

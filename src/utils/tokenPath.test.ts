import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTokenPathTileIndices,
  buildTokenPathWaypoints,
  computeTokenGlideLift,
  easeTokenGlide,
  samplePolylineAtProgress,
} from './tokenPath';

test('buildTokenPathTileIndices wraps cleanly forward and backward around the 40-tile board', () => {
  assert.deepEqual(buildTokenPathTileIndices(38, 4, false), [38, 39, 0, 1, 2]);
  assert.deepEqual(buildTokenPathTileIndices(1, 3, true), [1, 0, 39, 38]);
  assert.deepEqual(buildTokenPathTileIndices(7, 0, false), [7]);
});

test('easeTokenGlide is strictly monotonic with steady mid-cruise velocity and zero intermediate pauses', () => {
  assert.equal(easeTokenGlide(0), 0);
  assert.ok(Math.abs(easeTokenGlide(1) - 1) < 1e-9);

  // Monotonicity and non-zero speed everywhere strictly inside (0, 1)
  let prev = 0;
  for (let i = 1; i <= 100; i += 1) {
    const val = easeTokenGlide(i / 100);
    assert.ok(val > prev, `Expected strictly increasing easing at step ${i}`);
    prev = val;
  }

  // Constant cruise speed across intermediate tiles [0.20 .. 0.65]
  const dt = 0.05;
  const v1 = (easeTokenGlide(0.25) - easeTokenGlide(0.2)) / dt;
  const v2 = (easeTokenGlide(0.45) - easeTokenGlide(0.4)) / dt;
  const v3 = (easeTokenGlide(0.65) - easeTokenGlide(0.6)) / dt;
  assert.ok(Math.abs(v1 - v2) < 1e-6);
  assert.ok(Math.abs(v2 - v3) < 1e-6);

  // Smooth deceleration only at the end
  const vEnd = (easeTokenGlide(1.0) - easeTokenGlide(0.95)) / dt;
  assert.ok(vEnd < v3 * 0.25);
});

test('samplePolylineAtProgress glides smoothly around a board corner without skipping or stopping early', () => {
  // Move from tile 8 -> 12 (turns right around corner tile 10)
  const waypoints = buildTokenPathWaypoints(8, 4, false, 880, 32);
  assert.equal(waypoints.length, 5);

  const start = samplePolylineAtProgress(waypoints, 0);
  const mid = samplePolylineAtProgress(waypoints, 0.5);
  const end = samplePolylineAtProgress(waypoints, 1);

  assert.deepEqual(start, waypoints[0]);
  assert.deepEqual(end, waypoints[4]);

  // Midpoint stays near the top-right perimeter near corner tile 10, never cutting diagonally across the center
  assert.ok(mid.x > 650, `Expected corner turn on right side, got x=${mid.x}`);
  assert.ok(mid.y < 250, `Expected corner turn near top-right, got y=${mid.y}`);
});

test('computeTokenGlideLift elevates cleanly during cruise and settles to rest at start and end', () => {
  const start = computeTokenGlideLift(0);
  const cruise = computeTokenGlideLift(0.5);
  const end = computeTokenGlideLift(1);

  assert.equal(start.scale, 1);
  assert.equal(start.liftYRatio, 0);
  assert.ok(cruise.scale > 1.05);
  assert.ok(cruise.liftYRatio < -0.1);
  assert.ok(Math.abs(end.scale - 1) < 1e-9);
  assert.ok(Math.abs(end.liftYRatio) < 1e-9);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveViewportLayout } from './viewportLayout';

test('resolves standard desktop viewports to desktop with left sidebar', () => {
  const layout = resolveViewportLayout(1440, 900);
  assert.equal(layout.mode, 'desktop');
  assert.equal(layout.isCompact, false);
  assert.equal(layout.isSidebarLeft, true);
  assert.equal(layout.isPortraitCompact, false);
  assert.equal(layout.isLandscapeCompact, false);
});

test('resolves portrait phones and tablets to portrait_compact with top rail', () => {
  for (const [w, h] of [
    [390, 844],
    [375, 667],
    [360, 740],
    [768, 1024],
    [800, 800],
  ]) {
    const layout = resolveViewportLayout(w, h);
    assert.equal(layout.mode, 'portrait_compact', `expected portrait_compact for ${w}x${h}`);
    assert.equal(layout.isCompact, true);
    assert.equal(layout.isPortraitCompact, true);
    assert.equal(layout.isSidebarLeft, false);
  }
});

test('resolves landscape phones and short viewports to landscape_compact with left sidebar', () => {
  for (const [w, h] of [
    [844, 390],
    [667, 375],
    [932, 430],
    [1180, 500],
  ]) {
    const layout = resolveViewportLayout(w, h);
    assert.equal(layout.mode, 'landscape_compact', `expected landscape_compact for ${w}x${h}`);
    assert.equal(layout.isCompact, true);
    assert.equal(layout.isLandscapeCompact, true);
    assert.equal(layout.isSidebarLeft, true);
  }
});

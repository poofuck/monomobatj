import test from 'node:test';
import assert from 'node:assert/strict';
import { getDarkerTokenBorderColor, getPlayerTokenLetters } from './playerToken';
import {
  DEFAULT_DICE_SKIN,
  DICE_SKINS,
  getDiceSkinSpec,
  isValidDiceSkin,
} from './diceSkin';
import {
  DEFAULT_PLAYER_NAME,
  PLAYER_NAME_STORAGE_KEY,
  loadSavedPlayerName,
  sanitizePlayerName,
  savePlayerName,
} from './playerNameStorage';

test('getPlayerTokenLetters returns first 2 lowercase letters across Russian, Latin, spaces, and symbols', () => {
  assert.equal(getPlayerTokenLetters('Игрок'), 'иг');
  assert.equal(getPlayerTokenLetters('Арман'), 'ар');
  assert.equal(getPlayerTokenLetters('  Алиса  '), 'ал');
  assert.equal(getPlayerTokenLetters('MAXIM'), 'ma');
  assert.equal(getPlayerTokenLetters('A'), 'a');
  assert.equal(getPlayerTokenLetters('__Дмитрий'), 'дм');
  assert.equal(getPlayerTokenLetters('   '), 'иг');
  assert.equal(getPlayerTokenLetters(undefined), 'иг');
});

test('getDarkerTokenBorderColor shifts player hex colors darker and safely handles shorthand or invalid inputs', () => {
  const darkerBlue = getDarkerTokenBorderColor('#4B74C4');
  assert.match(darkerBlue, /^#[0-9a-f]{6}$/);
  assert.notEqual(darkerBlue.toLowerCase(), '#4b74c4');
  assert.equal(darkerBlue, '#304a7d');

  // 3-digit hex expansion
  assert.equal(getDarkerTokenBorderColor('#fff', 0.5), '#808080');

  // Invalid fallback
  assert.equal(getDarkerTokenBorderColor('not-a-hex'), '#1E293B');
});

test('dice skins define 5 visually distinct skins (base + 4 extras) with valid specs and safe fallback', () => {
  assert.equal(DICE_SKINS.length, 5);
  const ids = new Set(DICE_SKINS.map((s) => s.id));
  assert.equal(ids.size, 5);
  assert.ok(ids.has('classic'));
  assert.ok(ids.has('obsidian'));
  assert.ok(ids.has('ruby'));
  assert.ok(ids.has('brass'));
  assert.ok(ids.has('emerald'));

  const backgrounds = new Set(DICE_SKINS.map((s) => s.faceBackground));
  assert.equal(backgrounds.size, 5);

  for (const skin of DICE_SKINS) {
    assert.equal(isValidDiceSkin(skin.id), true);
    assert.equal(getDiceSkinSpec(skin.id).id, skin.id);
    assert.ok(skin.label.length > 0);
  }

  assert.equal(isValidDiceSkin('unknown'), false);
  assert.equal(getDiceSkinSpec(undefined).id, DEFAULT_DICE_SKIN);
});

test('playerNameStorage remembers saved nickname across sessions and ignores blank inputs', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  assert.equal(loadSavedPlayerName(mockStorage), DEFAULT_PLAYER_NAME);

  assert.equal(savePlayerName('  Нуржахон  ', mockStorage), 'Нуржахон');
  assert.equal(store.get(PLAYER_NAME_STORAGE_KEY), 'Нуржахон');
  assert.equal(loadSavedPlayerName(mockStorage), 'Нуржахон');

  // Blank input does not erase previously remembered nickname
  assert.equal(savePlayerName('   ', mockStorage), '');
  assert.equal(loadSavedPlayerName(mockStorage), 'Нуржахон');

  // Long names are truncated to 18 chars cleanly
  assert.equal(sanitizePlayerName('ОченьДлинноеИмяИгрока12345').length, 18);
});

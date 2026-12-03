import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInviteLink,
  parseInviteRoomCode,
  stripInviteRoomParam,
} from './inviteLink';

test('parseInviteRoomCode extracts valid alphanumeric room codes', () => {
  assert.equal(parseInviteRoomCode('?room=ab12'), 'AB12');
  assert.equal(parseInviteRoomCode('room=xy99&foo=1'), 'XY99');
  assert.equal(parseInviteRoomCode('?foo=bar&room=%20k7m4%20'), 'K7M4');
  assert.equal(parseInviteRoomCode('?room=ab'), null);
  assert.equal(parseInviteRoomCode('?other=ABCD'), null);
  assert.equal(parseInviteRoomCode(''), null);
});

test('buildInviteLink formats normalized origin and room code', () => {
  assert.equal(
    buildInviteLink('https://monopoly.example.com/', 'ab34'),
    'https://monopoly.example.com/?room=AB34'
  );
  assert.equal(
    buildInviteLink('http://localhost:3000', '  zx90  '),
    'http://localhost:3000/?room=ZX90'
  );
});

test('stripInviteRoomParam removes only the room query parameter', () => {
  assert.equal(stripInviteRoomParam('/', '?room=ABCD'), '/');
  assert.equal(stripInviteRoomParam('/', '?room=ABCD&lang=ru', '#top'), '/?lang=ru#top');
  assert.equal(stripInviteRoomParam('/play', '?lang=ru'), '/play?lang=ru');
});

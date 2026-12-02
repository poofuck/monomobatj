import test from 'node:test';
import assert from 'node:assert/strict';
import { splitTextWithPlayerMentions } from './chatFormatting';

test('splitTextWithPlayerMentions highlights Cyrillic and Latin nicknames with player colors without matching substrings', () => {
  const players = [
    { name: 'Игрок', color: '#3D9473' },
    { name: 'Игрок 2', color: '#4B74C4' },
    { name: 'Арман', color: '#9D68BF' },
    { name: 'Иг', color: '#C95B5B' },
  ];

  // Longer name wins over shorter prefix; "Иг" does not match inside "Игрок"
  const segs1 = splitTextWithPlayerMentions(
    'Игрок 2 перевёл $500 игроку Арман. Игрок доволен.',
    players
  );
  assert.deepEqual(segs1, [
    { text: 'Игрок 2', color: '#4B74C4' },
    { text: ' перевёл $500 игроку ' },
    { text: 'Арман', color: '#9D68BF' },
    { text: '. ' },
    { text: 'Игрок', color: '#3D9473' },
    { text: ' доволен.' },
  ]);

  // Empty players returns original text untouched
  assert.deepEqual(splitTextWithPlayerMentions('Партия началась!', []), [
    { text: 'Партия началась!' },
  ]);

  // Special regex characters in nickname are escaped safely
  const special = splitTextWithPlayerMentions('Победил [Pro]+1!', [
    { name: '[Pro]+1', color: '#C8803F' },
  ]);
  assert.deepEqual(special, [
    { text: 'Победил ' },
    { text: '[Pro]+1', color: '#C8803F' },
    { text: '!' },
  ]);
});

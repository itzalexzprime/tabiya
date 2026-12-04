const test = require('node:test');
const assert = require('node:assert');
const C = require('./load');

const replay = (line) => {
  const pos = C.fromFen(C.START_FEN);
  for (const token of line.moves.split(/\s+/)) C.makeMove(pos, C.sanToMove(pos, token));
  return pos;
};

test('every book line is legal', () => {
  for (const line of C.BOOK_LINES) assert.doesNotThrow(() => replay(line), line.name);
});

test('lines written as mate really end in mate', () => {
  const mates = C.BOOK_LINES.filter((l) => l.moves.endsWith('#'));
  assert.ok(mates.length >= 6);
  for (const line of mates) assert.strictEqual(C.gameStatus(replay(line)), 'checkmate', line.name);
});

test('the engine never chooses a move marked as a blunder', () => {
  const book = C.createBook();
  const pos = C.fromFen(C.START_FEN);
  for (const san of ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5']) C.makeMove(pos, C.sanToMove(pos, san));
  for (let i = 0; i < 200; i++) assert.notStrictEqual(C.moveToSan(pos, book.pick(pos, () => i / 200)), 'Nf6');
});

test('springs a known trap from the book', () => {
  const book = C.createBook();
  const pos = C.fromFen(C.START_FEN);
  for (const san of 'e4 e5 Bc4 Nc6 Qh5 Nf6'.split(' ')) C.makeMove(pos, C.sanToMove(pos, san));
  assert.strictEqual(C.moveToSan(pos, book.pick(pos, () => 0.5)), 'Qxf7#');
});

test('names the opening and returns nothing out of book', () => {
  const book = C.createBook();
  const pos = replay(C.BOOK_LINES.find((l) => l.name === 'Sicilian Defence: Najdorf'));
  assert.strictEqual(book.name(pos), 'Sicilian Defence: Najdorf');
  assert.strictEqual(book.pick(C.fromFen('8/8/8/4k3/8/8/4K3/8 w - - 0 1')), null);
});

test('names early positions even when trap lines pass through them', () => {
  const book = C.createBook();
  const pos = C.fromFen(C.START_FEN);
  const names = ['e4', 'c5'].map((san) => { C.makeMove(pos, C.sanToMove(pos, san)); return book.name(pos); });
  assert.deepStrictEqual(names, ["King's Pawn Opening", 'Sicilian Defence']);
});

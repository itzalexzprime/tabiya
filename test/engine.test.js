const test = require('node:test');
const assert = require('node:assert');
const C = require('./load');

const think = (fen, opts) => {
  const pos = C.fromFen(fen);
  const result = C.createSearcher().search(pos, { timeMs: 4000, ...opts });
  return { ...result, san: C.moveToSan(pos, result.move), fen: C.toFen(pos) };
};

test('SAN round-trips every legal move', () => {
  const pos = C.fromFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
  C.makeMove(pos, C.sanToMove(pos, 'c5'));
  for (const move of C.legalMoves(pos)) assert.strictEqual(C.sanToMove(pos, C.moveToSan(pos, move)), move);
});

// Mirror a FEN vertically and swap colours: the side to move should score the same.
const mirror = (fen) => {
  const [board, side, castling] = fen.split(' ');
  const swap = (s) => s.replace(/[a-z]/gi, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));
  const rights = castling === '-' ? '-' : swap(castling);
  return `${swap(board.split('/').reverse().join('/'))} ${side === 'w' ? 'b' : 'w'} ${rights} - 0 1`;
};

test('evaluation is colour symmetric', () => {
  for (const fen of [
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    'r1bq1rk1/pp2bppp/2n2n2/3p4/3P4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 1',
    '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
  ]) assert.strictEqual(C.evaluate(C.fromFen(fen)), C.evaluate(C.fromFen(mirror(fen))), fen);
});

test('finds mate in one', () => {
  assert.strictEqual(think('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1').san, 'Re8#');
});

test('finds mate in two', () => {
  const r = think('r2qkb1r/pp2nppp/3p4/2pNN1B1/2BnP3/3P4/PPP2PPP/R2bK2R w KQkq - 1 0');
  assert.strictEqual(r.san, 'Nf6+');
  assert.strictEqual(r.mate, 2);
});

test('finds a smothered mate in three plies or more', () => {
  const r = think('r6k/6pp/7N/8/2Q5/8/8/6K1 w - - 0 1');
  assert.ok(r.mate > 0, `expected a forced mate, got ${r.san} ${r.score}`);
});

test('takes a hanging queen', () => {
  assert.strictEqual(think('rnb1kbnr/pppp1ppp/8/4p1q1/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1').san, 'Nxg5');
});

test('promotes a runaway pawn', () => {
  assert.strictEqual(think('8/P7/8/8/8/6k1/8/6K1 w - - 0 1').san, 'a8=Q');
});

test('searching leaves the position untouched', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
  assert.strictEqual(think(fen, { timeMs: 200 }).fen, fen);
});

test('respects the time limit', () => {
  const started = Date.now();
  think(C.START_FEN, { timeMs: 500 });
  assert.ok(Date.now() - started < 900);
});

test('avoids stalemating when winning', () => {
  const pos = C.fromFen('7k/5K2/8/8/8/8/8/6Q1 w - - 0 1');
  C.makeMove(pos, C.createSearcher().search(pos, { timeMs: 1000 }).move);
  assert.notStrictEqual(C.gameStatus(pos), 'stalemate');
});

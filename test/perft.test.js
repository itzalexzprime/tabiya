const test = require('node:test');
const assert = require('node:assert');
const C = require('./load');

// Reference node counts for standard perft positions.
const CASES = [
  ['start', C.START_FEN, [20, 400, 8902, 197281, 4865609]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862, 4085603]],
  ['en passant pins', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
  ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]],
  ['position 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379, 2103487]],
];

for (const [name, fen, counts] of CASES) {
  test(`perft ${name}`, () => {
    const pos = C.fromFen(fen);
    counts.forEach((expected, i) => assert.strictEqual(C.perft(pos, i + 1), expected, `depth ${i + 1}`));
  });
}

test('make/unmake restores the position and hash', () => {
  const pos = C.fromFen(CASES[1][1]);
  const before = [C.toFen(pos), pos.lo, pos.hi];
  C.perft(pos, 3);
  assert.deepStrictEqual([C.toFen(pos), pos.lo, pos.hi], before);
});

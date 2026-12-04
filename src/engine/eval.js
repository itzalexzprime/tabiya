// Static evaluation: material, piece placement, mobility, pawn structure and
// king safety, blended between middlegame and endgame by remaining material.
(function (C) {
  const { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, BLACK } = C;
  const MG_VALUE = [0, 90, 325, 345, 490, 980, 0];
  const EG_VALUE = [0, 120, 305, 330, 540, 960, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];

  // Tables read like a board seen by White: first row is rank 8.
  const table = (text) => Int16Array.from(text.trim().split(/\s+/).map(Number));
  const MG = [null, table(`
      0   0   0   0   0   0   0   0
     60  60  60  60  60  60  60  60
     15  20  25  35  35  25  20  15
      5   5  12  28  28  12   5   5
      0   0   8  24  24   8   0   0
      4  -2  -6   4   4  -6  -2   4
      4   8   8 -20 -20   8   8   4
      0   0   0   0   0   0   0   0`), table(`
    -50 -40 -30 -30 -30 -30 -40 -50
    -40 -20   0   0   0   0 -20 -40
    -30   0  12  18  18  12   0 -30
    -30   5  18  24  24  18   5 -30
    -30   0  15  22  22  15   0 -30
    -30   5  12  15  15  12   5 -30
    -40 -20   0   5   5   0 -20 -40
    -50 -35 -30 -30 -30 -30 -35 -50`), table(`
    -20 -10 -10 -10 -10 -10 -10 -20
    -10   0   0   0   0   0   0 -10
    -10   0   8  10  10   8   0 -10
    -10   8   8  12  12   8   8 -10
    -10   0  14  12  12  14   0 -10
    -10  10  10  10  10  10  10 -10
    -10  14   0   2   2   0  14 -10
    -20 -10 -14 -10 -10 -14 -10 -20`), table(`
      0   0   0   0   0   0   0   0
     10  18  18  18  18  18  18  10
     -5   0   0   0   0   0   0  -5
     -5   0   0   0   0   0   0  -5
     -5   0   0   0   0   0   0  -5
     -5   0   0   0   0   0   0  -5
     -5   0   0   0   0   0   0  -5
     -4  -2   4  10  10   4  -2  -4`), table(`
    -20 -10 -10  -5  -5 -10 -10 -20
    -10   0   0   0   0   0   0 -10
    -10   0   5   5   5   5   0 -10
     -5   0   5   5   5   5   0  -5
     -2   0   5   5   5   5   0  -2
    -10   5   5   5   5   5   0 -10
    -10   0   5   0   0   0   0 -10
    -20 -10 -10   0  -5 -10 -10 -20`), table(`
    -50 -50 -50 -60 -60 -50 -50 -50
    -40 -45 -45 -55 -55 -45 -45 -40
    -35 -40 -40 -50 -50 -40 -40 -35
    -30 -35 -35 -45 -45 -35 -35 -30
    -25 -30 -30 -40 -40 -30 -30 -25
    -10 -20 -22 -30 -30 -22 -20 -10
     18  18  -5 -15 -15  -5  18  18
     20  32  12 -10   0   8  34  22`)];

  const EG_PAWN = table(`
      0   0   0   0   0   0   0   0
     80  80  80  80  80  80  80  80
     50  50  50  50  50  50  50  50
     28  28  28  28  28  28  28  28
     14  14  14  14  14  14  14  14
      6   6   6   6   6   6   6   6
      2   2   2   2   2   2   2   2
      0   0   0   0   0   0   0   0`);
  const EG_KING = table(`
    -50 -35 -25 -20 -20 -25 -35 -50
    -30 -10   0   5   5   0 -10 -30
    -25   0  20  28  28  20   0 -25
    -20   5  28  36  36  28   5 -20
    -20   0  28  36  36  28   0 -20
    -25  -5  18  25  25  18  -5 -25
    -30 -20   0   0   0   0 -20 -30
    -50 -35 -25 -25 -25 -25 -35 -50`);
  const EG = [null, EG_PAWN, MG[KNIGHT], MG[BISHOP], MG[ROOK], MG[QUEEN], EG_KING];

  const PASSED_MG = [0, 5, 8, 14, 28, 50, 80, 0];
  const PASSED_EG = [0, 12, 18, 34, 60, 100, 150, 0];
  const MOBILITY = [0, 0, 4, 4, 2, 1, 0];
  const MOBILITY_BASE = [0, 0, 4, 6, 7, 13, 0];
  const ATTACK_WEIGHT = [0, 0, 2, 2, 3, 5, 0];

  // Scratch buffers, reused on every call to avoid allocations in the search.
  const pieces = new Int32Array(64);
  const pawnCount = [new Int8Array(10), new Int8Array(10)];
  const rearPawn = [new Int8Array(10), new Int8Array(10)];

  // For each file keep the least advanced pawn, measured from its own side.
  function collect(pos) {
    let n = 0;
    for (let c = 0; c < 2; c++) { pawnCount[c].fill(0); rearPawn[c].fill(7); }
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = pos.board[sq];
      if (!p) continue;
      pieces[n++] = sq;
      if ((p & 7) !== PAWN) continue;
      const c = p >> 3, file = (sq & 7) + 1, rank = c ? 7 - (sq >> 4) : sq >> 4;
      pawnCount[c][file]++;
      if (rank < rearPawn[c][file]) rearPawn[c][file] = rank;
    }
    return n;
  }

  function pawnTerms(c, file, rank, out) {
    const own = pawnCount[c], foe = c ^ 1;
    if (own[file] > 1) { out.mg -= 8; out.eg -= 14; }
    if (!own[file - 1] && !own[file + 1]) { out.mg -= 12; out.eg -= 12; }
    // Passed: no enemy pawn ahead on this or a neighbouring file.
    for (let f = file - 1; f <= file + 1; f++) {
      if (pawnCount[foe][f] && 7 - rearPawn[foe][f] > rank) return;
    }
    out.mg += PASSED_MG[rank]; out.eg += PASSED_EG[rank];
  }

  function mobility(pos, sq, type, us, enemyKing, attack, out) {
    let count = 0, hits = 0;
    const dirs = C.DIRS[type];
    const slides = type !== KNIGHT;
    for (let i = 0; i < dirs.length; i++) {
      for (let to = sq + dirs[i]; !(to & 0x88); to += dirs[i]) {
        const target = pos.board[to];
        const nearKing = Math.abs((to & 7) - (enemyKing & 7)) <= 1 && Math.abs((to >> 4) - (enemyKing >> 4)) <= 1;
        if (nearKing) hits++;
        if (!target || (target & BLACK) !== us) count++;
        if (target || !slides) break;
      }
    }
    const score = (count - MOBILITY_BASE[type]) * MOBILITY[type];
    out.mg += score; out.eg += score;
    if (hits) { attack.units += ATTACK_WEIGHT[type] * hits; attack.pieces++; }
  }

  function rookFile(c, file, out) {
    if (pawnCount[c][file]) return;
    const open = !pawnCount[c ^ 1][file];
    out.mg += open ? 28 : 14; out.eg += open ? 10 : 6;
  }

  function pawnShield(pos, c) {
    const king = pos.kings[c], up = c ? -16 : 16, pawn = (c ? BLACK : 0) | PAWN;
    let score = 0;
    for (let d = -1; d <= 1; d++) {
      const one = king + up + d, two = one + up;
      if (one & 0x88) continue;
      if (pos.board[one] === pawn) score += 14;
      else if (!(two & 0x88) && pos.board[two] === pawn) score += 7;
      else score -= 12;
    }
    return score;
  }

  const sides = [{ mg: 0, eg: 0 }, { mg: 0, eg: 0 }];
  const attacks = [{ units: 0, pieces: 0 }, { units: 0, pieces: 0 }];

  // Score in centipawns from the point of view of the side to move.
  function evaluate(pos) {
    const n = collect(pos);
    let phase = 0;
    const bishops = [0, 0];
    for (let c = 0; c < 2; c++) { sides[c].mg = 0; sides[c].eg = 0; attacks[c].units = 0; attacks[c].pieces = 0; }
    for (let i = 0; i < n; i++) {
      const sq = pieces[i], p = pos.board[sq], type = p & 7, c = p >> 3;
      const file = sq & 7, rank = sq >> 4;
      const index = (c ? rank : 7 - rank) * 8 + file;
      const out = sides[c];
      out.mg += MG_VALUE[type] + MG[type][index];
      out.eg += EG_VALUE[type] + EG[type][index];
      phase += PHASE[type];
      if (type === PAWN) pawnTerms(c, file + 1, c ? 7 - rank : rank, out);
      else if (type !== KING) mobility(pos, sq, type, p & BLACK, pos.kings[c ^ 1], attacks[c], out);
      if (type === BISHOP) bishops[c]++;
      if (type === ROOK) rookFile(c, file + 1, out);
    }
    for (let c = 0; c < 2; c++) {
      if (bishops[c] >= 2) { sides[c].mg += 28; sides[c].eg += 50; }
      sides[c].mg += pawnShield(pos, c);
      const { units, pieces: attackers } = attacks[c];
      if (attackers >= 2) sides[c].mg += Math.min(400, (units * units) >> 1);
    }
    const p = Math.min(phase, 24);
    const mg = sides[0].mg - sides[1].mg, eg = sides[0].eg - sides[1].eg;
    let score = Math.trunc((mg * p + eg * (24 - p)) / 24);
    score += mopUp(pos, score, p);
    return (pos.side ? -score : score) + 10;
  }

  // With the enemy nearly bare, drive their king to the edge and bring ours up.
  function mopUp(pos, score, phase) {
    if (phase > 8 || Math.abs(score) < 300) return 0;
    const strong = score > 0 ? 0 : 1;
    const loser = pos.kings[strong ^ 1], winner = pos.kings[strong];
    const lf = loser & 7, lr = loser >> 4;
    const fromCentre = Math.max(3 - lf, lf - 4) + Math.max(3 - lr, lr - 4);
    const apart = Math.abs(lf - (winner & 7)) + Math.abs(lr - (winner >> 4));
    const bonus = fromCentre * 12 + (14 - apart) * 5;
    return strong ? -bonus : bonus;
  }

  Object.assign(C, { evaluate, PIECE_VALUE: MG_VALUE });
})(Chess);

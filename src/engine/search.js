// Iterative-deepening principal variation search with a transposition table,
// quiescence search, null-move pruning, late move reductions and move ordering
// by hash move, captures, killers and history.
(function (C) {
  const MATE = 30000, MATE_BOUND = 29000, INF = 32000, MAX_PLY = 96;
  const EXACT = 1, LOWER = 2, UPPER = 3;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function createTable(bits) {
    const size = 1 << bits;
    return {
      mask: size - 1,
      lo: new Int32Array(size), hi: new Int32Array(size), move: new Int32Array(size),
      score: new Int16Array(size), depth: new Int8Array(size), flag: new Uint8Array(size),
    };
  }

  function createSearcher({ tableBits = 20 } = {}) {
    const tt = createTable(tableBits);
    const killers = Array.from({ length: MAX_PLY }, () => [0, 0]);
    const history = new Int32Array(16 * 128);
    let pos, deadline, nodes, stopped, rootMove, noise;

    function checkTime() {
      if ((++nodes & 1023) === 0 && now() >= deadline) stopped = true;
    }

    function staticEval() {
      const score = C.evaluate(pos);
      // Weaker levels blur their judgement, repeatably for a given position.
      return noise ? score + (((pos.lo >>> 3) % (2 * noise + 1)) - noise) : score;
    }

    function orderScore(move, hashMove, ply) {
      if (move === hashMove) return 1e9;
      const from = C.fromSq(move), to = C.toSq(move);
      const victim = C.flagOf(move) === C.FLAG_EP ? C.PAWN : pos.board[to] & 7;
      const promo = C.promoOf(move);
      if (victim || promo) {
        const gain = C.PIECE_VALUE[victim] + C.PIECE_VALUE[promo];
        return (promo && promo !== C.QUEEN ? -1e6 : 1e8) + gain * 16 - (pos.board[from] & 7);
      }
      if (ply < MAX_PLY && move === killers[ply][0]) return 9e7;
      if (ply < MAX_PLY && move === killers[ply][1]) return 8e7;
      return history[pos.board[from] * 128 + to];
    }

    function ordered(moves, hashMove, ply) {
      const scores = moves.map((m) => orderScore(m, hashMove, ply));
      return moves.map((_, i) => i).sort((a, b) => scores[b] - scores[a]).map((i) => moves[i]);
    }

    // A capture that gives up more than it wins on a defended square.
    function losingCapture(move) {
      if (C.promoOf(move) || C.flagOf(move) === C.FLAG_EP) return false;
      const to = C.toSq(move);
      const attacker = C.PIECE_VALUE[pos.board[C.fromSq(move)] & 7];
      const victim = C.PIECE_VALUE[pos.board[to] & 7];
      return attacker > victim + 50 && C.attacked(pos, to, pos.side ^ C.BLACK);
    }

    function quiesce(alpha, beta, ply) {
      checkTime();
      if (stopped) return 0;
      const checked = C.inCheck(pos);
      let best = -INF;
      if (!checked) {
        best = staticEval();
        if (best >= beta || ply >= MAX_PLY) return best;
        if (best > alpha) alpha = best;
      } else if (ply >= MAX_PLY) return staticEval();
      let legal = 0;
      for (const move of ordered(C.genMoves(pos, !checked), 0, ply)) {
        if (!checked) {
          const victim = C.PIECE_VALUE[pos.board[C.toSq(move)] & 7];
          if (!C.promoOf(move) && best + victim + 180 < alpha) continue;
          if (losingCapture(move)) continue;
        }
        if (!C.makeMove(pos, move)) continue;
        legal++;
        const score = -quiesce(-beta, -alpha, ply + 1);
        C.unmakeMove(pos);
        if (score > best) best = score;
        if (score > alpha) alpha = score;
        if (alpha >= beta) break;
      }
      return checked && !legal ? -MATE + ply : best;
    }

    function probe(ply) {
      const i = pos.lo & tt.mask;
      if (!tt.flag[i] || tt.lo[i] !== pos.lo || tt.hi[i] !== pos.hi) return null;
      let score = tt.score[i];
      if (score > MATE_BOUND) score -= ply;
      else if (score < -MATE_BOUND) score += ply;
      return { score, depth: tt.depth[i], flag: tt.flag[i], move: tt.move[i] };
    }

    function store(depth, score, flag, move, ply) {
      const i = pos.lo & tt.mask;
      if (score > MATE_BOUND) score += ply;
      else if (score < -MATE_BOUND) score -= ply;
      tt.lo[i] = pos.lo; tt.hi[i] = pos.hi; tt.move[i] = move;
      tt.score[i] = score; tt.depth[i] = depth; tt.flag[i] = flag;
    }

    function rememberCutoff(move, depth, ply) {
      if (ply >= MAX_PLY) return;
      if (killers[ply][0] !== move) { killers[ply][1] = killers[ply][0]; killers[ply][0] = move; }
      const k = pos.board[C.fromSq(move)] * 128 + C.toSq(move);
      history[k] = Math.min(history[k] + depth * depth, 7e7);
    }

    const hasPieces = () => pos.board.some((p) => p && (p & 8) === pos.side && (p & 7) > C.PAWN && (p & 7) < C.KING);

    // Pruning that only applies away from the principal variation.
    function tryPrune(depth, beta, ply, canNull) {
      const evaluation = staticEval();
      if (depth <= 6 && evaluation - 90 * depth >= beta && Math.abs(beta) < MATE_BOUND) return evaluation;
      if (!canNull || depth < 3 || evaluation < beta || !hasPieces()) return null;
      C.makeNull(pos);
      const score = -negamax(depth - 3 - (depth >> 2), -beta, -beta + 1, ply + 1, false);
      C.unmakeNull(pos);
      return score >= beta && score < MATE_BOUND ? score : null;
    }

    function searchChild(depth, alpha, beta, ply, index, reduction) {
      if (index === 0) return -negamax(depth, -beta, -alpha, ply, true);
      let score = -negamax(depth - reduction, -alpha - 1, -alpha, ply, true);
      if (score > alpha && reduction) score = -negamax(depth, -alpha - 1, -alpha, ply, true);
      if (score > alpha && score < beta) score = -negamax(depth, -beta, -alpha, ply, true);
      return score;
    }

    function negamax(depth, alpha, beta, ply, canNull) {
      if (ply > 0 && (pos.halfmove >= 100 || C.repetitions(pos) > 0 || C.insufficientMaterial(pos))) return 0;
      const checked = C.inCheck(pos);
      if (checked && ply < MAX_PLY / 2) depth++;
      if (depth <= 0 || ply >= MAX_PLY) return quiesce(alpha, beta, ply);
      checkTime();
      if (stopped) return 0;

      const pvNode = beta - alpha > 1;
      const hit = probe(ply);
      if (hit && ply > 0 && !pvNode && hit.depth >= depth) {
        if (hit.flag === EXACT) return hit.score;
        if (hit.flag === LOWER && hit.score >= beta) return hit.score;
        if (hit.flag === UPPER && hit.score <= alpha) return hit.score;
      }
      if (!pvNode && !checked && ply > 0) {
        const pruned = tryPrune(depth, beta, ply, canNull);
        if (stopped) return 0;
        if (pruned !== null) return pruned;
      }

      const startAlpha = alpha;
      let best = -INF, bestMove = 0, legal = 0;
      for (const move of ordered(C.genMoves(pos), hit ? hit.move : ply === 0 ? rootMove : 0, ply)) {
        const quiet = !pos.board[C.toSq(move)] && !C.promoOf(move) && C.flagOf(move) !== C.FLAG_EP;
        if (!C.makeMove(pos, move)) continue;
        const gives = C.inCheck(pos);
        if (quiet && !gives && !checked && !pvNode && depth <= 3 && legal > 4 + depth * depth && best > -MATE_BOUND) {
          C.unmakeMove(pos);
          continue;
        }
        let reduction = 0;
        if (quiet && !gives && !checked && depth >= 3 && legal >= 3) {
          reduction = 1 + (legal >= 8 ? 1 : 0) + (depth >= 8 && legal >= 16 ? 1 : 0) - (pvNode ? 1 : 0);
        }
        const score = searchChild(depth - 1, alpha, beta, ply + 1, legal, reduction);
        C.unmakeMove(pos);
        legal++;
        if (stopped) return 0;
        if (score <= best) continue;
        best = score; bestMove = move;
        if (ply === 0) rootMove = move;
        if (score > alpha) alpha = score;
        if (alpha >= beta) {
          if (quiet) rememberCutoff(move, depth, ply);
          break;
        }
      }
      if (!legal) return checked ? -MATE + ply : 0;
      store(depth, best, best >= beta ? LOWER : best > startAlpha ? EXACT : UPPER, bestMove, ply);
      return best;
    }

    // Follow hash moves to recover the expected line of play.
    function principalVariation(limit) {
      const line = [];
      while (line.length < limit) {
        const hit = probe(0);
        if (!hit || !C.legalMoves(pos).includes(hit.move)) break;
        line.push({ move: hit.move, san: C.moveToSan(pos, hit.move) });
        C.makeMove(pos, hit.move);
        if (C.repetitions(pos) > 1) break;
      }
      for (let i = 0; i < line.length; i++) C.unmakeMove(pos);
      return line.map((step) => step.san);
    }

    function describe(score, depth, started) {
      const mate = Math.abs(score) > MATE_BOUND ? Math.sign(score) * Math.ceil((MATE - Math.abs(score)) / 2) : 0;
      const time = Math.round(now() - started);
      return { move: rootMove, score, mate, depth, nodes, time, pv: principalVariation(depth) };
    }

    // Narrow window around the last score, widened whenever it fails.
    function aspirate(depth, previous) {
      let delta = depth >= 5 ? 35 : INF;
      for (;;) {
        const alpha = Math.max(previous - delta, -INF), beta = Math.min(previous + delta, INF);
        const score = negamax(depth, alpha, beta, 0, false);
        if (stopped || (score > alpha && score < beta)) return score;
        delta *= 4;
      }
    }

    function search(position, { timeMs = 2000, maxDepth = 64, noise: blur = 0, onInfo } = {}) {
      pos = position;
      const legal = C.legalMoves(pos);
      if (!legal.length) return null;
      const started = now();
      deadline = started + timeMs;
      nodes = 0; stopped = false; noise = blur; rootMove = legal[0];
      history.fill(0);
      killers.forEach((k) => k.fill(0));
      if (blur) tt.flag.fill(0);
      let result = { move: legal[0], score: 0, mate: 0, depth: 0, nodes: 0, time: 0, pv: [] };
      for (let depth = 1; depth <= maxDepth; depth++) {
        const score = aspirate(depth, result.score);
        if (stopped) { result = { ...result, move: rootMove, nodes }; break; }
        result = describe(score, depth, started);
        if (onInfo) onInfo(result);
        const forced = result.mate && depth >= 2 * Math.abs(result.mate) + 2;
        if (forced || legal.length === 1 && depth >= 6 || now() - started > timeMs * 0.55) break;
      }
      return result;
    }

    return { search, clear: () => tt.flag.fill(0) };
  }

  Object.assign(C, { createSearcher, MATE_BOUND });
})(Chess);

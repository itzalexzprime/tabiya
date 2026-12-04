// Position, move generation and make/unmake on a 0x88 board.
// The position is mutated in place on purpose: the search visits millions of
// nodes per move and copying the board at each one would cost most of its depth.
var Chess = typeof Chess === 'undefined' ? {} : Chess;
(function (C) {
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const WHITE = 0, BLACK = 8;
  const FLAG_DOUBLE = 1, FLAG_EP = 2, FLAG_CASTLE = 3;
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const PIECE_CHARS = ' pnbrqk';

  const KNIGHT_DIRS = [14, 18, 31, 33, -14, -18, -31, -33];
  const BISHOP_DIRS = [15, 17, -15, -17];
  const ROOK_DIRS = [1, -1, 16, -16];
  const KING_DIRS = [...ROOK_DIRS, ...BISHOP_DIRS];
  const DIRS = [null, null, KNIGHT_DIRS, BISHOP_DIRS, ROOK_DIRS, KING_DIRS, KING_DIRS];

  const CASTLE_MASK = new Int32Array(128).fill(15);
  CASTLE_MASK[0] = 13; CASTLE_MASK[7] = 14; CASTLE_MASK[4] = 12;
  CASTLE_MASK[112] = 7; CASTLE_MASK[119] = 11; CASTLE_MASK[116] = 3;

  let seed = 0x9e3779b9;
  const random32 = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return seed | 0;
  };
  const keys = (n) => Int32Array.from({ length: n }, random32);
  const Z = {
    pieceLo: keys(16 * 128), pieceHi: keys(16 * 128),
    castleLo: keys(16), castleHi: keys(16),
    epLo: keys(128), epHi: keys(128),
    sideLo: random32(), sideHi: random32(),
  };

  const encode = (from, to, promo, flag) => from | (to << 7) | (promo << 14) | (flag << 17);
  const fromSq = (m) => m & 127;
  const toSq = (m) => (m >> 7) & 127;
  const promoOf = (m) => (m >> 14) & 7;
  const flagOf = (m) => m >> 17;
  const squareName = (sq) => 'abcdefgh'[sq & 7] + ((sq >> 4) + 1);
  const parseSquare = (s) => (s.charCodeAt(0) - 97) + (Number(s[1]) - 1) * 16;

  function put(pos, sq, piece) {
    pos.board[sq] = piece;
    const k = piece * 128 + sq;
    pos.lo ^= Z.pieceLo[k]; pos.hi ^= Z.pieceHi[k];
    if ((piece & 7) === KING) pos.kings[piece >> 3] = sq;
  }

  function lift(pos, sq) {
    const piece = pos.board[sq];
    pos.board[sq] = 0;
    const k = piece * 128 + sq;
    pos.lo ^= Z.pieceLo[k]; pos.hi ^= Z.pieceHi[k];
    return piece;
  }

  function toggleState(pos) {
    pos.lo ^= Z.castleLo[pos.castling]; pos.hi ^= Z.castleHi[pos.castling];
    if (pos.ep >= 0) { pos.lo ^= Z.epLo[pos.ep]; pos.hi ^= Z.epHi[pos.ep]; }
  }

  // An en passant square only counts when an enemy pawn stands ready to use it,
  // otherwise identical positions would hash differently and hide repetitions.
  function epIfCapturable(pos, epSq, capturer) {
    const behind = capturer === WHITE ? epSq - 16 : epSq + 16;
    const pawn = capturer | PAWN;
    const ready = [behind - 1, behind + 1].some((s) => !(s & 0x88) && pos.board[s] === pawn);
    return ready ? epSq : -1;
  }

  function fromFen(fen) {
    const [placement, side = 'w', castling = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/);
    const pos = {
      board: new Int8Array(128), kings: [-1, -1], side: side === 'w' ? WHITE : BLACK,
      castling: 0, ep: -1, halfmove: Number(half), fullmove: Number(full),
      lo: 0, hi: 0, history: [],
    };
    placement.split('/').forEach((row, i) => {
      let file = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') { file += Number(ch); continue; }
        const type = PIECE_CHARS.indexOf(ch.toLowerCase());
        if (type < 1 || file > 7) throw new Error(`Invalid FEN placement: ${fen}`);
        put(pos, (7 - i) * 16 + file, type | (ch === ch.toUpperCase() ? WHITE : BLACK));
        file += 1;
      }
    });
    if (pos.kings[0] < 0 || pos.kings[1] < 0) throw new Error(`FEN is missing a king: ${fen}`);
    [...'KQkq'].forEach((c, i) => { if (castling.includes(c)) pos.castling |= 1 << i; });
    if (ep !== '-') pos.ep = epIfCapturable(pos, parseSquare(ep), pos.side);
    toggleState(pos);
    if (pos.side === BLACK) { pos.lo ^= Z.sideLo; pos.hi ^= Z.sideHi; }
    return pos;
  }

  function toFen(pos) {
    const rows = [];
    for (let rank = 7; rank >= 0; rank--) {
      let row = '', empty = 0;
      for (let file = 0; file < 8; file++) {
        const piece = pos.board[rank * 16 + file];
        if (!piece) { empty++; continue; }
        const ch = PIECE_CHARS[piece & 7];
        row += (empty || '') + (piece & BLACK ? ch : ch.toUpperCase());
        empty = 0;
      }
      rows.push(row + (empty || ''));
    }
    const rights = [...'KQkq'].filter((_, i) => pos.castling & (1 << i)).join('') || '-';
    const ep = pos.ep >= 0 ? squareName(pos.ep) : '-';
    return `${rows.join('/')} ${pos.side ? 'b' : 'w'} ${rights} ${ep} ${pos.halfmove} ${pos.fullmove}`;
  }

  function attacked(pos, sq, by) {
    const b = pos.board;
    const pawnFrom = by === WHITE ? -16 : 16;
    for (const side of [-1, 1]) {
      const s = sq + pawnFrom + side;
      if (!(s & 0x88) && b[s] === (by | PAWN)) return true;
    }
    for (let i = 0; i < 8; i++) {
      const n = sq + KNIGHT_DIRS[i];
      if (!(n & 0x88) && b[n] === (by | KNIGHT)) return true;
      const k = sq + KING_DIRS[i];
      if (!(k & 0x88) && b[k] === (by | KING)) return true;
    }
    for (let i = 0; i < 8; i++) {
      const dir = KING_DIRS[i];
      const slider = i < 4 ? ROOK : BISHOP;
      for (let s = sq + dir; !(s & 0x88); s += dir) {
        const p = b[s];
        if (!p) continue;
        if (p === (by | slider) || p === (by | QUEEN)) return true;
        break;
      }
    }
    return false;
  }

  const inCheck = (pos) => attacked(pos, pos.kings[pos.side >> 3], pos.side ^ BLACK);

  function pushPawn(moves, from, to, flag) {
    const rank = to >> 4;
    if (rank !== 0 && rank !== 7) { moves.push(encode(from, to, 0, flag)); return; }
    for (let promo = QUEEN; promo >= KNIGHT; promo--) moves.push(encode(from, to, promo, flag));
  }

  function genPawn(pos, from, moves, noisyOnly) {
    const us = pos.side;
    const up = us === WHITE ? 16 : -16;
    const one = from + up;
    const promotes = (one >> 4) === 0 || (one >> 4) === 7;
    if (!pos.board[one] && (!noisyOnly || promotes)) {
      pushPawn(moves, from, one, 0);
      const startRank = us === WHITE ? 1 : 6;
      if ((from >> 4) === startRank && !pos.board[one + up]) moves.push(encode(from, one + up, 0, FLAG_DOUBLE));
    }
    for (let d = -1; d <= 1; d += 2) {
      const to = one + d;
      if (to & 0x88) continue;
      const target = pos.board[to];
      if (target && (target & BLACK) !== us) pushPawn(moves, from, to, 0);
      else if (to === pos.ep) moves.push(encode(from, to, 0, FLAG_EP));
    }
  }

  function genCastles(pos, moves) {
    const us = pos.side, them = us ^ BLACK;
    const home = us === WHITE ? 4 : 116;
    const rights = us === WHITE ? pos.castling : pos.castling >> 2;
    if (!(rights & 3) || pos.board[home] !== (us | KING) || attacked(pos, home, them)) return;
    const b = pos.board, rook = us | ROOK;
    if (rights & 1 && b[home + 3] === rook && !b[home + 1] && !b[home + 2] && !attacked(pos, home + 1, them)) {
      moves.push(encode(home, home + 2, 0, FLAG_CASTLE));
    }
    if (rights & 2 && b[home - 4] === rook && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(pos, home - 1, them)) {
      moves.push(encode(home, home - 2, 0, FLAG_CASTLE));
    }
  }

  // Pseudo-legal moves. makeMove rejects the ones that leave the king in check.
  function genMoves(pos, noisyOnly = false) {
    const moves = [];
    const us = pos.side, b = pos.board;
    for (let from = 0; from < 120; from++) {
      if (from & 0x88) { from += 7; continue; }
      const piece = b[from];
      if (!piece || (piece & BLACK) !== us) continue;
      const type = piece & 7;
      if (type === PAWN) { genPawn(pos, from, moves, noisyOnly); continue; }
      const dirs = DIRS[type];
      const slides = type === BISHOP || type === ROOK || type === QUEEN;
      for (let i = 0; i < dirs.length; i++) {
        for (let to = from + dirs[i]; !(to & 0x88); to += dirs[i]) {
          const target = b[to];
          if (!target) { if (!noisyOnly) moves.push(encode(from, to, 0, 0)); }
          else { if ((target & BLACK) !== us) moves.push(encode(from, to, 0, 0)); break; }
          if (!slides) break;
        }
      }
    }
    if (!noisyOnly) genCastles(pos, moves);
    return moves;
  }

  function moveRook(pos, kingTo, undo) {
    const short = (kingTo & 7) === 6;
    const corner = short ? kingTo + 1 : kingTo - 2;
    const inner = short ? kingTo - 1 : kingTo + 1;
    const [a, b] = undo ? [inner, corner] : [corner, inner];
    put(pos, b, lift(pos, a));
  }

  function makeMove(pos, move) {
    const from = fromSq(move), to = toSq(move), flag = flagOf(move);
    const us = pos.side;
    const capSq = flag === FLAG_EP ? to + (us === WHITE ? -16 : 16) : to;
    const state = {
      move, captured: pos.board[capSq], castling: pos.castling, ep: pos.ep,
      halfmove: pos.halfmove, lo: pos.lo, hi: pos.hi,
    };
    pos.history.push(state);
    toggleState(pos);
    if (state.captured) lift(pos, capSq);
    const piece = lift(pos, from);
    put(pos, to, promoOf(move) ? us | promoOf(move) : piece);
    if (flag === FLAG_CASTLE) moveRook(pos, to, false);
    pos.castling &= CASTLE_MASK[from] & CASTLE_MASK[to];
    pos.ep = flag === FLAG_DOUBLE ? epIfCapturable(pos, (from + to) >> 1, us ^ BLACK) : -1;
    pos.halfmove = state.captured || (piece & 7) === PAWN ? 0 : pos.halfmove + 1;
    if (us === BLACK) pos.fullmove++;
    pos.side = us ^ BLACK;
    toggleState(pos);
    pos.lo ^= Z.sideLo; pos.hi ^= Z.sideHi;
    if (attacked(pos, pos.kings[us >> 3], pos.side)) { unmakeMove(pos); return false; }
    return true;
  }

  function unmakeMove(pos) {
    const state = pos.history.pop();
    const { move } = state;
    const from = fromSq(move), to = toSq(move), flag = flagOf(move);
    pos.side ^= BLACK;
    const us = pos.side;
    if (us === BLACK) pos.fullmove--;
    if (flag === FLAG_CASTLE) moveRook(pos, to, true);
    const piece = lift(pos, to);
    put(pos, from, promoOf(move) ? us | PAWN : piece);
    if (state.captured) put(pos, flag === FLAG_EP ? to + (us === WHITE ? -16 : 16) : to, state.captured);
    pos.castling = state.castling; pos.ep = state.ep; pos.halfmove = state.halfmove;
    pos.lo = state.lo; pos.hi = state.hi;
  }

  function makeNull(pos) {
    pos.history.push({ move: 0, captured: 0, castling: pos.castling, ep: pos.ep, halfmove: pos.halfmove, lo: pos.lo, hi: pos.hi });
    toggleState(pos);
    pos.ep = -1;
    pos.halfmove = 0;
    pos.side ^= BLACK;
    toggleState(pos);
    pos.lo ^= Z.sideLo; pos.hi ^= Z.sideHi;
  }

  function unmakeNull(pos) {
    const state = pos.history.pop();
    pos.side ^= BLACK;
    pos.ep = state.ep; pos.halfmove = state.halfmove;
    pos.lo = state.lo; pos.hi = state.hi;
  }

  function legalMoves(pos) {
    return genMoves(pos).filter((m) => {
      if (!makeMove(pos, m)) return false;
      unmakeMove(pos);
      return true;
    });
  }

  // How many earlier positions since the last capture or pawn move match this one.
  function repetitions(pos) {
    const h = pos.history;
    let count = 0;
    const stop = Math.max(0, h.length - pos.halfmove);
    for (let i = h.length - 2; i >= stop; i -= 2) {
      if (h[i].lo === pos.lo && h[i].hi === pos.hi) count++;
    }
    return count;
  }

  function insufficientMaterial(pos) {
    const minors = [];
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) continue;
      const type = pos.board[sq] & 7;
      if (!type || type === KING) continue;
      if (type !== KNIGHT && type !== BISHOP) return false;
      minors.push({ type, shade: ((sq >> 4) + (sq & 7)) & 1 });
    }
    if (minors.length <= 1) return true;
    return minors.every((m) => m.type === BISHOP && m.shade === minors[0].shade);
  }

  function gameStatus(pos) {
    if (!legalMoves(pos).length) return inCheck(pos) ? 'checkmate' : 'stalemate';
    if (pos.halfmove >= 100) return 'fifty';
    if (repetitions(pos) >= 2) return 'repetition';
    if (insufficientMaterial(pos)) return 'material';
    return 'playing';
  }

  function perft(pos, depth) {
    let nodes = 0;
    for (const move of genMoves(pos)) {
      if (!makeMove(pos, move)) continue;
      nodes += depth === 1 ? 1 : perft(pos, depth - 1);
      unmakeMove(pos);
    }
    return nodes;
  }

  Object.assign(C, {
    PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, BLACK, FLAG_EP, FLAG_CASTLE,
    START_FEN, PIECE_CHARS, DIRS, fromFen, toFen, fromSq, toSq, promoOf, flagOf,
    squareName, parseSquare, attacked, inCheck, genMoves, legalMoves, makeMove,
    unmakeMove, makeNull, unmakeNull, repetitions, insufficientMaterial, gameStatus, perft,
  });
})(Chess);

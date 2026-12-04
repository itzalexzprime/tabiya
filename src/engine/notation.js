// Standard algebraic notation, used by the move list and the opening book.
(function (C) {
  const letter = (type) => C.PIECE_CHARS[type].toUpperCase();

  function disambiguation(pos, move, type) {
    const from = C.fromSq(move), to = C.toSq(move);
    const rivals = C.legalMoves(pos)
      .map((m) => [C.fromSq(m), C.toSq(m)])
      .filter(([f, t]) => t === to && f !== from && (pos.board[f] & 7) === type);
    if (!rivals.length) return '';
    const name = C.squareName(from);
    if (rivals.every(([f]) => (f & 7) !== (from & 7))) return name[0];
    if (rivals.every(([f]) => (f >> 4) !== (from >> 4))) return name[1];
    return name;
  }

  function baseSan(pos, move) {
    const from = C.fromSq(move), to = C.toSq(move);
    if (C.flagOf(move) === C.FLAG_CASTLE) return (to & 7) === 6 ? 'O-O' : 'O-O-O';
    const type = pos.board[from] & 7;
    const capture = pos.board[to] !== 0 || C.flagOf(move) === C.FLAG_EP;
    const target = (capture ? 'x' : '') + C.squareName(to);
    if (type !== C.PAWN) return letter(type) + disambiguation(pos, move, type) + target;
    const promo = C.promoOf(move) ? `=${letter(C.promoOf(move))}` : '';
    return (capture ? C.squareName(from)[0] : '') + target + promo;
  }

  function moveToSan(pos, move) {
    const san = baseSan(pos, move);
    C.makeMove(pos, move);
    const suffix = C.inCheck(pos) ? (C.legalMoves(pos).length ? '+' : '#') : '';
    C.unmakeMove(pos);
    return san + suffix;
  }

  const strip = (san) => san.replace(/[+#!?]/g, '');

  function sanToMove(pos, san) {
    const wanted = strip(san);
    const move = C.legalMoves(pos).find((m) => baseSan(pos, m) === wanted);
    if (move === undefined) throw new Error(`Illegal move "${san}" in ${C.toFen(pos)}`);
    return move;
  }

  const moveToUci = (m) =>
    C.squareName(C.fromSq(m)) + C.squareName(C.toSq(m)) + (C.promoOf(m) ? C.PIECE_CHARS[C.promoOf(m)] : '');

  Object.assign(C, { moveToSan, sanToMove, moveToUci });
})(Chess);

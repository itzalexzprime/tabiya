// Opening book and trap library.
// A trailing "?" marks a blunder: the engine recognises it and knows the
// punishment, but never plays it. "!?" marks a risky gambit move it plays rarely.
// `trap` names the side that springs the trap.
(function (C) {
  const open = (name, moves) => ({ name, moves });
  const trap = (name, side, idea, moves) => ({ name, trap: side, idea, moves });

  const BOOK_LINES = [
    open("King's Pawn Opening", 'e4'),
    open("Queen's Pawn Opening", 'd4'),
    open('Open Game', 'e4 e5'),
    open("King's Knight Opening", 'e4 e5 Nf3 Nc6'),
    open('Italian Game', 'e4 e5 Nf3 Nc6 Bc4'),
    open('Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5'),
    open('Sicilian Defence', 'e4 c5'),
    open('French Defence', 'e4 e6'),
    open('Caro-Kann Defence', 'e4 c6'),
    open('Closed Game', 'd4 d5'),
    open('Indian Defence', 'd4 Nf6'),

    open('Italian Game: Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7'),
    open('Italian Game: Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O Nge7'),
    open("Bishop's Opening", 'e4 e5 Bc4 Nc6 d3 Nf6 Nf3 Be7 O-O O-O'),
    open('Italian Game: Two Knights', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3 Na5'),
    open('Ruy Lopez: Closed', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7'),
    open('Ruy Lopez: Marshall Attack', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6'),
    open('Ruy Lopez: Berlin Defence', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Ke8'),
    open('Ruy Lopez: Exchange', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5'),
    open('Scotch Game', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6'),
    open('Four Knights Game', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3 bxc3 Qe7'),
    open('Vienna Game', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3 f5'),
    open("King's Gambit", 'e4 e5 f4!? exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6'),
    open('Petrov Defence', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4'),
    open('Sicilian Defence: Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O'),
    open('Sicilian Defence: Dragon', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7'),
    open('Sicilian Defence: Sveshnikov', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5'),
    open('Sicilian Defence: Taimanov', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be3 a6 Bd3 Nf6'),
    open('Sicilian Defence: Alapin', 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6'),
    open('Sicilian Defence: Closed', 'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 Be3 e5'),
    open('French Defence: Winawer', 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4 Qc7'),
    open('French Defence: Tarrasch', 'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 cxd4 cxd4 f6'),
    open('French Defence: Advance', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5'),
    open('Caro-Kann Defence: Classical', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6'),
    open('Caro-Kann Defence: Advance', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O Ne7'),
    open('Scandinavian Defence', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5'),
    open('Pirc Defence', 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6'),
    open("Alekhine's Defence", 'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7 c4 Nb6'),
    open("Queen's Gambit Declined", 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6'),
    open("Queen's Gambit Accepted", 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6'),
    open('Slav Defence', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O'),
    open('London System', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O'),
    open('Catalan Opening', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6'),
    open("King's Indian Defence", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7'),
    open('Nimzo-Indian Defence', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6'),
    open("Queen's Indian Defence", 'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+ Bd2 Be7 Bg2 c6'),
    open('Grunfeld Defence', 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Bc4 c5 Ne2 Nc6'),
    open('Benoni Defence', 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7'),
    open('Dutch Defence', 'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6'),
    open('English Opening', 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7'),
    open('Reti Opening', 'Nf3 d5 g3 Nf6 Bg2 c6 O-O Bf5 d3 e6 Nbd2 h6'),

    trap("Fool's Mate", 'b', 'The fastest mate there is: two pawn moves open the king.', 'f3? e5 g4? Qh4#'),
    trap("Scholar's Mate", 'w', 'Queen and bishop gang up on f7.', 'e4 e5 Bc4 Nc6 Qh5!? Nf6? Qxf7#'),
    open("Scholar's Mate: Defence", 'e4 e5 Bc4 Nc6 Qh5!? g6 Qf3 Nf6 Ne2 Bg7'),
    trap("Legal's Mate", 'w', 'White gives up the queen and mates with three minor pieces.',
      'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6? Nxe5 Bxd1? Bxf7+ Ke7 Nd5#'),
    trap('Fried Liver Attack', 'w', 'A knight sacrifice on f7 drags the king into the open.',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5? Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 O-O c6 d4'),
    open('Italian Game: Two Knights, 4.Ng5', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6'),
    trap('Blackburne Shilling Gambit', 'b', 'Black offers e5; grabbing it walks into a smothering attack.',
      'e4 e5 Nf3 Nc6 Bc4 Nd4!? Nxe5? Qg5 Nxf7? Qxg2 Rf1? Qxe4+ Be2? Nf3#'),
    trap('Elephant Trap', 'b', 'White wins a pawn and loses a piece to a bishop check.',
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5? Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2 Kxd8'),
    trap('Lasker Trap', 'b', 'A pawn promotes to a knight on move seven.',
      'd4 d5 c4 e5!? dxe5 d4 e3? Bb4+ Bd2 dxe3 Bxb4? exf2+ Ke2 fxg1=N+ Ke1 Qh4+'),
    trap('Englund Gambit Trap', 'b', 'The queen raid on b2 ends in mate on c1.',
      'd4 e5!? dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3? Bb4 Qd2? Bxc3 Qxc3? Qc1#'),
    trap("Noah's Ark Trap", 'b', "A wave of pawns buries White's light-squared bishop.",
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4? c5 Qd5 Be6 Qc6+ Bd7 Qd5 c4'),
    trap('Fishing Pole Trap', 'b', 'The knight on g4 is bait that opens the h-file.',
      'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4!? h3 h5 hxg4? hxg4 Ne1? Qh4 f3? g3'),
    trap('Caro-Kann Smothered Mate', 'w', 'The queen on e2 pins the pawn that should take on d6.',
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6? Nd6#'),
    trap('Budapest Smothered Mate', 'b', 'Taking the bishop allows a knight mate on d3.',
      'd4 Nf6 c4 e5!? dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4? Nd3#'),
    trap('Petrov Queen Trap', 'w', 'Copying White for one move too long costs the queen.',
      'e4 e5 Nf3 Nf6 Nxe5 Nxe4? Qe2 Nf6? Nc6+'),
    trap('Siberian Trap', 'b', 'A knight jump to d4 wins the queen or mates on h2.',
      'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3? Nd4'),
    trap('Stafford Gambit Trap', 'b', 'Black leaves the queen hanging and mates the king.',
      'e4 e5 Nf3 Nf6 Nxe5 Nc6!? Nxc6 dxc6 d3 Bc5 Bg5? Nxe4 Bxd8? Bxf2+ Ke2 Bg4#'),
    trap('Magnus Smith Trap', 'w', 'A bishop sacrifice on f7 uncovers the black queen.',
      'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bc4 g6? Nxc6 bxc6 e5 dxe5? Bxf7+ Kxf7 Qxd8'),
    trap('Milner-Barry Trap', 'w', 'The d4 pawn is poisoned: a bishop check wins the queen.',
      'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Nxd4? Nxd4 Qxd4? Bb5+'),
    trap('Damiano Punishment', 'w', 'Defending e5 with the f-pawn invites a knight sacrifice.',
      'e4 e5 Nf3 f6? Nxe5 fxe5? Qh5+ Ke7 Qxe5+ Kf7 Bc4+ d5 Bxd5+ Kg6 h4'),
  ];

  const keyOf = (pos) => `${pos.lo},${pos.hi}`;

  function addLine(map, line) {
    const pos = C.fromFen(C.START_FEN);
    for (const token of line.moves.split(/\s+/)) {
      const move = C.sanToMove(pos, token);
      const key = keyOf(pos);
      const entry = map.get(key) || { moves: new Map(), names: new Set() };
      const old = entry.moves.get(move) || { weight: 0, blunder: false };
      const blunder = token.endsWith('?') && !token.endsWith('!?');
      let weight = token.endsWith('!?') ? 0.15 : 1;
      if (line.trap === (pos.side ? 'b' : 'w')) weight *= 2;
      entry.moves.set(move, { weight: old.weight + weight, blunder: old.blunder || blunder });
      map.set(key, entry);
      C.makeMove(pos, move);
      const after = map.get(keyOf(pos)) || { moves: new Map(), names: new Set() };
      // Trap lines only name a position that no ordinary opening reaches.
      if (!line.trap) after.names.add(line.name);
      else after.trapName = after.trapName || line.name;
      map.set(keyOf(pos), after);
    }
    // A line that stops here is the best name for this position.
    if (!line.trap) map.get(keyOf(pos)).exact = line.name;
  }

  // The full name when one line reaches a position, else the shared family.
  function commonName(names) {
    const list = [...names];
    if (list.length <= 1) return list[0] || null;
    const families = new Set(list.map((n) => n.split(':')[0]));
    return families.size === 1 ? [...families][0] : null;
  }

  function createBook(lines = BOOK_LINES) {
    const map = new Map();
    lines.forEach((line) => addLine(map, line));

    function pick(pos, random = Math.random) {
      const entry = map.get(keyOf(pos));
      if (!entry) return null;
      const all = [...entry.moves].filter(([, info]) => !info.blunder);
      // A mating move in the book beats any weighting.
      const mate = all.find(([move]) => C.moveToSan(pos, move).endsWith('#'));
      if (mate) return mate[0];
      let roll = random() * all.reduce((sum, [, info]) => sum + info.weight, 0);
      for (const [move, info] of all) {
        roll -= info.weight;
        if (roll <= 0) return move;
      }
      return all.length ? all[all.length - 1][0] : null;
    }

    const name = (pos) => {
      const entry = map.get(keyOf(pos));
      if (!entry) return null;
      if (entry.exact) return entry.exact;
      return entry.names.size ? commonName(entry.names) : entry.trapName || null;
    };

    return { pick, name };
  }

  Object.assign(C, { BOOK_LINES, createBook });
})(Chess);

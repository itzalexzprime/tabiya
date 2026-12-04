// Game flow: who moves, what the engine does, and what the side panel says.
(function () {
  const LEVELS = {
    casual: { timeMs: 200, maxDepth: 2, noise: 110 },
    club: { timeMs: 700, maxDepth: 4, noise: 35 },
    strong: { timeMs: 2000 },
    max: { timeMs: 8000 },
  };
  const RESULTS = {
    stalemate: 'Draw by stalemate.', fifty: 'Draw by the fifty-move rule.',
    repetition: 'Draw by threefold repetition.', material: 'Draw: neither side can mate.',
  };
  const $ = (id) => document.getElementById(id);
  const tokensOf = (line) => line.moves.split(/\s+/);
  const book = Chess.createBook();

  // `played` is the whole game: [{ move, san, name }].
  let state = {
    played: [], side: 'w', level: 'strong', flipped: false, selected: null,
    thinking: false, hint: [], study: null, readout: '', advantage: 0, promotion: null,
  };

  function positionFrom(played) {
    const pos = Chess.fromFen(Chess.START_FEN);
    for (const { move } of played) Chess.makeMove(pos, move);
    return pos;
  }
  let pos = positionFrom([]);
  let status = 'playing';

  const update = (patch) => { state = { ...state, ...patch }; render(); };
  const humanTurn = () => state.side === 'both' || state.side === (pos.side ? 'b' : 'w');
  const canMove = () => !state.study && !state.thinking && status === 'playing' && humanTurn();
  const movesFrom = (sq) => (sq === null ? [] : Chess.legalMoves(pos).filter((m) => Chess.fromSq(m) === sq));
  const moveList = () => state.played.map((entry) => entry.move);

  function record(played, move) {
    const board = positionFrom(played);
    const san = Chess.moveToSan(board, move);
    Chess.makeMove(board, move);
    return [...played, { move, san, name: book.name(board) }];
  }

  // Every change to the game goes through here, so a stale search can never land.
  function setGame(played, patch = {}) {
    Thinker.cancel();
    pos = positionFrom(played);
    status = Chess.gameStatus(pos);
    update({ played, selected: null, hint: [], thinking: false, promotion: null, ...patch });
  }

  function play(move) {
    setGame(record(state.played, move));
    engineTurn();
  }

  function formatScore(info, whiteSign) {
    if (info.mate) return `Mate in ${Math.abs(info.mate)} for ${info.mate * whiteSign > 0 ? 'White' : 'Black'}`;
    const value = (info.score * whiteSign) / 100;
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
  }

  function showInfo(info) {
    const sign = pos.side ? -1 : 1;
    const advantage = info.mate ? Math.sign(info.mate) * sign * 2000 : info.score * sign;
    const readout = `${formatScore(info, sign)} at depth ${info.depth}, ${info.nodes.toLocaleString()} positions. Expects ${info.pv.slice(0, 6).join(' ')}`;
    update({ readout, advantage });
  }

  async function engineTurn() {
    if (state.study || state.thinking || status !== 'playing' || humanTurn()) return;
    update({ thinking: true });
    const ticket = state.played;
    const known = book.pick(pos);
    if (known !== null) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      if (state.played !== ticket || !state.thinking) return;
      update({ readout: 'Playing from the opening book.' });
      play(known);
      return;
    }
    const info = await Thinker.think(moveList(), LEVELS[state.level], showInfo);
    if (state.played !== ticket || !info) return;
    showInfo(info);
    play(info.move);
  }

  async function hint() {
    if (!canMove()) return;
    const known = book.pick(pos, () => 0);
    if (known !== null) {
      update({ hint: [Chess.fromSq(known), Chess.toSq(known)], readout: `The book suggests ${Chess.moveToSan(pos, known)}.` });
      return;
    }
    const ticket = state.played;
    update({ thinking: true, selected: null });
    const info = await Thinker.think(moveList(), { timeMs: 1500 }, showInfo);
    if (state.played !== ticket || !info) return;
    showInfo(info);
    update({ thinking: false, hint: [Chess.fromSq(info.move), Chess.toSq(info.move)] });
  }

  function tryMove(from, to) {
    const options = movesFrom(from).filter((m) => Chess.toSq(m) === to);
    if (!options.length) return false;
    if (options.length > 1) update({ promotion: options, selected: null });
    else play(options[0]);
    return true;
  }

  // Returns true when the pressed square holds a piece that may now be dragged.
  function press(sq) {
    if (!canMove() || state.promotion) return false;
    if (state.selected !== null && tryMove(state.selected, sq)) return false;
    const own = Boolean(pos.board[sq]) && (pos.board[sq] & 8) === pos.side;
    update({ selected: own ? sq : null, hint: [] });
    return own;
  }

  function undo() {
    if (!state.played.length) return;
    const whoMovesAfter = (count) => ((state.played.length - count) % 2 ? 'b' : 'w');
    // Against the engine, go back to your own turn.
    const count = state.side !== 'both' && whoMovesAfter(1) !== state.side ? 2 : 1;
    setGame(state.played.slice(0, Math.max(0, state.played.length - count)), { study: null, readout: '' });
    engineTurn();
  }

  function newGame() {
    setGame([], { study: null, readout: '', advantage: 0 });
    engineTurn();
  }

  function studyAt(line, index) {
    let played = [];
    for (const token of tokensOf(line).slice(0, index)) {
      played = record(played, Chess.sanToMove(positionFrom(played), token));
    }
    setGame(played, { study: { line, index }, readout: '', advantage: 0 });
  }

  function orient(flipped) {
    BoardView.build(flipped);
    update({ flipped });
  }

  function playFromStudy() {
    const side = pos.side ? 'b' : 'w';
    $('side').value = side;
    orient(side === 'b');
    setGame(state.played, { study: null, side });
    showTab('game');
    engineTurn();
  }

  function statusText() {
    if (state.study) return `Studying move ${state.study.index} of ${tokensOf(state.study.line).length}.`;
    if (status === 'checkmate') return `Checkmate. ${pos.side ? 'White' : 'Black'} wins.`;
    if (RESULTS[status]) return RESULTS[status];
    if (state.thinking) return 'Thinking...';
    return `${pos.side ? 'Black' : 'White'} to move${Chess.inCheck(pos) ? ', in check' : ''}.`;
  }

  function renderBoard() {
    const lastEntry = state.played[state.played.length - 1];
    BoardView.render({
      board: pos.board,
      selected: state.selected,
      targets: new Set(movesFrom(state.selected).map(Chess.toSq)),
      movable: new Set(canMove() ? Chess.legalMoves(pos).map(Chess.fromSq) : []),
      hint: state.hint,
      last: lastEntry ? [Chess.fromSq(lastEntry.move), Chess.toSq(lastEntry.move)] : [],
      check: Chess.inCheck(pos) ? pos.kings[pos.side >> 3] : null,
    });
  }

  function renderMoves() {
    const sheet = $('tab-game');
    if (!state.played.length) {
      sheet.innerHTML = '<p class="empty">Moves are written here. Pick up a piece to start.</p>';
      return;
    }
    // Three cells per row: number, White, Black.
    const cells = state.played.map((entry, i) => {
      const number = i % 2 ? '' : `<span class="number">${i / 2 + 1}.</span>`;
      const latest = i === state.played.length - 1 ? ' class="latest"' : '';
      return `${number}<span><b${latest}>${entry.san}</b></span>`;
    });
    sheet.innerHTML = `<div class="moves">${cells.join('')}</div>`;
    sheet.scrollTop = sheet.scrollHeight;
  }

  function renderPromotion() {
    const box = $('promotion');
    box.hidden = !state.promotion;
    box.replaceChildren(...(state.promotion || []).map((move) => {
      const letter = Chess.PIECE_CHARS[Chess.promoOf(move)];
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', `Promote to ${Pieces.NAMES[letter]}`);
      button.innerHTML = Pieces.svg(letter, Boolean(pos.side));
      button.onclick = () => play(move);
      return button;
    }));
  }

  function renderStudy() {
    $('study').hidden = !state.study;
    if (!state.study) return;
    const { line, index } = state.study;
    const tokens = tokensOf(line);
    const next = index < tokens.length ? `Next: ${tokens[index]}` : 'End of the line.';
    $('study-text').textContent = `${line.idea ? `${line.idea} ` : ''}${next}`;
    $('study-back').disabled = index === 0;
    $('study-next').disabled = index === tokens.length;
  }

  function openingTitle() {
    if (state.study) return state.study.line.name;
    const named = [...state.played].reverse().find((entry) => entry.name);
    if (named) return named.name;
    return state.played.length ? 'Out of the book' : 'Starting position';
  }

  function render() {
    $('opening').textContent = openingTitle();
    $('status').textContent = statusText();
    $('readout').textContent = state.readout;
    $('undo').disabled = !state.played.length;
    $('hint').disabled = !canMove();
    $('gauge').firstElementChild.style.height = `${50 + 50 * Math.tanh(state.advantage / 450)}%`;
    $('gauge').classList.toggle('flipped', state.flipped);
    $('gauge').setAttribute('aria-label', `Evaluation: ${(state.advantage / 100).toFixed(1)} for White`);
    renderBoard();
    renderMoves();
    renderPromotion();
    renderStudy();
  }

  function fillLibrary(id, lines) {
    $(id).replaceChildren(...lines.map((line) => {
      const button = document.createElement('button');
      button.type = 'button';
      const detail = document.createElement('small');
      detail.textContent = line.trap
        ? `Sprung by ${line.trap === 'w' ? 'White' : 'Black'}. ${line.idea}`
        : tokensOf(line).slice(0, 6).join(' ');
      button.append(line.name, detail);
      button.onclick = () => studyAt(line, 0);
      return button;
    }));
  }

  function showTab(name) {
    for (const tab of document.querySelectorAll('[data-tab]')) {
      const on = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', on);
      $(`tab-${tab.dataset.tab}`).hidden = !on;
    }
  }

  BoardView.connect({ press, drop: (from, to) => { if (canMove()) tryMove(from, to); } });
  document.querySelectorAll('[data-tab]').forEach((tab) => { tab.onclick = () => showTab(tab.dataset.tab); });
  $('new').onclick = newGame;
  $('undo').onclick = undo;
  $('hint').onclick = hint;
  $('flip').onclick = () => orient(!state.flipped);
  $('side').onchange = (event) => {
    const side = event.target.value;
    orient(side === 'b');
    setGame(state.played, { side, study: null });
    engineTurn();
  };
  $('level').onchange = (event) => update({ level: event.target.value });
  $('study-back').onclick = () => studyAt(state.study.line, state.study.index - 1);
  $('study-next').onclick = () => studyAt(state.study.line, state.study.index + 1);
  $('study-play').onclick = playFromStudy;

  fillLibrary('tab-traps', Chess.BOOK_LINES.filter((line) => line.trap));
  fillLibrary('tab-openings', Chess.BOOK_LINES.filter((line) => !line.trap));
  BoardView.build(false);
  render();
})();

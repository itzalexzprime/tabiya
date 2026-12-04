// Draws the board and turns pointer or keyboard input into square picks.
var BoardView = (function () {
  const element = document.getElementById('board');
  const squares = new Map();
  let flipped = false, handlers = null, drag = null, cursor = 20;

  const order = () => {
    const list = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) list.push(flipped ? row * 16 + (7 - col) : (7 - row) * 16 + col);
    }
    return list;
  };

  function build(isFlipped) {
    flipped = isFlipped;
    squares.clear();
    element.replaceChildren(...order().map((sq) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.sq = sq;
      button.tabIndex = sq === cursor ? 0 : -1;
      squares.set(sq, button);
      return button;
    }));
  }

  function label(sq) {
    const file = sq & 7, rank = sq >> 4;
    const onBottom = rank === (flipped ? 7 : 0), onLeft = file === (flipped ? 7 : 0);
    return (onBottom ? `<span class="coord file">${'abcdefgh'[file]}</span>` : '')
      + (onLeft ? `<span class="coord rank">${rank + 1}</span>` : '');
  }

  function render({ board, selected, targets, last, check, hint, movable }) {
    for (const [sq, button] of squares) {
      const piece = board[sq];
      const letter = Chess.PIECE_CHARS[piece & 7];
      const dark = (((sq >> 4) + (sq & 7)) & 1) === 0;
      const classes = ['sq', dark && 'dark', piece && 'occupied', sq === selected && 'selected',
        targets.has(sq) && 'target', last.includes(sq) && 'last', sq === check && 'check',
        hint.includes(sq) && 'hint', movable.has(sq) && 'movable'];
      button.className = classes.filter(Boolean).join(' ');
      const what = piece ? `, ${piece & 8 ? 'black' : 'white'} ${Pieces.NAMES[letter]}` : '';
      button.setAttribute('aria-label', Chess.squareName(sq) + what);
      button.innerHTML = (piece ? Pieces.svg(letter, Boolean(piece & 8)) : '') + label(sq);
    }
  }

  const squareAt = (x, y) => {
    const hit = document.elementFromPoint(x, y)?.closest('#board .sq');
    return hit ? Number(hit.dataset.sq) : null;
  };

  function endDrag() {
    drag?.ghost?.remove();
    if (drag) squares.get(drag.from)?.classList.remove('lifted');
    drag = null;
  }

  function moveGhost({ clientX, clientY }) {
    Object.assign(drag.ghost.style, { left: `${clientX - drag.size / 2}px`, top: `${clientY - drag.size / 2}px` });
  }

  function startGhost(event) {
    const source = squares.get(drag.from);
    const piece = source.querySelector('.piece');
    if (!piece) return;
    const size = source.getBoundingClientRect().width;
    const ghost = piece.cloneNode(true);
    ghost.classList.add('ghost');
    Object.assign(ghost.style, { width: `${size}px`, height: `${size}px`, inset: 'auto' });
    document.body.append(ghost);
    source.classList.add('lifted');
    drag = { ...drag, ghost, size };
    moveGhost(event);
  }

  element.addEventListener('pointerdown', (event) => {
    const sq = squareAt(event.clientX, event.clientY);
    if (sq === null || event.button !== 0) return;
    event.preventDefault();
    endDrag();
    if (handlers.press(sq)) drag = { from: sq, x: event.clientX, y: event.clientY, ghost: null };
  });

  window.addEventListener('pointermove', (event) => {
    if (!drag) return;
    if (drag.ghost) moveGhost(event);
    else if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5) startGhost(event);
  });

  window.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const { from, ghost } = drag;
    const to = squareAt(event.clientX, event.clientY);
    endDrag();
    if (ghost && to !== null && to !== from) handlers.drop(from, to);
  });
  window.addEventListener('pointercancel', endDrag);

  // Keyboard: arrows move the focus, Enter or Space picks.
  element.addEventListener('click', (event) => {
    if (event.detail !== 0) return;
    const button = event.target.closest('.sq');
    if (button) handlers.press(Number(button.dataset.sq));
  });

  element.addEventListener('keydown', (event) => {
    const steps = { ArrowUp: 16, ArrowDown: -16, ArrowLeft: -1, ArrowRight: 1 };
    if (!(event.key in steps)) return;
    event.preventDefault();
    const next = Number(event.target.dataset.sq) + steps[event.key] * (flipped ? -1 : 1);
    if (next & 0x88) return;
    squares.get(cursor).tabIndex = -1;
    cursor = next;
    squares.get(cursor).tabIndex = 0;
    squares.get(cursor).focus();
  });

  return { build, render, connect: (value) => { handlers = value; } };
})();

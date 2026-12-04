// Original Staunton-style piece set, drawn on a 100 x 100 grid.
var Pieces = (function () {
  const BASE = '<path class="body" d="M23 90H77V84C77 80 73 77 69 77H31C27 77 23 80 23 84Z"/><path class="line" d="M29 84H71"/>';
  const SHAPES = {
    p: '<circle class="body" cx="50" cy="32" r="13"/><path class="body" d="M42 44H58Q62 47 58 50H56C57 62 62 70 70 77H30C38 70 43 62 44 50H42Q38 47 42 44Z"/>',
    r: '<path class="body" d="M28 17H37V25H45V17H55V25H63V17H72V35L63 42L66 69L72 77H28L34 69L37 42L28 35Z"/><path class="line" d="M37 42H63M34 69H66"/>',
    n: '<path class="body" d="M33 77C33 66 40 60 49 52C44 53 40 54 36 57C32 62 26 63 22 59C18 55 19 50 23 45C28 39 32 33 36 28C39 24 40 20 40 12L49 21L56 11C59 15 60 19 61 23C73 29 78 43 76 56C75 65 72 70 71 77Z"/><circle class="mark" cx="42" cy="33" r="3"/><path class="line" d="M24 52L28 50M58 27C68 36 71 52 65 69"/>',
    b: '<circle class="body" cx="50" cy="15" r="5.5"/><path class="body" d="M50 20C62 28 70 39 67 49C65 55 61 58 59 61H41C39 58 35 55 33 49C30 39 38 28 50 20Z"/><path class="body" d="M42 66H58C60 71 65 74 70 77H30C35 74 40 71 42 66Z"/><path class="body" d="M36 60H64V67H36Z"/><path class="line" d="M57 30L45 46"/>',
    q: '<path class="body" d="M23 31L36 54L37 22L47 52L50 17L53 52L63 22L64 54L77 31L69 63Q63 69 70 77H30Q37 69 31 63Z"/><circle class="body" cx="22" cy="27" r="5"/><circle class="body" cx="36.5" cy="19" r="5"/><circle class="body" cx="50" cy="13" r="5"/><circle class="body" cx="63.5" cy="19" r="5"/><circle class="body" cx="78" cy="27" r="5"/><path class="line" d="M32 63Q50 57 68 63"/>',
    k: '<path class="body" d="M46 7H54V15H62V23H54V34H46V23H38V15H46Z"/><path class="body" d="M50 33C55 33 59 37 59 42C67 34 80 38 79 49C78 58 70 63 66 68L70 77H30L34 68C30 63 22 58 21 49C20 38 33 34 41 42C41 37 45 33 50 33Z"/><path class="line" d="M34 68Q50 62 66 68M50 42V62"/>',
  };
  const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

  const svg = (letter, isBlack) =>
    `<svg class="piece ${isBlack ? 'black' : 'white'}" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[letter]}${BASE}</svg>`;

  return { svg, NAMES };
})();

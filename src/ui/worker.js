// Runs inside the Web Worker, after the engine source.
const searcher = Chess.createSearcher({ tableBits: 21 });
self.onmessage = ({ data }) => {
  const { id, moves, options } = data;
  const pos = Chess.fromFen(Chess.START_FEN);
  for (const move of moves) Chess.makeMove(pos, move);
  const onInfo = (info) => self.postMessage({ id, done: false, info });
  const info = searcher.search(pos, { ...options, onInfo });
  self.postMessage({ id, done: true, info });
};

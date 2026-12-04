// Talks to the engine worker. Falls back to the main thread if workers are blocked.
var Thinker = (function () {
  let worker = null, pending = null, nextId = 0;

  function runHere(request) {
    setTimeout(() => {
      if (pending !== request) return;
      const pos = Chess.fromFen(Chess.START_FEN);
      for (const move of request.moves) Chess.makeMove(pos, move);
      const options = { ...request.options, timeMs: Math.min(request.options.timeMs, 2000) };
      finish(request, Chess.createSearcher({ tableBits: 18 }).search(pos, options));
    }, 60);
  }

  function finish(request, info) {
    if (pending !== request) return;
    pending = null;
    request.resolve(info);
  }

  function spawn() {
    try {
      const source = ['engine', 'worker'].map((id) => document.getElementById(id).textContent).join('\n');
      const created = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
      created.onmessage = ({ data }) => {
        if (!pending || data.id !== pending.id) return;
        if (data.done) finish(pending, data.info);
        else pending.onInfo(data.info);
      };
      created.onerror = (event) => {
        console.warn('Engine worker failed, thinking on the main thread instead:', event.message);
        worker = null;
        if (pending) runHere(pending);
      };
      return created;
    } catch (error) {
      console.warn('Workers unavailable, thinking on the main thread instead:', error);
      return null;
    }
  }

  // A busy worker cannot be interrupted politely, so replace it.
  function cancel() {
    if (pending && worker) { worker.terminate(); worker = null; }
    pending = null;
  }

  function think(moves, options, onInfo) {
    cancel();
    worker = worker || spawn();
    return new Promise((resolve) => {
      pending = { id: ++nextId, moves, options, onInfo, resolve };
      if (worker) worker.postMessage({ id: pending.id, moves, options });
      else runHere(pending);
    });
  }

  return { think, cancel };
})();

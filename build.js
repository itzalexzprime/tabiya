// Stitches the sources into one chess.html that runs by double-clicking it.
const fs = require('node:fs');
const path = require('node:path');

const read = (...parts) => parts.map((p) => fs.readFileSync(path.join(__dirname, 'src', p), 'utf8')).join('\n');
const slots = {
  '/*STYLE*/': read('ui/style.css'),
  '/*ENGINE*/': read('engine/board.js', 'engine/notation.js', 'engine/eval.js', 'engine/search.js', 'engine/book.js'),
  '/*WORKER*/': read('ui/worker.js'),
  '/*UI*/': read('ui/pieces.js', 'ui/thinker.js', 'ui/board-view.js', 'ui/app.js'),
};
const page = Object.entries(slots).reduce((html, [slot, text]) => html.replace(slot, () => text), read('ui/page.html'));
fs.writeFileSync(path.join(__dirname, 'chess.html'), page);
process.stdout.write(`Built chess.html (${Math.round(page.length / 1024)} KB)\n`);

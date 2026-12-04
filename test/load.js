// Loads the plain-script engine files into Node the same way the browser sees them.
const fs = require('node:fs');
const path = require('node:path');
const ENGINE_FILES = ['board.js', 'notation.js', 'eval.js', 'search.js', 'book.js'];
const dir = path.join(__dirname, '..', 'src', 'engine');
const source = ENGINE_FILES.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
module.exports = new Function(`${source}\nreturn Chess;`)();

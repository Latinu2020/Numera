const assert = require('assert');
const createHistory = require('./history.js');

const h = createHistory();
h.record('a', null, 0);
assert.strictEqual(h.undo(), null);
h.record('ab', 'r1', 100);
h.record('abc', 'r1', 200); // comasat cu precedentul
h.record('abc+nou', null, 300);
assert.strictEqual(h.undo(), 'abc');
assert.strictEqual(h.undo(), 'a');
assert.strictEqual(h.redo(), 'abc');
h.record('x', 'r1', 400); // după undo/redo nu se mai comasează, iar redo se golește
assert.strictEqual(h.redo(), null);
assert.strictEqual(h.undo(), 'abc');
console.log('test-history: toate testele au trecut ✔');

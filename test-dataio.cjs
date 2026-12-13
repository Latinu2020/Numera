const assert = require('assert');
const D = require('./dataio.js');

// CSV cu ; și zecimală cu virgulă (Excel RO)
const csv = 'Timp;Forță;Nota\n0;1,5;"a;b"\n1;2,5;plain\n';
const parsed = D.parseCSVText(csv);
assert.strictEqual(parsed.delimiter, ';');
assert.strictEqual(parsed.rows[0][1], 'Forță');
assert.strictEqual(parsed.rows[1][2], 'a;b'); // câmp citat cu delimiter înăuntru
assert.strictEqual(D.parseNumberCell('1,5'), 1.5);
assert.strictEqual(D.parseNumberCell(' 2.5 '), 2.5);
assert.strictEqual(D.parseNumberCell('abc'), null);

// CSV cu ,
const p2 = D.parseCSVText('a,b\n1,2\n');
assert.strictEqual(p2.delimiter, ',');
assert.deepStrictEqual(p2.rows[1], ['1', '2']);

// export CSV: citare corectă
const out = D.aoaToCsv([['a;b', 'c"d', 'e,f'], [1, 2, 3]], ';');
assert(out.includes('"a;b"'));
assert(out.includes('"c""d"'));

// normalizare: detectare antet
const ds = D.normalizeDataset(parsed.rows);
assert.strictEqual(ds.hasHeader, true);
assert.deepStrictEqual(ds.headers, ['Timp', 'Forță', 'Nota']);
assert.strictEqual(ds.rows.length, 2);
const ds2 = D.normalizeDataset([['1', '2'], ['3', '4']]);
assert.strictEqual(ds2.hasHeader, false);
assert.deepStrictEqual(ds2.headers, ['Col1', 'Col2']);

// regiuni din dataset: tabel + variabile coloană + matrice
const taken = new Set(['pi', 'e']);
const regs = D.datasetToRegions(ds, { title: 'masuratori.csv', baseName: 'masuratori', takenNames: taken, lang: 'ro' });
assert.strictEqual(regs[0].type, 'text');
assert.strictEqual(regs[1].type, 'table');
assert.deepStrictEqual(regs[1].data.headers, ['Timp', 'Forță', 'Nota']);
const mathContents = regs.filter((r) => r.type === 'math').map((r) => r.content);
assert(mathContents.some((c) => c.startsWith('Timp := [0;1]')), mathContents.join(' | '));
assert(mathContents.some((c) => /Forta := \[1\.5;2\.5\]/.test(c)), mathContents.join(' | '));
assert(mathContents.some((c) => c.startsWith('Date := [')), mathContents.join(' | '));
// coloana text nu devine variabilă
assert(!mathContents.some((c) => c.startsWith('Nota')));

// identificatori siguri
assert.strictEqual(D.sanitizeIdentifier('1abc', new Set()), 'C_1abc');
assert.strictEqual(D.sanitizeIdentifier('a b-c', new Set()), 'a_b_c');
assert.strictEqual(D.sanitizeSheetName('Foaie/1:2', new Set()), 'Foaie_1_2');
assert.strictEqual(D.sanitizeSheetName('x'.repeat(40), new Set()).length, 31);

console.log('test-dataio: toate testele au trecut ✔');

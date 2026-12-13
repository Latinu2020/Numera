const assert = require('assert');
const E = require('./engine.js');

function run(contents, lang) {
  return E.evaluateDocument(contents.map((c) => ({ type: 'math', content: c })), { lang: lang || 'ro' });
}
function val(contents, idx, lang) {
  if (idx === undefined) idx = contents.length - 1;
  const r = run(contents, lang);
  assert.strictEqual(r[idx].status, 'ok', `expected ok at ${idx}: ${JSON.stringify(r[idx])} for ${JSON.stringify(contents)}`);
  return r[idx].value;
}
function approx(a, b, eps = 1e-6) { assert(Math.abs(a - b) < eps, `${a} ≈ ${b}`); }

// ---- Unități de măsură ----
let q = val(['L := 1500 mm', 'L']);
assert.strictEqual(E.isQuantity(q), true);
approx(q.si, 1.5);
assert.strictEqual(E.formatValue(q), '1500 mm');
q = val(['L := 1500 mm', 'to(L, m)'], 1);
approx(q.si, 1.5);
assert.strictEqual(q.label, 'm');
assert.strictEqual(E.formatValue(q), '1.5 m');
q = val(['v := 36 km/h', 'v']);
approx(q.si, 10);
assert.strictEqual(E.formatValue(q), '36 km/h');
q = val(['v := 36 km/h', 'to(v, m/s)'], 1);
assert.strictEqual(E.formatValue(q), '10 m/s');
q = val(['F := 10 N', 'A := 2 m2', 'p := F/A', 'p']);
approx(q.si, 5);
assert.strictEqual(q.label, 'N/m²');
q = val(['a := 90 deg', 'sin(a)']);
approx(q, 1);
assert.strictEqual(run(['x := 5 m + 3 s'])[0].status, 'error'); // unități diferite
assert.strictEqual(run(['x := 5 m', 'x + 3'])[1].status, 'error'); // cantitate + scalar
approx(val(['t := 2 h', 'to(t, s)'], 1).si, 7200);

// definiția unei variabile cu același nume suprascrie unitatea
assert.strictEqual(val(['A := 42', 'A'], 1), 42);

// ---- Comparații și if ----
assert.strictEqual(val(['x := 5', 'if(x > 3, 100, 200)'], 1), 100);
assert.strictEqual(val(['if(1 == 2, 1, 2)']), 2);
assert.strictEqual(val(['x := 7', 'x <= 7']), 1);

// ---- Intervale-vector și indexare ----
const vec = val(['v := 1..5', 'v']);
assert.deepStrictEqual(vec.rows.map((r) => r[0]), [1, 2, 3, 4, 5]);
assert.strictEqual(val(['v := 1..5', 'v[3]'], 1), 3);
assert.strictEqual(val(['B := [1,2;3,4]', 'B[2,1]'], 1), 3);
assert.deepStrictEqual(val(['w := 0:0.5:2', 'w']).rows.map((r) => r[0]), [0, 0.5, 1, 1.5, 2]);
assert.strictEqual(run(['v := 1..3', 'v[9]'])[1].status, 'error');

// operații elementwise
assert.deepStrictEqual(val(['[1,2;3,4] .* [10,20;30,40]']).rows, [[10, 40], [90, 160]]);
assert.deepStrictEqual(val(['[1,2;3,4] ./ 2']).rows, [[0.5, 1], [1.5, 2]]);
assert.deepStrictEqual(val(['[1,4] .^ 0.5']).rows, [[1, 2]]);

// ---- Sume, produse, integrale, derivate ----
assert.strictEqual(val(['sumrange(k^2, k, 1, 4)']), 30);
assert.strictEqual(val(['prodrange(k, k, 1, 5)']), 120);
approx(val(['integral(x^2, x, 0, 1)']), 1 / 3, 1e-6);
approx(val(['integral(sin(x), x, 0, π)']), 2, 1e-6);
approx(val(['deriv(x^3, x, 2)']), 12, 1e-5);

// ---- Solve ----
approx(val(['solve(x^2-2, x, 1)']), Math.SQRT2, 1e-8);
approx(val(['solve(x^2-2 == 0, x, 1)']), Math.SQRT2, 1e-8);
approx(val(['solve(2·x+4, x, 0)']), -2, 1e-8);
assert.strictEqual(run(['solve(x^2+1, x, 0)'])[0].status, 'error');

// ---- Statistici ----
approx(val(['mean([1,2,3,4])']), 2.5);
assert.strictEqual(val(['median([3,1,2])']), 2);
approx(val(['stdev([1,2,3])']), 1);
approx(val(['corr([1,2,3],[2,4,6])']), 1);
assert.deepStrictEqual(val(['sort([3,1,2])']).rows.map((r) => r[0]), [1, 2, 3]);

// funcții peste vector/range cu variabile definite anterior
approx(val(['f(x) := sin(x)', 'f(π/2)'], 1), 1);

// ---- Grafic: specificații și date ----
const spec1 = E.parsePlotSpec('plot sin(x), x^2 | x=0..6');
assert.strictEqual(spec1.kind, 'exprs');
assert.strictEqual(spec1.series.length, 2);
const data1 = E.evaluatePlotData(spec1, [], { lang: 'ro' });
assert(data1.xs.length >= 2 && data1.series.length === 2);
assert(Math.abs(data1.series[0].ys[0]) < 1e-12); // sin(0)
const spec2 = E.parsePlotSpec('plot(vx, vy)');
assert.strictEqual(spec2.kind, 'xy');
const ctx = [{ type: 'math', content: 'vx := [0,1,2]' }, { type: 'math', content: 'vy := [0,10,20]' }];
const data2 = E.evaluatePlotData(spec2, ctx, { lang: 'ro' });
assert.deepStrictEqual(data2.xs, [0, 1, 2]);
assert.deepStrictEqual(data2.series[0].ys, [0, 10, 20]);
assert.throws(() => E.parsePlotSpec('sin(x)'), /plot/);

// ---- Limba engleză la erori ----
const errEn = run(['nesdefinitxyz + 1'], 'en')[0];
assert.strictEqual(errEn.status, 'error');
assert(/Undefined name/.test(errEn.message), errEn.message);
const errRo = run(['nesdefinitxyz + 1'], 'ro')[0];
assert(/Nume nedefinit/.test(errRo.message), errRo.message);

// evaluateSnippet cu context
approx(E.evaluateSnippet('x^2', [{ type: 'math', content: 'x := 3' }], null, { lang: 'en' }), 9);

console.log('test-features: toate testele au trecut ✔');

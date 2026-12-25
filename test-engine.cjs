const assert = require('assert');
const { evaluateDocument, formatValue } = require('./engine.js');

function run(contents) {
  return evaluateDocument(contents.map((c) => ({ type: 'math', content: c })));
}
function val(contents, idx) {
  if (idx === undefined) idx = contents.length - 1;
  const r = run(contents);
  assert.strictEqual(r[idx].status, 'ok', `expected ok at ${idx}, got ${JSON.stringify(r[idx])} for ${JSON.stringify(contents)}`);
  return r[idx].value;
}
function approx(a, b, eps = 1e-9) {
  assert(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
}

// definiții și evaluare
let r = run(['x := 5', 'x + 1']);
assert.strictEqual(r[0].status, 'definition');
assert.strictEqual(r[1].value, 6);

// precedență, putere, înmulțire implicită
assert.strictEqual(val(['2 + 3·4']), 14);
assert.strictEqual(val(['2^3^2']), 512);
assert.strictEqual(run(['3x'])[0].status, 'error'); // x nedefinit
assert.strictEqual(val(['x := 4', '3x + 1'], 1), 13);
assert.strictEqual(val(['(2)(3)']), 6);
assert.strictEqual(val(['-2^2']), -4);
assert.strictEqual(val(['5!']), 120);
approx(val(['π']), Math.PI);
approx(val(['r := 2.5', 'π·r^2'], 1), Math.PI * 6.25);

// funcții definite de utilizator
assert.strictEqual(val(['f(x) := x^2 + 2·x + 1', 'f(3)'], 1), 16);
assert.strictEqual(val(['g(a,b) := a/b', 'g(10,4)'], 1), 2.5);
assert.strictEqual(run(['f(x) := x', 'f(1,2)'])[1].status, 'error');

// matrice, determinant, transpunere, inversă
const B = val(['B := [1,2;3,4]', 'B'], 1);
assert.deepStrictEqual(B.rows, [[1, 2], [3, 4]]);
assert.strictEqual(val(['B := [1,2;3,4]', 'det(B)'], 1), -2);
const Bt = val(['B := [1,2;3,4]', "B'"], 1);
assert.deepStrictEqual(Bt.rows, [[1, 3], [2, 4]]);
const Bin = val(['B := [1,2;3,4]', 'B^-1'], 1);
// inversa lui [[1,2],[3,4]] = 1/det · [[4,-2],[-3,1]] cu det=-2
approx(Bin.rows[0][0], -2); approx(Bin.rows[0][1], 1);
approx(Bin.rows[1][0], 1.5); approx(Bin.rows[1][1], -0.5);
assert.strictEqual(val(['2·[1,2;3,4]']).rows[1][1], 8);
assert.deepStrictEqual(val(['[1,2;3,4]·[5,6;7,8]']).rows, [[19, 22], [43, 50]]);

// funcții încorporate
approx(val(['sqrt(16) + sin(π/2)']), 5);
assert.strictEqual(val(['abs(-7)']), 7);
assert.strictEqual(val(['sum([1,2,3])']), 6);
assert.strictEqual(val(['max(1,9,3)']), 9);
assert.strictEqual(run(['linspace(0,1,5)'])[0].value.rows.length, 5);

// erori controlate
assert.strictEqual(run(['y + 1'])[0].status, 'error'); // nedefinit
assert.strictEqual(run(['1/0'])[0].status, 'error');
assert.strictEqual(run(['[1,2;3]'])[0].status, 'error'); // rânduri neuniforme
assert.strictEqual(run(['det([1,2;3,4;5,6])'])[0].status, 'error'); // nedreptunghiulară pătrată

// redefinire: valorile de mai sus nu se schimbă retroactiv în alte regiuni? (secvențial)
const seq = run(['x := 2', 'x', 'x := 10', 'x']);
assert.strictEqual(seq[1].value, 2);
assert.strictEqual(seq[3].value, 10);

// formatul exemplului demonstrativ
const demo = run([
  'r := 2.5', 'A := π·r^2', 'A', 'l := 10', 'V := A·l', 'V =',
  'f(x) := x^2 + 2·x + 1', 'f(3)', 'B := [1,2;3,4]', 'det(B)', "B'", 'B^-1',
]);
demo.forEach((d, i) => assert(d.status === 'ok' || d.status === 'definition', `demo[${i}] ${JSON.stringify(d)}`));
approx(demo[5].value, Math.PI * 6.25 * 10);

console.log('test-engine: toate testele au trecut ✔');
console.log('Exemplu formatat:', formatValue(demo[5].value));

// --- unități: afișare curată, GPa, toleranță la egalitate ---
{
  const fmt = (c) => { const r = run(c); const o = r[r.length - 1]; assert.strictEqual(o.status, 'ok', JSON.stringify(o)); return formatValue(o.value); };
  assert.strictEqual(fmt(['2 m * 3 m']), '6 m^2');
  assert.strictEqual(fmt(['q := 10 kN/m', 'L := 5 m', 'q*L']), '50 kN');
  assert.strictEqual(fmt(['F := 10 kN', 'L := 3 m', 'F*L']), '30 kN·m');
  // săgeata grinzii simplu rezemate: 5qL^4/(384EI) = 4.635 mm
  const w = val(['E := 210 GPa', 'I := 8360 cm^4', 'L := 5 m', 'q := 10 kN/m', '5*q*L^4/(384*E*I)'], 4);
  approx(w.si, 0.004635464134, 1e-9);
  assert.strictEqual(w.label, 'm');
  assert.strictEqual(val(['x := 0.1+0.2', 'x==0.3'], 1), 1);
  assert.strictEqual(val(['1 == 2']), 0);
}

// --- funcții matriceale ---
{
  const rowsOf = (c) => val(c).rows;
  const A = 'A := [2,1;1,3]';
  assert.deepStrictEqual(rowsOf(['identity(2)']), [[1, 0], [0, 1]]);
  assert.deepStrictEqual(rowsOf(['zeros(2,3)']), [[0, 0, 0], [0, 0, 0]]);
  assert.deepStrictEqual(rowsOf(['diag([1,2])']), [[1, 0], [0, 2]]);
  assert.strictEqual(val(['trace([1,2;3,4])']), 5);
  assert.strictEqual(val(['norm([3;4])']), 5);
  assert.strictEqual(val(['dot([1;2],[3;4])']), 11);
  assert.deepStrictEqual(rowsOf(['cross([1;0;0],[0;1;0])']), [[0], [0], [1]]);
  assert.strictEqual(val(['rank([1,2;2,4])']), 1);
  assert.strictEqual(val(['rank([1,2;3,4])']), 2);
  const x = rowsOf([A, 'lsolve(A,[1;2])']);
  approx(x[0][0], 0.2); approx(x[1][0], 0.6);
  assert.strictEqual(run(['lsolve([1,2;2,4],[1;2])'])[0].status, 'error'); // singular
  assert.deepStrictEqual(rowsOf(['augment([1;2],[3;4])']), [[1, 3], [2, 4]]);
  assert.deepStrictEqual(rowsOf(['stack([1,2],[3,4])']), [[1, 2], [3, 4]]);
  assert.deepStrictEqual(rowsOf(['submatrix([1,2;3,4],2,2,1,2)']), [[3, 4]]);
  const ev = rowsOf(['eigenvals([2,1;1,3])']);
  approx(ev[0][0], (5 - Math.sqrt(5)) / 2); approx(ev[1][0], (5 + Math.sqrt(5)) / 2);
  assert.strictEqual(run(['eigenvals([1,2;0,1])'])[0].status, 'error'); // nesimetrică
  // matrice cu valori foarte mici (rigidități) nu sunt „singulare”
  approx(val(['det([1e-15,0;0,2e-15])']), 2e-30, 1e-40);
}

// --- „=” ca definiție și mesaje de eroare clare ---
{
  let r = run(['x=89', 'y=10', 'x + y']);
  assert.strictEqual(r[0].status, 'definition');
  assert.strictEqual(r[2].value, 99);
  assert.strictEqual(val(['f(t)=t^2', 'f(3)']), 9);
  assert.strictEqual(val(['x := 2', 'x =']), 2);
  assert.strictEqual(val(['x=3', 'x==3']), 1); // == rămâne comparație
  r = run(['x^2 = 4']);
  assert.strictEqual(r[0].status, 'error');
  assert(/solve\(/.test(r[0].message));
  r = run(['x + 1', 'x = 2']);
  assert(/mai jos/.test(r[0].message), r[0].message);
  r = run(['x = 1/0', 'x + 1']);
  assert(/are o eroare/.test(r[1].message), r[1].message);
}

// ---- etapa 1: rezultate corecte cu unități ----
{
  const show = (...c) => { const x = run(c).pop(); return x.status === 'error' ? 'ERR' : formatValue(x.value); };
  const cases = [
    [['2 cm * 3 cm'], '6 cm^2'],
    [['200 mm * 100 mm'], '20000 mm^2'],
    [['(2 km) * (3 km)'], '6 km^2'],
    [['2 cm * 3 cm * 4 cm'], '24 cm^3'],
    [['5 m / 2 m'], '2.5'],
    [['10 m / 2 s / 2 s'], '2.5 m/s^2'],
    [['10 kN / (200 mm * 1 mm)'], '0.05 kN/mm^2'],
    [['36 km/h'], '36 km/h'],
    [['m := 10', '1/2 m'], '5'], // m variabilă: rămâne (1/2)·m
    [['f(m) := 1/2 m', 'f(10)'], '5'],
    [['integral(1/2 t, t, 0, 2)'], '1'], // t e variabila de integrare, nu tonă
    [['to(10 m / 4 m, m)'], 'ERR'], // raport adimensional, nu metri
    [['to(1 m + 2 m / 2 s * 1 s, m)'], '2 m'],
    [['f(m) := 1/2 m', 'f(4)'], '2'],
    [['to(6 m / 2 m * 1 m, m)'], '3 m'], // „m” ca argument al lui to() rămâne unitate
    [['max(2 m, 50 cm)'], '2 m'],
    [['min(2 m, 50 cm)'], '50 cm'],
    [['min(3 kg, 2)'], 'ERR'],
    [['sum(50 cm)'], '50 cm'],
    [['mean(50 cm)'], '50 cm'],
    [['median(50 cm)'], '50 cm'],
    [['norm(50 cm)'], 'ERR'],
    [['dot(2 m, 3)'], 'ERR'],
    [['sort(50 cm)'], 'ERR'],
  ];
  const bad = cases.map(([c, want]) => [c.join(' ; '), show(...c), want]).filter((x) => x[1] !== x[2]);
  assert.deepStrictEqual(bad, []);
}
console.log('test-engine (unități, etapa 1): ok ✔');

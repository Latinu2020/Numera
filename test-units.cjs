const assert = require('assert');
const E = require('./engine.js');

const show = (...c) => {
  const x = E.evaluateDocument(c.map((s) => ({ type: 'math', content: s }))).pop();
  return x.status === 'error' ? 'ERR' : E.formatValue(x.value).replace(/\n/g, ' | ');
};
const cases = [
  // vectori și matrice
  [['[1 m; 2 m]'], '1 m | 2 m'],
  [['[0; 10 kN]'], '0 kN | 10 kN'],
  [['[1 m; 2 s]'], 'ERR'],
  [['[1 m; 2]'], 'ERR'],
  [['v := [1 m; 2 m]', 'v[2]'], '2 m'],
  [['v := [1 m; 2 m]', '2 v'], '2 m | 4 m'],
  [['v := [1 m; 2 m]', 'v * 3 N'], '3 m·N | 6 m·N'],
  [['v := [1 m; 2 m]', 'v + [50 cm; 50 cm]'], '1.5 m | 2.5 m'],
  [['v := [1 m; 2 m]', 'v + [1;1]'], 'ERR'],
  [['v := [1 m; 2 m]', 'v ./ 2 s'], '0.5 m/s | 1 m/s'],
  [['v := [1 m; 2 m]', '-v'], '-1 m | -2 m'],
  [['v := [1 m; 2 m]', "v'"], '1 m  2 m'],
  [['v := [1 m; 2 m]', 'sum(v)'], '3 m'],
  [['v := [1 m; 3 m]', 'mean(v)'], '2 m'],
  [['v := [3 m; 1 m]', 'sort(v)'], '1 m | 3 m'],
  [['v := [3 m; 1 m]', 'max(v)'], '3 m'],
  [['v := [3 m; 4 m]', 'norm(v)'], '5 m'],
  [['v := [1 m; 2 m]', 'dot(v, [3 N; 4 N])'], '11 m·N'],
  [['v := [1 m; 2 m]', 'to(v, cm)'], '100 cm | 200 cm'],
  [['v := [1 m; 2 m]', 'length(v)'], '2'],
  [['v := [1 m; 2 m]', 'abs(-v)'], '1 m | 2 m'],
  [['v := [1 m; 2 m]', 'sin(v)'], 'ERR'],
  [['v := [1 m; 2 m]', 'v!'], 'ERR'],
  [['linspace(0 m, 2 m, 3)'], '0 m | 1 m | 2 m'],
  [['augment([1 m; 2 m], [3 s; 4 s])'], 'ERR'],
  [['stack([1 m], [2 m])'], '1 m | 2 m'],
  [['K := [2 N/m, 0 N/m; 0 N/m, 4 N/m]', 'F := [10 N; 8 N]', 'lsolve(K, F)'], '5 m | 2 m'],
  [['K := [2 N/m, 0 N/m; 0 N/m, 4 N/m]', 'x := [5 m; 2 m]', 'K * x'], '10 N | 8 N'],
  [['A := [2 m, 0; 0, 3 m]', 'det(A)'], '6 m^2'],
  [['A := [2 m, 0; 0, 4 m]', 'A^-1'], '0.5 1/m  0 1/m | 0 1/m  0.25 1/m'],
  // integrale, derivate, sume, solve
  [['integral(x, x, 0 m, 2 m)'], '2 m^2'],
  [['integral(x, x, 0, 2 m)'], '2 m^2'],
  [['q := 5 kN/m', 'integral(q, x, 0 m, 4 m)'], '20 kN'],
  [['integral(x, x, 1 s, 2 m)'], 'ERR'],
  [['deriv(5 m/s * t, t, 2 s)'], '5 m/s'],
  [['sumrange(k * 1 m, k, 1, 3)'], '6 m'],
  [['prodrange(k, k, 1, 4)'], '24'],
  [['solve(x - 3 m, x, 1 m)'], '3 m'],
  [['solve(x*x == 4 m2, x, 1 m)'], '2 m'],
  [['solve(10 kN / x - 250 MPa, x, 10 mm2)'], '40 mm²'],
  [['solve(x*2 m - 6 m, x, 1)'], '3'],
  [['solve(x - 3 m, x, 1)'], 'ERR'],
  // temperaturi
  [['20 °C'], '20 °C'],
  [['-10 °C'], '-10 °C'],
  [['to(20 °C, K)'], '293.15 K'],
  [['T := 300 K', 'to(T, °C)'], '26.85 °C'],
  [['to(212 °F, °C)'], '100 °C'],
  [['30 °C - 20 °C'], '10 K'],
  [['T := 20 °C', 'T + 5 K'], '298.15 K'],
  [['round(to(300 K, °C))'], '27 °C'],
  [['5 * °C'], 'ERR'],
];
const bad = cases.map(([c, want]) => [c.join(' ; '), show(...c), want]).filter((x) => x[1] !== x[2]);
assert.deepStrictEqual(bad, []);

const plot = E.evaluatePlotData(E.parsePlotSpec('plot(x, y)'), [{ type: 'math', content: 'x := [0 m; 2 m]' }, { type: 'math', content: 'y := to(x, cm)' }]);
assert.deepStrictEqual([plot.xs, plot.series[0].ys, plot.series[0].label], [[0, 2], [0, 200], 'y [cm]']);
console.log('test-units: toate testele au trecut ✔');

// ---- etapa 3: zecimale și antet de document ----
const f = E.formatNumber;
assert.deepStrictEqual(
  [f(Math.PI), f(Math.PI, 2), f(2, 3), f(-0.5, 0), f(0, 2), f(0.0001234, 2), f(1e20, 2), f(-0.001, 2)],
  ['3.141592654', '3.14', '2.000', '-1', '0.00', '0.0001234', '1e+20', '-0.001']
);
const { normalizeDoc } = require('./dataio.js');
assert.deepStrictEqual(normalizeDoc(undefined), { title: '', project: '', author: '', date: '', decimals: null });
assert.deepStrictEqual(normalizeDoc({ title: 'Grindă', author: 5, decimals: 99, x: 1 }), { title: 'Grindă', project: '', author: '5', date: '', decimals: null });
assert.strictEqual(normalizeDoc({ decimals: 3 }).decimals, 3);
console.log('test-units (zecimale și antet): ok ✔');

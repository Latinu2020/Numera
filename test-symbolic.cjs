const assert = require('assert');
const E = require('./engine.js');
const createSymbolic = require('./symbolic.js');

(async () => {
  const run = (...c) => {
    const x = E.evaluateDocument(c.map((s) => ({ type: 'math', content: s })), { lang: 'en' }).pop();
    return x.status === 'error' ? 'ERR' : x.status === 'definition' ? 'def' : E.formatValue(x.value);
  };
  assert.strictEqual(run('diff(x^2, x)'), 'ERR', 'fără motor simbolic: eroare clară, nu rezultat');
  const { ComputeEngine } = await import('@cortex-js/compute-engine');
  E.setSymbolic((L) => createSymbolic(new ComputeEngine(), L));

  const cases = [
    [['diff(x^3, x)'], '3 · x ^ 2'],
    [['diff(x^4, x, 2)'], '12 · x ^ 2'],
    [['a := 7', 'diff(a*x^2, x)'], '2 · a · x'], // variabilele rămân simboluri
    [['integrate(x^2, x)'], '1 / 3 · x ^ 3'],
    [['simplify((x^2-1)/(x-1))'], 'x + 1'],
    [['factor(x^2-5x+6)'], '(x - 3) · (x - 2)'],
    [['symsolve(x^2-5x+6, x)'], '[3;2]'],
    [['symsolve(a*x+b == 0, x)'], '[-b / a]'],
    // folosit într-o definiție sau într-un calcul
    [['g(x) := diff(x^3, x)', 'g(2)'], '12'],
    [['f(t) := t^2', 'diff(f(x), x)'], '2 · x'],
    [['1 + diff(x^2, x)'], 'ERR'], // x nu are valoare
    [['x := 4', '1 + diff(x^2, x)'], '9'],
    [['r := symsolve(x^2-4, x)', 'r[1] + r[2]'], '0'],
    [['symsolve(x^4-16, x)'], '[-2;2]'], // rădăcinile complexe sunt omise
    [['integrate(tan(x), x)'], 'ln(abs(1 / cos(x)))'],
    // fără rezultat inventat
    [['integrate(x^x, x)'], 'ERR'],
    [['diff(x*2 m, x)'], 'ERR'],
    [['diff([1;2], x)'], 'ERR'],
    [['symsolve(x^2+1, x)'], 'ERR'],
    [['symsolve(sin(x)-x/2, x)'], 'ERR'],
    // funcția utilizatorului cu același nume are prioritate
    [['expand(x) := x + 1', 'expand(2)'], '3'],
  ];
  const bad = cases.map(([c, want]) => [c.join(' ; '), run(...c), want]).filter((x) => x[1] !== x[2]);
  assert.deepStrictEqual(bad, []);

  // verificarea numerică respinge un motor care greșește
  E.setSymbolic(() => () => [{ kind: 'var', name: 'x' }]);
  for (const line of ['diff(x^2, x)', 'integrate(x^2, x)', 'simplify(2x)', 'symsolve(x-5, x)']) assert.strictEqual(run(line), 'ERR', line);
  console.log('test-symbolic: toate testele au trecut ✔');
})().catch((e) => { console.error(e); process.exit(1); });

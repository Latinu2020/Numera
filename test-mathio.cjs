const assert = require('assert');
const E = require('./engine.js');
const { latexToLinear, linearToLatex } = require('./mathio.js');

// ce produce editorul când tastezi → ce calculează motorul
const typed = [
  ['x\\coloneq 5', 'x:=5'],
  ['A\\coloneq\\pi\\cdot r^2', 'A:=π*r^2'],
  ['\\pi r^2', 'π r^2'],
  ['\\frac{F}{A}', 'F/A'],
  ['\\frac{10\\:kN}{200\\:mm}', '(10 kN)/(200 mm)'],
  ['2\\cdot\\frac{a}{b}', '2*(a/b)'],
  ['x\\coloneq\\frac{1}{2}', 'x:=1/2'],
  ['\\frac{1}{2}m', '(1/2)m'],
  ['\\sqrt{\\left(2\\right)}', 'sqrt(2)'],
  ['\\sqrt[3]{8}', '8^(1/3)'],
  ['10^{-3}', '10^(-3)'],
  ['\\left|-2\\right|', 'abs(-2)'],
  ['f\\left(x\\right)\\coloneq\\sin\\left(x\\right)+x^2', 'f(x):=sin(x)+x^2'],
  ['v_{max}', 'v_max'],
  ['20\\:\\degree C', '20 °C'],
  ['B^{\\prime}', "B'"],
  ['a\\le3', 'a<=3'],
  ['\\begin{bmatrix}1 & 2\\\\ 3 & 4\\end{bmatrix}', '[1,2;3,4]'],
  ['\\operatorname{\\mathrm{mm}}', 'mm'],
];
for (const [latex, linear] of typed) assert.strictEqual(latexToLinear(latex), linear, latex);
for (const bad of ['\\int_0^1x', '\\sum x', '\\placeholder{}', '\\frac{1}{', '\\infty']) assert.throws(() => latexToLinear(bad), /tradus/, bad);

// foaie existentă → editor 2D → înapoi: același rezultat
const sheet = ['r := 2.5', 'A := π·r^2', 'f(x) := x^2 + 2x', 'f(3)', 'L := 1500 mm', 'to(L, m)', 'v := 36 km/h', 'to(v, m/s)', '10 kN / (200 mm * 1 mm)', '(1+2)*3', '5 - (3 - 1)', '-2^2', '(-2)^2', '(1/2)^2', '1/2 r', '2 m^2', 'sqrt(2)', 'B := [1,2;3,4]', "B'", 'det(B)', 'B[2,1]', '5!', 'T := -10 °C', 'to(T, °C)', 'solve(x^2-2, x, 1)', 'integral(x^2, x, 0, 1)', 'abs(-2)', 'α_1 := 3', '2 <= 3', 'A =', 'k := 1..10'];
const regions = (list) => list.map((content) => ({ type: 'math', content }));
const results = (list) => E.evaluateDocument(regions(list)).map((r) => [r.status, E.formatValue(r.value)]);
const converted = sheet.map((line) => {
  const latex = linearToLatex(line);
  assert.notStrictEqual(latex, null, `nu intră în editorul 2D: ${line}`);
  return latexToLinear(latex);
});
assert.deepStrictEqual(results(converted), results(sheet));

// ce nu poate fi reprezentat fidel rămâne în modul text
for (const line of ['a .* b', '0:0.5:2', '((', 'x := @']) assert.strictEqual(linearToLatex(line), null, line);
console.log('test-mathio: toate testele au trecut ✔');

// ce se vede = ce se calculează: „2^10” în LaTeX înseamnă 2¹ urmat de 0
assert.strictEqual(latexToLinear('2^10+1'), '2^1 0+1');
assert.strictEqual(latexToLinear('2^{10}+1'), '2^10+1');
assert.strictEqual(latexToLinear('x^2y'), 'x^2 y');
assert.strictEqual(latexToLinear('r_10'), 'r_1 0');
console.log('test-mathio (exponent și indice): ok ✔');

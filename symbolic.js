/* Calcul simbolic: traducere arbore Numera ↔ MathJSON pentru Compute Engine.
 * Variabilele primesc nume neutre (v0, v1…), ca să nu fie confundate cu constante. */
(function (global) {
  'use strict';

  const OPS = { '+': 'Add', '-': 'Subtract', '*': 'Multiply', '.*': null, '/': 'Divide', '^': 'Power' };
  const FN = { sin: 'Sin', cos: 'Cos', tan: 'Tan', asin: 'Arcsin', acos: 'Arccos', atan: 'Arctan', sinh: 'Sinh', cosh: 'Cosh', tanh: 'Tanh', sqrt: 'Sqrt', exp: 'Exp', ln: 'Ln', abs: 'Abs' };
  const FN_BACK = { ...Object.fromEntries(Object.entries(FN).map(([k, v]) => [v, k])) };

  function createSymbolic(ce, L) {
    const cache = new Map();
    const box = (json) => (ce.expr ? ce.expr(json) : ce.box(json));

    // op: diff | integrate | simplify | expand | factor | symsolve. Întoarce o listă de arbori Numera.
    return function run(op, ast, variable, order) {
      const key = JSON.stringify([op, ast, variable, order]);
      if (cache.has(key)) return cache.get(key);
      const names = [];
      const symbol = (name) => {
        if (!names.includes(name)) names.push(name);
        return `v${names.indexOf(name)}`;
      };
      const cannot = () => new Error(L('Calcul simbolic: nu pot da un rezultat pentru această expresie', 'Symbolic: no result available for this expression'));

      function out(n) {
        switch (n.kind) {
          case 'num': return n.value;
          case 'var': return n.name === 'pi' || n.name === 'π' ? 'Pi' : n.name === 'e' && n.name !== variable ? 'ExponentialE' : symbol(n.name);
          case 'neg': return ['Negate', out(n.arg)];
          case 'bin':
            if (!OPS[n.op]) break;
            return [OPS[n.op], out(n.left), out(n.right)];
          case 'cmp':
            if (n.op !== '==') break;
            return ['Equal', out(n.left), out(n.right)];
          case 'call':
            if (n.name === 'log' || n.name === 'log10') return ['Log', out(n.args[0]), 10];
            if (FN[n.name] && n.args.length === 1) return [FN[n.name], out(n.args[0])];
            break;
          default: break;
        }
        throw new Error(L('Calculul simbolic acceptă numai numere, variabile, operații aritmetice și funcții elementare', 'Symbolic operations accept only numbers, variables, arithmetic and elementary functions'));
      }

      const num = (value) => (value < 0 ? { kind: 'neg', arg: { kind: 'num', value: -value } } : { kind: 'num', value });
      const bin = (o, left, right) => ({ kind: 'bin', op: o, left, right });
      const call = (name, ...args) => ({ kind: 'call', name, args });
      function back(j) {
        if (typeof j === 'number') return num(j);
        if (typeof j === 'object' && !Array.isArray(j) && j.num !== undefined && Number.isFinite(Number(j.num))) return num(Number(j.num));
        if (typeof j === 'string') {
          if (j === 'Pi') return { kind: 'var', name: 'π' };
          if (j === 'ExponentialE') return { kind: 'var', name: 'e' };
          const m = /^v(\d+)$/.exec(j);
          if (m && names[m[1]] !== undefined) return { kind: 'var', name: names[m[1]] };
          throw cannot();
        }
        if (!Array.isArray(j)) throw cannot();
        const [head, ...a] = j;
        const fold = (o) => a.map(back).reduce((x, y) => (o === '+' && y.kind === 'neg' ? bin('-', x, y.arg) : bin(o, x, y)));
        if (head === 'Add') return fold('+');
        if (head === 'Multiply') return fold('*');
        if (head === 'Subtract') return fold('-');
        if (head === 'Divide' || head === 'Rational') return bin('/', back(a[0]), back(a[1]));
        if (head === 'Power') return bin('^', back(a[0]), back(a[1]));
        if (head === 'Square') return bin('^', back(a[0]), num(2));
        if (head === 'Negate') return { kind: 'neg', arg: back(a[0]) };
        if (head === 'Sec') return bin('/', num(1), call('cos', back(a[0])));
        if (head === 'Csc') return bin('/', num(1), call('sin', back(a[0])));
        if (head === 'Cot') return bin('/', num(1), call('tan', back(a[0])));
        if (head === 'Root') return bin('^', back(a[0]), bin('/', num(1), back(a[1])));
        if (head === 'Log' && (a.length === 1 || a[1] === 10)) return call('log', back(a[0]));
        if (head === 'Log') return bin('/', call('ln', back(a[0])), call('ln', back(a[1])));
        if (FN_BACK[head] && a.length === 1) return call(FN_BACK[head], back(a[0]));
        throw cannot(); // Erf, Sign, numere complexe, integrale neevaluate etc.
      }

      const input = out(ast);
      const v = variable === undefined ? undefined : symbol(variable);
      let results;
      if (op === 'diff') {
        let e = input;
        for (let i = 0; i < order; i++) e = box(['D', e, v]).evaluate().json;
        results = [e];
      } else if (op === 'integrate') results = [box(['Integrate', input, v]).evaluate().json];
      else if (op === 'simplify') results = [box(input).simplify().json];
      else if (op === 'expand') results = [box(['Expand', input]).evaluate().json];
      else if (op === 'factor') results = [box(['Factor', input]).evaluate().json];
      else {
        const equation = input[0] === 'Equal' ? input : ['Equal', input, 0];
        // numai soluții reale: Numera nu are numere complexe
        results = (box(equation).solve(v) || []).map((s) => s.json).filter((j) => !/"Complex"|ImaginaryUnit/.test(JSON.stringify(j)));
        if (!results.length) throw new Error(L('symsolve: nu găsesc o soluție reală exactă — folosește solve(expresie, variabilă, aproximație)', 'symsolve: no exact real solution found — use solve(expression, variable, guess)'));
      }
      const asts = results.map(back);
      cache.set(key, asts);
      return asts;
    };
  }

  global.createSymbolic = createSymbolic;
  if (typeof module !== 'undefined' && module.exports) module.exports = createSymbolic;
})(typeof window !== 'undefined' ? window : globalThis);

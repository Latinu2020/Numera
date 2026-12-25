/*
 * Motor de calcul v2 — foaie numerică tip Mathcad.
 * Valori: numere, matrice {matrix,rows} și cantități cu unități
 * {quantity:true, si, dims, label, factor} (valoarea internă e mereu în SI).
 *
 * Limbă mesaje eroare: RO implicit, EN cu {lang:'en'}.
 */
(function (global) {
  'use strict';

  let LOCALE = 'ro';
  const L = (ro, en) => (LOCALE === 'en' ? en : ro);

  // ---------- Tokenizer ----------
  function tokenize(src) {
    const tokens = [];
    let i = 0;
    const push = (type, text, value) => tokens.push({ type, text, value });
    while (i < src.length) {
      const ch = src[i];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') { i++; continue; }
      if (src.startsWith(':=', i)) { push('assign', ':='); i += 2; continue; }
      if (src.startsWith('..', i)) { push('op', '..'); i += 2; continue; }
      if (src.startsWith('.*', i) || src.startsWith('./', i) || src.startsWith('.^', i)) {
        push('op', src.slice(i, i + 2)); i += 2; continue;
      }
      if (src.startsWith('<=', i) || src.startsWith('>=', i) || src.startsWith('==', i) || src.startsWith('!=', i)) {
        push('op', src.slice(i, i + 2)); i += 2; continue;
      }
      if (ch === '°') {
        const temp = /[CF]/.test(src[i + 1] || '') ? src[i + 1] : '';
        push('ident', 'deg' + temp);
        i += temp ? 2 : 1;
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        let j = i;
        while (/[0-9]/.test(src[j] || '')) j++;
        if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) {
          j++;
          while (/[0-9]/.test(src[j] || '')) j++;
        }
        if (/[eE]/.test(src[j] || '')) {
          j++;
          if (/[+-]/.test(src[j] || '')) j++;
          if (!/[0-9]/.test(src[j] || '')) throw new Error(L(`Număr invalid în: „${src}”`, `Invalid number in: "${src}"`));
          while (/[0-9]/.test(src[j] || '')) j++;
        }
        const text = src.slice(i, j);
        const value = Number(text);
        if (Number.isNaN(value)) throw new Error(L(`Număr invalid: „${text}”`, `Invalid number: "${text}"`));
        push('num', text, value);
        i = j;
        continue;
      }
      if (/[A-Za-z_À-ÖØ-öø-ÿΑ-Ωα-ωµΩ]/.test(ch)) {
        let j = i;
        while (/[A-Za-z0-9_À-ÖØ-öø-ÿΑ-Ωα-ωµΩ]/.test(src[j] || '')) j++;
        push('ident', src.slice(i, j));
        i = j;
        continue;
      }
      if (ch === '·' || ch === '×' || ch === '*') { push('op', '*'); i++; continue; }
      if (ch === '÷' || ch === '/') { push('op', '/'); i++; continue; }
      if (ch === '−') { push('op', '-'); i++; continue; }
      if ('+-^()[],;<>:|'.includes(ch) || ch === "'" || ch === '!') { push('op', ch); i++; continue; }
      if (ch === '=') { push('eq', '='); i++; continue; }
      throw new Error(L(`Caracter neașteptat: „${ch}”`, `Unexpected character: "${ch}"`));
    }
    tokens.push({ type: 'eof', text: '' });
    return tokens;
  }

  // ---------- Parser ----------
  function Parser(tokens, shadow) { this.tokens = tokens; this.pos = 0; this.shadow = shadow || new Set(); }
  // „2 m” = o cantitate: se leagă mai strâns decât * și /, dacă „m” nu e variabilă.
  // shortcut: variabilele din integral/solve care au nume de unitate nu sunt excluse; de extins în etapa 2.
  Parser.prototype.startsUnit = function () {
    const t = this.peek();
    return t.type === 'ident' && Object.prototype.hasOwnProperty.call(UNIT_DEFS, t.text) && !this.shadow.has(t.text) && this.peekAt(1).text !== '(';
  };
  Parser.prototype.peek = function () { return this.tokens[this.pos]; };
  Parser.prototype.peekAt = function (n) { return this.tokens[this.pos + n]; };
  Parser.prototype.next = function () { return this.tokens[this.pos++]; };
  Parser.prototype.expect = function (text) {
    const t = this.next();
    if (t.text !== text) throw new Error(L(`Se aștepta „${text}”, s-a primit „${t.text || 'final de expresie'}”`, `Expected "${text}", got "${t.text || 'end of expression'}"`));
    return t;
  };
  Parser.prototype.isOp = function (text) {
    const t = this.peek();
    return (t.type === 'op' || t.type === 'assign') && t.text === text;
  };
  Parser.prototype.parseExpression = function () { return this.parseRange(); };

  Parser.prototype.parseRange = function () {
    const left = this.parseComparison();
    if (this.isOp('..')) {
      this.next();
      const right = this.parseComparison();
      if (this.isOp(':')) {
        this.next();
        return { kind: 'range', start: left, step: right, end: this.parseComparison() };
      }
      return { kind: 'range', start: left, step: null, end: right };
    }
    if (this.isOp(':')) {
      this.next();
      const step = this.parseComparison();
      if (this.isOp('..') || this.isOp(':')) this.next();
      else throw new Error(L('Intervalul cu pas trebuie de forma a:pas:b', 'Stepped range must be of the form a:step:b'));
      return { kind: 'range', start: left, step, end: this.parseComparison() };
    }
    return left;
  };

  Parser.prototype.parseComparison = function () {
    let left = this.parseAddSub();
    for (;;) {
      const t = this.peek();
      if (t.type === 'op' && ['<', '>', '<=', '>=', '==', '!='].includes(t.text)) {
        this.next();
        left = { kind: 'cmp', op: t.text, left, right: this.parseAddSub() };
      } else break;
    }
    return left;
  };

  Parser.prototype.parseAddSub = function () {
    let left = this.parseMulDiv();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.next().text;
      left = { kind: 'bin', op, left, right: this.parseMulDiv() };
    }
    return left;
  };

  Parser.prototype.startsPrimary = function () {
    const t = this.peek();
    return t.type === 'num' || t.type === 'ident' || t.text === '(' || t.text === '[';
  };

  Parser.prototype.parseMulDiv = function () {
    let left = this.parseUnary();
    for (;;) {
      const t = this.peek();
      if (t.type === 'op' && ['*', '/', '.*', './'].includes(t.text)) {
        this.next();
        left = { kind: 'bin', op: t.text, left, right: this.parseUnary() };
      } else if (this.startsPrimary()) {
        left = { kind: 'bin', op: '*', left, right: this.parseUnary(), implicit: true };
      } else break;
    }
    return left;
  };

  // „20 °C” e o temperatură absolută (scală cu origine decalată), nu 20 × o unitate.
  Parser.prototype.startsTemp = function (n) {
    const t = this.peekAt(n || 0);
    return !!t && t.type === 'ident' && Object.prototype.hasOwnProperty.call(TEMPS, t.text) && !this.shadow.has(t.text);
  };

  Parser.prototype.parseUnary = function () {
    if (this.isOp('-') && this.peekAt(1).type === 'num' && this.startsTemp(2)) {
      this.next();
      const value = -this.next().value;
      return { kind: 'temp', value, unit: this.next().text };
    }
    if (this.isOp('-')) { this.next(); return { kind: 'neg', arg: this.parseUnary() }; }
    if (this.isOp('+')) { this.next(); return this.parseUnary(); }
    return this.parsePower();
  };

  Parser.prototype.parsePower = function () {
    let base = this.parsePostfix();
    if (base.kind === 'num' && this.startsTemp()) return { kind: 'temp', value: base.value, unit: this.next().text };
    if (base.kind === 'num' && this.startsUnit()) return { kind: 'bin', op: '*', left: base, right: this.parsePower(), implicit: true };
    if (this.isOp('^')) {
      this.next();
      return { kind: 'bin', op: '^', left: base, right: this.parseUnary() };
    }
    // operații elementwise-la-putere .^ tratate ca bin în MulDiv? (caz rar) — .^ aici:
    if (this.isOp('.^')) {
      this.next();
      return { kind: 'bin', op: '.^', left: base, right: this.parseUnary() };
    }
    return base;
  };

  Parser.prototype.parsePostfix = function () {
    let node = this.parsePrimary();
    for (;;) {
      if (this.isOp('!')) { this.next(); node = { kind: 'fact', arg: node }; }
      else if (this.isOp("'")) { this.next(); node = { kind: 'transpose', arg: node }; }
      else if (this.isOp('[')) {
        this.next();
        const indices = [];
        for (;;) {
          indices.push(this.parseComparison());
          if (this.isOp(',')) { this.next(); continue; }
          break;
        }
        this.expect(']');
        node = { kind: 'index', target: node, indices };
      } else break;
    }
    return node;
  };

  Parser.prototype.parsePrimary = function () {
    const t = this.next();
    if (t.type === 'num') return { kind: 'num', value: t.value };
    if (t.type === 'ident') {
      const name = t.text;
      if (this.isOp('(')) {
        this.next();
        const args = [];
        if (!this.isOp(')')) {
          for (;;) {
            args.push(this.parseExpression());
            if (this.isOp(',')) { this.next(); continue; }
            break;
          }
        }
        this.expect(')');
        return { kind: 'call', name, args };
      }
      return { kind: 'var', name };
    }
    if (t.text === '(') {
      const inner = this.parseExpression();
      this.expect(')');
      return inner;
    }
    if (t.text === '[') {
      const rows = [];
      let row = [];
      if (!this.isOp(']')) {
        for (;;) {
          row.push(this.parseExpression());
          if (this.isOp(',')) { this.next(); continue; }
          if (this.isOp(';')) { this.next(); rows.push(row); row = []; continue; }
          break;
        }
      }
      rows.push(row);
      this.expect(']');
      return { kind: 'matrix', rows };
    }
    throw new Error(L(`Expresie incompletă — s-a primit „${t.text || 'final de expresie'}”`, `Incomplete expression — got "${t.text || 'end of expression'}"`));
  };

  function ensureEof(parser) {
    if (parser.peek().type !== 'eof') {
      throw new Error(L(`Text suplimentar neașteptat: „${parser.peek().text}”`, `Unexpected extra text: "${parser.peek().text}"`));
    }
  }

  function parseWith(tokens, shadow) { return new Parser(tokens, shadow); }

  // Numele legate (variabila din integral/solve/plot, parametrii) nu sunt unități: „integral(1/2 t, t, 0, 1)”.
  function boundNames(tokens) {
    const between = (i, a, b) => tokens[i - 1].text === a && tokens[i + 1].text === b;
    return tokens.filter((t, i) => i > 0 && t.type === 'ident' && (between(i, ',', ',') || between(i, '|', '='))).map((t) => t.text);
  }

  // „nume = expresie” și „f(x) = expresie” sunt definiții (ca „:=”), pentru cine vine din Excel/calculator.
  // „expresie =” (fără dreapta) afișează valoarea, ca în Mathcad.
  function toDefinition(node, body) {
    if (node.kind === 'var') return { type: 'define-var', name: node.name, body };
    if (node.kind === 'call' && node.args.every((a) => a.kind === 'var')) {
      return { type: 'define-func', name: node.name, params: node.args.map((a) => a.name), body };
    }
    if (node.kind === 'call') throw new Error(L('Parametrii funcției trebuie să fie nume simple, ex. f(x)', 'Function parameters must be simple names, e.g. f(x)'));
    return null;
  }

  function parseLine(src, defined) {
    const tokens = tokenize(src.trim());
    const parser = parseWith(tokens, new Set([...(defined || []), ...boundNames(tokens)]));
    const node = parser.parseExpression();
    const t = parser.peek().type;
    if (t === 'assign' || t === 'eq') {
      parser.next();
      if (t === 'eq' && parser.peek().type === 'eof') return { type: 'eval', body: node };
      if (node.kind === 'call') node.args.forEach((a) => parser.shadow.add(a.name));
      const body = parser.parseExpression();
      ensureEof(parser);
      const def = toDefinition(node, body);
      if (def) return def;
      if (t === 'assign') throw new Error(L('Pe partea stângă a lui := trebuie un nume sau o funcție, ex. x := 5 ori f(x) := x^2', 'Left side of := must be a name or function, e.g. x := 5 or f(x) := x^2'));
      const lhs = astToPlain(node), rhs = astToPlain(body);
      throw new Error(L(
        `Ecuația nu se rezolvă singură. Scrie: solve(${lhs} - (${rhs}), x, 1) — cu variabila necunoscută și o aproximație`,
        `An equation is not solved automatically. Write: solve(${lhs} - (${rhs}), x, 1) — with the unknown variable and a guess`));
    }
    ensureEof(parser);
    return { type: 'eval', body: node };
  }

  function parseExpressionString(src) {
    const parser = parseWith(tokenize(src.trim()));
    const node = parser.parseExpression();
    ensureEof(parser);
    return node;
  }

  // ---------- Valori de bază ----------
  const isMatrix = (v) => typeof v === 'object' && v !== null && v.matrix === true;
  const isNum = (v) => typeof v === 'number';
  const isQuantity = (v) => typeof v === 'object' && v !== null && v.quantity === true;
  const mat = (rows) => ({ matrix: true, rows });

  function checkNum(v) {
    if (typeof v !== 'number' || Number.isNaN(v)) throw new Error(L('Rezultat nedefinit (NaN) — verifică domeniul de calcul', 'Undefined result (NaN) — check the calculation domain'));
    if (!Number.isFinite(v)) throw new Error(L('Rezultat infinit', 'Infinite result'));
    return v;
  }

  function shape(rows) {
    const cols = rows.length ? rows[0].length : 0;
    for (const r of rows) if (r.length !== cols) throw new Error(L('Matricea trebuie să aibă toate rândurile de aceeași lungime', 'Matrix rows must all have the same length'));
    return { r: rows.length, c: cols };
  }

  function toMatrix(v) {
    // Plasă de siguranță: o operație care nu știe de unități dă eroare, nu le pierde.
    if (isMatrix(v) && v.dims) throw new Error(L('Operația nu suportă încă matrice cu unități', 'This operation does not support matrices with units yet'));
    if (isMatrix(v)) return v.rows;
    if (isNum(v)) return [[v]];
    throw new Error(L('Se aștepta o valoare numerică', 'Expected a numeric value'));
  }

  // ---------- Unități de măsură ----------
  // dims: exponenti pe L(length) M(mass) T(time) I(current) A(angle) Θ(temp)
  const UNIT_DEFS = {
    m: [1, { L: 1 }, 'm'], mm: [0.001, { L: 1 }, 'mm'], cm: [0.01, { L: 1 }, 'cm'],
    km: [1000, { L: 1 }, 'km'], in: [0.0254, { L: 1 }, 'in'], inch: [0.0254, { L: 1 }, 'in'],
    ft: [0.3048, { L: 1 }, 'ft'], yd: [0.9144, { L: 1 }, 'yd'], mi: [1609.344, { L: 1 }, 'mi'],
    s: [1, { T: 1 }, 's'], ms: [0.001, { T: 1 }, 'ms'], min: [60, { T: 1 }, 'min'],
    h: [3600, { T: 1 }, 'h'], day: [86400, { T: 1 }, 'day'],
    kg: [1, { M: 1 }, 'kg'], g: [0.001, { M: 1 }, 'g'], lb: [0.45359237, { M: 1 }, 'lb'],
    oz: [0.028349523, { M: 1 }, 'oz'], tonne: [1000, { M: 1 }, 't'], t: [1000, { M: 1 }, 't'],
    N: [1, { M: 1, L: 1, T: -2 }, 'N'], kN: [1000, { M: 1, L: 1, T: -2 }, 'kN'], MN: [1e6, { M: 1, L: 1, T: -2 }, 'MN'], daN: [10, { M: 1, L: 1, T: -2 }, 'daN'],
    lbf: [4.448221615, { M: 1, L: 1, T: -2 }, 'lbf'],
    Pa: [1, { M: 1, L: -1, T: -2 }, 'Pa'], kPa: [1000, { M: 1, L: -1, T: -2 }, 'kPa'],
    MPa: [1e6, { M: 1, L: -1, T: -2 }, 'MPa'], GPa: [1e9, { M: 1, L: -1, T: -2 }, 'GPa'], bar: [1e5, { M: 1, L: -1, T: -2 }, 'bar'],
    psi: [6894.757, { M: 1, L: -1, T: -2 }, 'psi'], atm: [101325, { M: 1, L: -1, T: -2 }, 'atm'],
    J: [1, { M: 1, L: 2, T: -2 }, 'J'], kJ: [1000, { M: 1, L: 2, T: -2 }, 'kJ'], MJ: [1e6, { M: 1, L: 2, T: -2 }, 'MJ'],
    cal: [4.184, { M: 1, L: 2, T: -2 }, 'cal'], kcal: [4184, { M: 1, L: 2, T: -2 }, 'kcal'],
    kWh: [3.6e6, { M: 1, L: 2, T: -2 }, 'kWh'],
    W: [1, { M: 1, L: 2, T: -3 }, 'W'], kW: [1000, { M: 1, L: 2, T: -3 }, 'kW'], MW: [1e6, { M: 1, L: 2, T: -3 }, 'MW'],
    hp: [745.699872, { M: 1, L: 2, T: -3 }, 'hp'],
    Hz: [1, { T: -1 }, 'Hz'], kHz: [1000, { T: -1 }, 'kHz'], MHz: [1e6, { T: -1 }, 'MHz'],
    L: [0.001, { L: 3 }, 'L'], mL: [1e-6, { L: 3 }, 'mL'], gal: [0.003785411784, { L: 3 }, 'gal'],
    m2: [1, { L: 2 }, 'm²'], cm2: [1e-4, { L: 2 }, 'cm²'], mm2: [1e-6, { L: 2 }, 'mm²'], km2: [1e6, { L: 2 }, 'km²'],
    m3: [1, { L: 3 }, 'm³'], cm3: [1e-6, { L: 3 }, 'cm³'], mm3: [1e-9, { L: 3 }, 'mm³'], km3: [1e9, { L: 3 }, 'km³'],
    deg: [Math.PI / 180, { A: 1 }, '°'], rad: [1, { A: 1 }, 'rad'],
    V: [1, { M: 1, L: 2, T: -3, I: -1 }, 'V'], Aunit: [1, { I: 1 }, 'A'],
    Ohm: [1, { M: 1, L: 2, T: -3, I: -2 }, 'Ω'], ohm: [1, { M: 1, L: 2, T: -3, I: -2 }, 'Ω'],
    K: [1, { 'Θ': 1 }, 'K'],
  };
  // 'A' ca unitate de curent doar dacă nu e definită variabila A (variabilele au prioritate)
  UNIT_DEFS.A = UNIT_DEFS.Aunit;

  // [factor, decalaj, etichetă]: K = valoare · factor + decalaj. Valoarea internă rămâne în K.
  const TEMPS = { degC: [1, 273.15, '°C'], degF: [5 / 9, 459.67 * 5 / 9, '°F'] };

  const DIM_ORDER = [['M', 'kg'], ['L', 'm'], ['T', 's'], ['I', 'A'], ['A', 'rad'], ['Θ', 'K']];

  function dimsIsZero(d) { return Object.values(d).every((v) => Math.abs(v) < 1e-12); }
  function dimsEqual(a, b) {
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) if (Math.abs((a[k] || 0) - (b[k] || 0)) > 1e-12) return false;
    return true;
  }
  function dimsCombine(a, b, sign, scale) {
    const out = {};
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) {
      const v = ((a ? a[k] || 0 : 0) + sign * (b ? b[k] || 0 : 0)) * (scale === undefined ? 1 : scale);
      if (Math.abs(v) > 1e-12) out[k] = v;
    }
    return out;
  }
  // Dimensiuni cu nume SI propriu: afișate ca N, Pa, J, W în loc de kg·m/s^-2 etc.
  const NAMED_DIMS = [
    ['N', { M: 1, L: 1, T: -2 }], ['Pa', { M: 1, L: -1, T: -2 }],
    ['J', { M: 1, L: 2, T: -2 }], ['W', { M: 1, L: 2, T: -3 }],
  ];
  function dimsLabel(dims) {
    if (dimsIsZero(dims)) return '';
    for (const [name, d] of NAMED_DIMS) if (dimsEqual(dims, d)) return name;
    const num = [], den = [];
    for (const [key, sym] of DIM_ORDER) {
      const e = dims[key] || 0;
      if (Math.abs(e) < 1e-12) continue;
      const s = Math.abs(e) === 1 ? sym : `${sym}^${trimExp(e)}`;
      (e > 0 ? num : den).push(s);
    }
    return (num.join('·') || '1') + (den.length ? '/' + den.join('·') : '');
  }
  function trimExp(e) { return Number.isInteger(e) ? String(e) : String(Math.round(e * 1000) / 1000); }

  // O matrice cu unități are o singură unitate: {matrix, rows (în SI), dims, label, factor}.
  const isUnitMatrix = (v) => isMatrix(v) && !!v.dims;
  const hasUnit = (v) => isQuantity(v) || isUnitMatrix(v);
  const dimsOf = (v) => (hasUnit(v) ? v.dims : {});
  const plain = (v) => (isQuantity(v) ? v.si : isUnitMatrix(v) ? mat(v.rows) : v);
  const unitOf = (v) => (hasUnit(v) ? { quantity: true, si: v.factor || 1, dims: v.dims, label: v.label, factor: v.factor || 1 } : 1);
  // Pune unitatea u (o cantitate, sau 1 = adimensional) peste o valoare calculată în SI.
  function attach(val, u) {
    if (!isQuantity(u)) return val;
    if (isNum(val)) return quantityResult(val, u.dims, u.label, u.factor);
    return { matrix: true, rows: val.rows, dims: u.dims, label: u.label, factor: u.factor };
  }
  const displayNumber = (v, si) => (v.show ? (si - v.show[1]) / v.show[0] : si / (v.factor || 1));
  const displayUnit = (v) => (v.show ? v.show[2] : v.label || '');

  // Verifică dacă valorile au aceeași dimensiune (un 0 simplu e compatibil cu orice) și întoarce unitatea.
  function commonUnit(values, what) {
    const first = values.find(hasUnit);
    if (!first) return 1;
    for (const v of values) {
      if (v !== 0 && !dimsEqual(dimsOf(v), first.dims)) {
        throw new Error(L(`${what}: unități incompatibile (${dimsLabel(first.dims)} și ${dimsLabel(dimsOf(v)) || 'fără unitate'})`, `${what}: incompatible units (${dimsLabel(first.dims)} and ${dimsLabel(dimsOf(v)) || 'dimensionless'})`));
      }
    }
    return unitOf(first);
  }

  // Matrice din valori scalare (numere sau cantități).
  function packMatrix(rows) {
    const flat = rows.flat();
    const out = mat(rows.map((row) => row.map(plain)));
    shape(out.rows);
    const u = commonUnit(flat, L('Matrice', 'Matrix'));
    if (!isQuantity(u)) return out;
    const res = attach(out, u);
    const show = flat.find(hasUnit).show;
    if (show && flat.every((v) => v.show && v.show[2] === show[2])) res.show = show;
    return res;
  }

  function unitMatrixBin(op, a, b) {
    if (op === '+' || op === '-') {
      if (!dimsEqual(dimsOf(a), dimsOf(b))) throw new Error(L(`Imposibil de adunat/scăzut unități diferite: ${dimsLabel(dimsOf(a)) || 'fără unitate'} vs ${dimsLabel(dimsOf(b)) || 'fără unitate'}`, `Cannot add/subtract different units: ${dimsLabel(dimsOf(a)) || 'dimensionless'} vs ${dimsLabel(dimsOf(b)) || 'dimensionless'}`));
      return attach(applyBin(op, plain(a), plain(b)), unitOf(hasUnit(a) ? a : b));
    }
    if (op === '^' || op === '.^') {
      if (hasUnit(b) || (hasUnit(a) && isMatrix(b))) throw new Error(L('Exponentul unei valori cu unitate trebuie să fie un număr', 'The exponent of a value with units must be a number'));
      return attach(applyBin(op, plain(a), b), hasUnit(a) ? power(unitOf(a), b) : 1);
    }
    if (['*', '/', '.*', './'].includes(op)) return attach(applyBin(op, plain(a), plain(b)), applyBin(op.slice(-1), unitOf(a), unitOf(b)));
    throw new Error(L(`Operator nesuportat: ${op}`, `Unsupported operator: ${op}`));
  }

  function makeUnit(name) {
    const def = UNIT_DEFS[name];
    if (!def) return null;
    return { quantity: true, si: def[0], dims: { ...def[1] }, label: def[2], factor: def[0] };
  }

  function unwrap(v) {
    // cantitate adimensională -> număr simplu (compatibilitate v1)
    if (isQuantity(v) && dimsIsZero(v.dims)) return v.si;
    return v;
  }
  function asNumber(v, what) {
    v = unwrap(v);
    if (isNum(v) && !isQuantity(v)) return v;
    if (isQuantity(v)) throw new Error(L(`${what || 'Valoarea'} are unitate (${dimsLabel(v.dims)}) — aici e necesară o valoare fără unitate`, `${what || 'Value'} has units (${dimsLabel(v.dims)}) — a dimensionless value is required here`));
    throw new Error(L('Se aștepta un număr', 'Expected a number'));
  }
  function plainValue(v) {
    // număr „de afișat/plotat”: pentru cantități, valoarea în unitatea etichetei
    if (isQuantity(v)) return v.si / (v.factor || 1);
    return v;
  }

  // Simplifică o etichetă compusă: „kN/m·m” -> „kN”. Citire stânga→dreapta:
  // „/” inversează doar următorul factor (sau grup în paranteze), „·” nu.
  // Returnează null dacă nu poate fi citită sau rămân >2 unități distincte
  // (atunci apelantul trece la unitatea SI de bază, mai clară).
  function simplifyLabel(label) {
    let i = 0;
    const exps = new Map();
    const supers = new Set(); // atomi scriși cu ²/³, păstrați așa la afișare
    function readSeq(outerSign) {
      let sign = outerSign;
      while (i < label.length && label[i] !== ')') {
        if (label[i] === '(') {
          i++;
          readSeq(sign);
          if (label[i] !== ')') throw new Error('bad');
          i++;
        } else {
          const m = /^([^\s·/()^\d.\-]+)(\^(-?[\d.]+))?/.exec(label.slice(i));
          if (!m) throw new Error('bad');
          const sup = /[²³]$/.exec(m[1]);
          const atom = sup ? m[1].slice(0, -1) : m[1];
          if (sup) supers.add(atom);
          const e = (m[3] === undefined ? 1 : Number(m[3])) * (sup ? (sup[0] === '²' ? 2 : 3) : 1);
          exps.set(atom, (exps.get(atom) || 0) + sign * e);
          i += m[0].length;
        }
        if (label[i] === '·') { sign = outerSign; i++; }
        else if (label[i] === '/') { sign = -outerSign; i++; }
        else sign = outerSign;
      }
    }
    try { readSeq(1); } catch (_) { return null; }
    if (i !== label.length) return null;
    const pos = [], neg = [];
    for (const [tok, e] of exps) {
      if (Math.abs(e) < 1e-12) continue;
      const a = Math.abs(e);
      const txt = a === 1 ? tok : supers.has(tok) && (a === 2 || a === 3) ? tok + (a === 2 ? '²' : '³') : `${tok}^${trimExp(a)}`;
      (e > 0 ? pos : neg).push(txt);
    }
    if (pos.length + neg.length > 2) return null;
    return (pos.join('·') || '1') + (neg.length ? '/' + (neg.length > 1 ? `(${neg.join('·')})` : neg[0]) : '');
  }

  function quantityResult(si, dims, label, factor) {
    if (dimsIsZero(dims)) return checkNum(si);
    let lab = label || dimsLabel(dims);
    let fac = factor || 1;
    if (/[·/()]/.test(lab)) {
      const simple = simplifyLabel(lab);
      if (simple === null) { lab = dimsLabel(dims); fac = 1; } // etichetă prea încâlcită -> unitate SI
      else lab = simple;
    }
    return { quantity: true, si: checkNum(si), dims, label: lab, factor: fac };
  }

  function combineLabels(la, lb, op, dims) {
    if (op === '*') {
      if (!la) return lb || dimsLabel(dims);
      if (!lb || lb === '1') return la;
      if (la === '1') return lb;
      return `${la}·${lb}`;
    }
    if (!la) return dimsLabel(dims);
    if (!lb || lb === '1') return la;
    const right = /[·/]/.test(lb) ? `(${lb})` : lb;
    return `${la}/${right}`;
  }

  // ---------- Matrice (valori simple, fără unități în elemente) ----------
  function elementwise(a, b, fn, opName) {
    if (isNum(a) && isNum(b)) return checkNum(fn(a, b));
    const ra = toMatrix(a), rb = toMatrix(b);
    const sa = shape(ra), sb = shape(rb);
    if (sa.r !== sb.r || sa.c !== sb.c) throw new Error(L(`Dimensiuni incompatibile pentru ${opName}: ${sa.r}×${sa.c} vs ${sb.r}×${sb.c}`, `Incompatible dimensions for ${opName}: ${sa.r}x${sa.c} vs ${sb.r}x${sb.c}`));
    return mat(ra.map((row, i) => row.map((v, j) => checkNum(fn(v, rb[i][j])))));
  }

  function matMul(a, b) {
    const ra = toMatrix(a), rb = toMatrix(b);
    const sa = shape(ra), sb = shape(rb);
    if (sa.c !== sb.r) throw new Error(L(`Dimensiuni incompatibile pentru înmulțire: ${sa.r}×${sa.c} · ${sb.r}×${sb.c}`, `Incompatible dimensions for multiplication: ${sa.r}x${sa.c} * ${sb.r}x${sb.c}`));
    const out = [];
    for (let i = 0; i < sa.r; i++) {
      const row = [];
      for (let j = 0; j < sb.c; j++) {
        let s = 0;
        for (let k = 0; k < sa.c; k++) s += ra[i][k] * rb[k][j];
        row.push(checkNum(s));
      }
      out.push(row);
    }
    if (isNum(a) && isNum(b)) return out[0][0];
    return mat(out);
  }

  // Toleranță relativă la scara matricei (rigidități de 1e-15 nu sunt „zero”).
  function maxAbs(rows) { let m = 0; for (const r of rows) for (const x of r) m = Math.max(m, Math.abs(x)); return m || 1; }

  function determinant(rowsInput) {
    const rows = rowsInput.map((r) => r.slice());
    const s = shape(rows);
    if (s.r !== s.c) throw new Error(L('Determinantul este definit doar pentru matrice pătrate', 'Determinant is only defined for square matrices'));
    const n = s.r;
    const tol = 1e-12 * maxAbs(rows);
    let det = 1;
    for (let col = 0; col < n; col++) {
      let pivot = -1;
      for (let r = col; r < n; r++) if (Math.abs(rows[r][col]) > tol) { pivot = r; break; }
      if (pivot === -1) return 0;
      if (pivot !== col) { const tmp = rows[col]; rows[col] = rows[pivot]; rows[pivot] = tmp; det = -det; }
      det *= rows[col][col];
      const piv = rows[col][col];
      for (let r = col + 1; r < n; r++) {
        const factor = rows[r][col] / piv;
        for (let c = col; c < n; c++) rows[r][c] -= factor * rows[col][c];
      }
    }
    return checkNum(det);
  }

  function inverse(rowsInput) {
    const rows = rowsInput.map((r) => r.slice());
    const s = shape(rows);
    if (s.r !== s.c) throw new Error(L('Inversa este definită doar pentru matrice pătrate', 'Inverse is only defined for square matrices'));
    const n = s.r;
    const tol = 1e-12 * maxAbs(rows);
    const aug = rows.map((row, i) => row.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
    for (let col = 0; col < n; col++) {
      let pivot = col, best = Math.abs(aug[col][col]);
      for (let r = col + 1; r < n; r++) if (Math.abs(aug[r][col]) > best) { best = Math.abs(aug[r][col]); pivot = r; }
      if (best <= tol) throw new Error(L('Matricea nu este inversabilă (determinant nul)', 'Matrix is not invertible (zero determinant)'));
      if (pivot !== col) { const tmp = aug[col]; aug[col] = aug[pivot]; aug[pivot] = tmp; }
      const piv = aug[col][col];
      for (let c = 0; c < aug[col].length; c++) aug[col][c] /= piv;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = aug[r][col];
        if (factor === 0) continue;
        for (let c = 0; c < aug[r].length; c++) aug[r][c] -= factor * aug[col][c];
      }
    }
    return mat(aug.map((row) => row.slice(n).map(checkNum)));
  }

  function transpose(v) {
    const rows = toMatrix(v);
    const s = shape(rows);
    const out = [];
    for (let j = 0; j < s.c; j++) {
      const row = [];
      for (let i = 0; i < s.r; i++) row.push(rows[i][j]);
      out.push(row);
    }
    return isNum(v) ? v : mat(out);
  }

  function factorial(v) {
    const f = (x) => {
      if (x < 0 || !Number.isInteger(x)) throw new Error(L('Factorialul este definit pentru numere întregi ≥ 0', 'Factorial is defined for integers >= 0'));
      let r = 1;
      for (let k = 2; k <= x; k++) r *= k;
      return checkNum(r);
    };
    if (isNum(v)) return f(v);
    if (isMatrix(v)) return mat(toMatrix(v).map((row) => row.map(f)));
    throw new Error(L('Factorialul necesită valori fără unitate', 'Factorial requires dimensionless values'));
  }

  function power(base, exp) {
    base = unwrap(base); exp = unwrap(exp);
    if (isQuantity(base) && isNum(exp)) {
      const dims = dimsCombine(base.dims, {}, 0, exp);
      let si;
      if (base.si < 0 && !Number.isInteger(exp)) throw new Error(L('Putere fracționară a unei cantități negative', 'Fractional power of a negative quantity'));
      si = Math.pow(base.si, exp);
      return quantityResult(si, dims, exp === 1 ? (base.label || dimsLabel(dims)) : dimsLabel(dims), exp === 1 ? base.factor : 1);
    }
    if (isQuantity(exp)) throw new Error(L('Exponentul nu poate avea unitate', 'The exponent cannot have units'));
    if (isNum(base) && isNum(exp)) return checkNum(Math.pow(base, exp));
    if (isMatrix(base) && isNum(exp)) {
      const s = shape(base.rows);
      if (s.r !== s.c) throw new Error(L('Puterea unei matrice necesită o matrice pătrată', 'Matrix power requires a square matrix'));
      if (exp === -1) return inverse(base.rows);
      if (!Number.isInteger(exp)) throw new Error(L('Exponent neîntreg pentru matrice nesuportat', 'Non-integer exponent for matrices is not supported'));
      if (exp === 0) return mat(base.rows.map((_, i) => base.rows[0].map((_, j) => (i === j ? 1 : 0))));
      if (exp < 0) return inverse(power(base, -exp).rows);
      let result = base;
      for (let k = 1; k < exp; k++) result = matMul(result, base);
      return result;
    }
    if (isNum(base) && isMatrix(exp)) {
      return mat(exp.rows.map((row) => row.map((e) => checkNum(Math.pow(base, e)))));
    }
    throw new Error(L('Combinație nesuportată pentru operația ^ (matrice^matrice)', 'Unsupported combination for ^ (matrix^matrix)'));
  }

  function negate(v) {
    if (isNum(v)) return -v;
    if (isQuantity(v)) return { ...v, si: -v.si, show: undefined };
    if (isUnitMatrix(v)) return { ...v, rows: v.rows.map((r) => r.map((x) => -x)), show: undefined };
    return mat(toMatrix(v).map((row) => row.map((x) => -x)));
  }

  function applyBin(op, a0, b0) {
    let a = unwrap(a0), b = unwrap(b0);
    if (isUnitMatrix(a) || isUnitMatrix(b) || (isQuantity(a) && isMatrix(b)) || (isMatrix(a) && isQuantity(b))) return unitMatrixBin(op, a, b);

    // Operații elementwise .*, ./, .^ (inclusiv matrice×matrice pe elemente)
    if (op === '.*' || op === './' || op === '.^') {
      if (isQuantity(a) || isQuantity(b)) throw new Error(L('Operațiile elementwise cu unități nu sunt suportate încă', 'Elementwise operations with units are not supported yet'));
      if (op === '.*') {
        if (isMatrix(a) && isMatrix(b)) return elementwise(a, b, (x, y) => x * y, '.*');
        if (isMatrix(a)) return mat(toMatrix(a).map((r) => r.map((x) => checkNum(x * b))));
        if (isMatrix(b)) return mat(toMatrix(b).map((r) => r.map((x) => checkNum(x * a))));
        return checkNum(a * b);
      }
      if (op === './') {
        const div = (x, y) => { if (y === 0) throw new Error(L('Împărțire la zero', 'Division by zero')); return x / y; };
        if (isMatrix(a) && isMatrix(b)) return elementwise(a, b, div, './');
        if (isMatrix(a)) return mat(toMatrix(a).map((r) => r.map((x) => checkNum(div(x, b)))));
        if (isMatrix(b)) return mat(toMatrix(b).map((r) => r.map((x) => checkNum(div(a, x)))));
        return checkNum(div(a, b));
      }
      // .^
      if (isMatrix(a) && isMatrix(b)) return elementwise(a, b, (x, y) => Math.pow(x, y), '.^');
      if (isMatrix(a)) return mat(toMatrix(a).map((r) => r.map((x) => checkNum(Math.pow(x, b)))));
      if (isMatrix(b)) return mat(toMatrix(b).map((r) => r.map((x) => checkNum(Math.pow(a, x)))));
      return checkNum(Math.pow(a, b));
    }

    const qa = isQuantity(a), qb = isQuantity(b);

    if (op === '+' || op === '-') {
      const sgn = op === '+' ? 1 : -1;
      if (qa || qb) {
        const da = qa ? a.dims : {}, db = qb ? b.dims : {};
        if (!dimsEqual(da, db)) throw new Error(L(`Imposibil de adunat/scăzut ${op === '+' ? '„' + dimsLabel(da) + '”' + ' cu ' : ''}unități diferite: ${dimsLabel(da) || 'fără unitate'} vs ${dimsLabel(db) || 'fără unitate'}`, `Cannot add/subtract different units: ${dimsLabel(da) || 'dimensionless'} vs ${dimsLabel(db) || 'dimensionless'}`));
        const ref = qa ? a : b;
        const va = qa ? a.si : a, vb = qb ? b.si : b;
        return quantityResult(va + sgn * vb, ref.dims, ref.label, ref.factor);
      }
      return elementwise(a, b, (x, y) => (op === '+' ? x + y : x - y), op === '+' ? 'adunare' : 'scădere');
    }

    if (op === '*') {
      if (qa && qb) {
        const dims = dimsCombine(a.dims, b.dims, 1);
        return quantityResult(a.si * b.si, dims, combineLabels(a.label, b.label, '*', dims), (a.factor || 1) * (b.factor || 1));
      }
      if (qa && !qb) return quantityResult(a.si * b, a.dims, a.label, a.factor);
      if (!qa && qb) return quantityResult(b.si * a, b.dims, b.label, b.factor);
      if (isMatrix(a) && isMatrix(b)) return matMul(a, b);
      if (isMatrix(a)) return mat(toMatrix(a).map((r) => r.map((x) => checkNum(x * b))));
      if (isMatrix(b)) return mat(toMatrix(b).map((r) => r.map((x) => checkNum(x * a))));
      return checkNum(a * b);
    }

    if (op === '/') {
      if (qa && qb) {
        if (b.si === 0) throw new Error(L('Împărțire la zero', 'Division by zero'));
        const dims = dimsCombine(a.dims, b.dims, -1);
        return quantityResult(a.si / b.si, dims, combineLabels(a.label, b.label, '/', dims), (a.factor || 1) / (b.factor || 1));
      }
      if (qa && !qb) {
        if (b === 0) throw new Error(L('Împărțire la zero', 'Division by zero'));
        return quantityResult(a.si / b, a.dims, a.label, a.factor);
      }
      if (!qa && qb) {
        if (b.si === 0) throw new Error(L('Împărțire la zero', 'Division by zero'));
        const dims = dimsCombine({}, b.dims, -1);
        return quantityResult(a / b.si, dims, combineLabels(null, b.label, '/', dims), 1 / (b.factor || 1));
      }
      if (isNum(b) && b === 0) throw new Error(L('Împărțire la zero', 'Division by zero'));
      if (isNum(a) && isNum(b)) return checkNum(a / b);
      if (isMatrix(a) && isNum(b)) return mat(toMatrix(a).map((r) => r.map((x) => checkNum(x / b))));
      if (isNum(a) && isMatrix(b)) return mat(toMatrix(b).map((r) => r.map((x) => { if (x === 0) throw new Error(L('Împărțire la zero', 'Division by zero')); return checkNum(a / x); })));
      return elementwise(a, b, (x, y) => { if (y === 0) throw new Error(L('Împărțire la zero', 'Division by zero')); return x / y; }, 'împărțire');
    }

    if (op === '^') return power(a, b);
    throw new Error(L(`Operator nesuportat: ${op}`, `Unsupported operator: ${op}`));
  }

  // Toleranță relativă 1e-12: 0.1+0.2 == 0.3 trebuie să fie adevărat.
  function nearlyEqual(x, y) {
    return x === y || Math.abs(x - y) <= 1e-12 * Math.max(Math.abs(x), Math.abs(y));
  }

  function applyCmp(op, a0, b0) {
    const a = unwrap(a0), b = unwrap(b0);
    if (isQuantity(a) || isQuantity(b)) {
      const da = isQuantity(a) ? a.dims : {}, db = isQuantity(b) ? b.dims : {};
      if (!dimsEqual(da, db)) throw new Error(L(`Comparație între unități diferite: ${dimsLabel(da)} vs ${dimsLabel(db)}`, `Comparison between different units: ${dimsLabel(da)} vs ${dimsLabel(db)}`));
    }
    const va = isQuantity(a) ? a.si : a;
    const vb = isQuantity(b) ? b.si : b;
    if (isMatrix(va) || isMatrix(vb)) throw new Error(L('Comparațiile pe matrice nu sunt suportate', 'Matrix comparisons are not supported'));
    switch (op) {
      case '<': return va < vb ? 1 : 0;
      case '>': return va > vb ? 1 : 0;
      case '<=': return va <= vb ? 1 : 0;
      case '>=': return va >= vb ? 1 : 0;
      case '==': return nearlyEqual(va, vb) ? 1 : 0;
      case '!=': return nearlyEqual(va, vb) ? 0 : 1;
      default: throw new Error(`Op comparator necunoscut: ${op}`);
    }
  }

  // ---------- Funcții încorporate ----------
  const CONSTANTS = { pi: Math.PI, 'π': Math.PI, tau: Math.PI * 2, e: Math.E };

  const SCALAR_FNS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sqrt: Math.sqrt, exp: Math.exp, ln: Math.log,
    log10: (x) => Math.log10(x), abs: Math.abs,
    floor: Math.floor, ceil: Math.ceil, round: Math.round,
  };
  SCALAR_FNS.log = (x) => Math.log10(x);
  const TRIG = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan']);
  const ROUNDERS = new Set(['floor', 'ceil', 'round']);

  function scalarMap(v, fn, name) {
    v = unwrap(v);
    if (isUnitMatrix(v)) return packMatrix(v.rows.map((row) => row.map((x) => scalarMap({ quantity: true, si: x, dims: v.dims, label: v.label, factor: v.factor, show: v.show }, fn, name))));
    if (isQuantity(v)) {
      if (name === 'abs') return { ...v, si: Math.abs(v.si) };
      if (name === 'sqrt') {
        const dims = dimsCombine(v.dims, {}, 0, 0.5);
        return quantityResult(Math.sqrt(v.si), dims, dimsLabel(dims), 1);
      }
      if (ROUNDERS.has(name)) {
        const [f, offset] = v.show || [v.factor || 1, 0];
        const si = fn((v.si - offset) / f) * f + offset;
        return { ...v, si: checkNum(si) };
      }
      if (TRIG.has(name) && v.dims && v.dims.A && Object.keys(v.dims).length === 1) {
        return checkNum(fn(v.si));
      }
      throw new Error(L(`Funcția ${name} necesită o valoare fără unitate (sau un unghi pentru trigonometrie)`, `Function ${name} requires a dimensionless value (or an angle for trigonometry)`));
    }
    if (isNum(v)) return checkNum(fn(v));
    return mat(toMatrix(v).map((row) => row.map((x) => checkNum(fn(x)))));
  }

  function flatten(v) {
    if (isNum(v)) return [v];
    if (isQuantity(v)) throw new Error(L('Funcția nu suportă încă valori cu unități', 'This function does not support values with units yet'));
    const out = [];
    for (const row of toMatrix(v)) for (const x of row) out.push(x);
    return out;
  }
  function extreme(name, args) {
    args = args.flatMap((a) => (isUnitMatrix(a) ? a.rows.flat().map((x) => attach(x, unitOf(a))) : [a]));
    if (!args.some(isQuantity)) return Math[name](...args.flatMap(flatten));
    const dims = args.map((a) => (isQuantity(a) ? a.dims : {}));
    if (!dims.every((d) => dimsEqual(d, dims[0]))) throw new Error(L(`${name}: unitățile nu sunt compatibile`, `${name}: incompatible units`));
    return args.reduce((best, a) => ((name === 'min' ? a.si < best.si : a.si > best.si) ? a : best));
  }

  // ---------- Funcții matriceale ----------
  function squareOf(v, name) {
    const rows = toMatrix(v);
    const s = shape(rows);
    if (s.r !== s.c) throw new Error(L(`${name}: matricea trebuie să fie pătrată`, `${name}: matrix must be square`));
    return rows;
  }
  function posInt(v, name) {
    if (!isNum(v) || !Number.isInteger(v) || v < 1 || v > 10000) throw new Error(L(`${name}: se aștepta un întreg pozitiv (max 10000)`, `${name}: expected a positive integer (max 10000)`));
    return v;
  }
  function filled(r, c, v) { return mat(Array.from({ length: r }, () => Array(c).fill(v))); }

  // Rezolvă A·x = b prin eliminare Gauss cu pivotare parțială; b poate avea mai multe coloane.
  function lsolve(aRows, bRows) {
    const n = squareOf(mat(aRows), 'lsolve').length;
    if (bRows.length !== n) throw new Error(L('lsolve(A,b): b trebuie să aibă același număr de rânduri ca A', 'lsolve(A,b): b must have as many rows as A'));
    const m = shape(bRows).c;
    const tol = 1e-12 * maxAbs(aRows);
    const aug = aRows.map((row, i) => row.concat(bRows[i]));
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(aug[r][col]) > Math.abs(aug[piv][col])) piv = r;
      if (Math.abs(aug[piv][col]) <= tol) throw new Error(L('Sistem singular: matricea nu este inversabilă', 'Singular system: matrix is not invertible'));
      [aug[col], aug[piv]] = [aug[piv], aug[col]];
      for (let r = col + 1; r < n; r++) {
        const f = aug[r][col] / aug[col][col];
        for (let c = col; c < n + m; c++) aug[r][c] -= f * aug[col][c];
      }
    }
    const x = Array.from({ length: n }, () => Array(m).fill(0));
    for (let k = 0; k < m; k++) {
      for (let i = n - 1; i >= 0; i--) {
        let sum = aug[i][n + k];
        for (let j = i + 1; j < n; j++) sum -= aug[i][j] * x[j][k];
        x[i][k] = checkNum(sum / aug[i][i]);
      }
    }
    return x;
  }

  function matRank(rowsInput) {
    const rows = rowsInput.map((r) => r.slice());
    const s = shape(rows);
    const tol = 1e-10 * maxAbs(rows) * Math.max(s.r, s.c);
    let rank = 0;
    for (let col = 0; col < s.c && rank < s.r; col++) {
      let piv = rank;
      for (let r = rank + 1; r < s.r; r++) if (Math.abs(rows[r][col]) > Math.abs(rows[piv][col])) piv = r;
      if (Math.abs(rows[piv][col]) <= tol) continue;
      [rows[rank], rows[piv]] = [rows[piv], rows[rank]];
      for (let r = rank + 1; r < s.r; r++) {
        const f = rows[r][col] / rows[rank][col];
        for (let c = col; c < s.c; c++) rows[r][c] -= f * rows[rank][c];
      }
      rank++;
    }
    return rank;
  }

  // Valori/vectori proprii pentru matrice SIMETRICE (metoda Jacobi) — cazul rigidităților, inerțiilor, tensiunilor.
  function eigenSym(rowsInput) {
    const a = rowsInput.map((r) => r.slice());
    const n = a.length;
    const scale = maxAbs(a);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (Math.abs(a[i][j] - a[j][i]) > 1e-9 * scale) throw new Error(L('Valorile proprii sunt implementate doar pentru matrice simetrice', 'Eigenvalues are only implemented for symmetric matrices'));
    }
    const v = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] * a[i][j];
      if (off <= 1e-30 * scale * scale) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), sn = t * c;
        for (let k = 0; k < n; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - sn * akq; a[k][q] = sn * akp + c * akq; }
        for (let k = 0; k < n; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - sn * aqk; a[q][k] = sn * apk + c * aqk; }
        for (let k = 0; k < n; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - sn * vkq; v[k][q] = sn * vkp + c * vkq; }
      }
    }
    const order = a.map((_, i) => i).sort((i, j) => a[i][i] - a[j][j]);
    return { values: order.map((i) => a[i][i]), vectors: v.map((row) => order.map((j) => row[j])) };
  }

  function callMatrixFn(name, args) {
    const need = (n) => { if (args.length !== n) throw new Error(L(`Funcția ${name} așteaptă ${n} argument(e)`, `Function ${name} expects ${n} argument(s)`)); };
    switch (name) {
      case 'identity': { need(1); const n = posInt(args[0], name); return mat(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))); }
      case 'zeros': need(2); return filled(posInt(args[0], name), posInt(args[1], name), 0);
      case 'ones': need(2); return filled(posInt(args[0], name), posInt(args[1], name), 1);
      case 'diag': {
        need(1);
        const f = flatten(args[0]);
        return mat(f.map((x, i) => f.map((_, j) => (i === j ? x : 0))));
      }
      case 'trace': { need(1); const r = squareOf(args[0], name); return checkNum(r.reduce((acc, row, i) => acc + row[i], 0)); }
      case 'norm': { need(1); return checkNum(Math.sqrt(flatten(args[0]).reduce((acc, x) => acc + x * x, 0))); }
      case 'dot': {
        need(2);
        const x = flatten(args[0]), y = flatten(args[1]);
        if (x.length !== y.length) throw new Error(L('dot: vectorii trebuie să aibă aceeași lungime', 'dot: vectors must have the same length'));
        return checkNum(x.reduce((acc, xi, i) => acc + xi * y[i], 0));
      }
      case 'cross': {
        need(2);
        const x = flatten(args[0]), y = flatten(args[1]);
        if (x.length !== 3 || y.length !== 3) throw new Error(L('cross: vectori cu 3 componente', 'cross: 3-component vectors required'));
        return mat([[x[1] * y[2] - x[2] * y[1]], [x[2] * y[0] - x[0] * y[2]], [x[0] * y[1] - x[1] * y[0]]]);
      }
      case 'lsolve': { need(2); return mat(lsolve(toMatrix(args[0]), toMatrix(args[1]))); }
      case 'rank': need(1); return matRank(toMatrix(args[0]));
      case 'augment': {
        need(2);
        const a = toMatrix(args[0]), b = toMatrix(args[1]);
        if (a.length !== b.length) throw new Error(L('augment: matricele trebuie să aibă același număr de rânduri', 'augment: matrices must have the same number of rows'));
        return mat(a.map((row, i) => row.concat(b[i])));
      }
      case 'stack': {
        need(2);
        const a = toMatrix(args[0]), b = toMatrix(args[1]);
        if (shape(a).c !== shape(b).c) throw new Error(L('stack: matricele trebuie să aibă același număr de coloane', 'stack: matrices must have the same number of columns'));
        return mat(a.concat(b));
      }
      case 'submatrix': { // submatrix(A, r1, r2, c1, c2) — indici de la 1, ca în Mathcad
        need(5);
        const a = toMatrix(args[0]);
        const [r1, r2, c1, c2] = args.slice(1);
        const sh = shape(a);
        if (![r1, r2, c1, c2].every(Number.isInteger) || r1 < 1 || c1 < 1 || r2 < r1 || c2 < c1 || r2 > sh.r || c2 > sh.c) throw new Error(L('submatrix: indici în afara matricei', 'submatrix: indices out of range'));
        return mat(a.slice(r1 - 1, r2).map((row) => row.slice(c1 - 1, c2)));
      }
      case 'eigenvals': { need(1); return mat(eigenSym(squareOf(args[0], name)).values.map((x) => [x])); }
      case 'eigenvecs': { need(1); return mat(eigenSym(squareOf(args[0], name)).vectors); }
      default: return undefined;
    }
  }

  // Funcții pe matrice cu unități: calculăm în SI și punem unitatea rezultatului.
  function callUnitMatrix(name, args) {
    const run = () => callBuiltin(name, args.map(plain));
    const [a, b] = args;
    if (['sum', 'mean', 'avg', 'median', 'stdev', 'desv', 'sort', 'norm', 'trace', 'diag', 'eigenvals', 'submatrix', 'transpose', 'trn'].includes(name)) return attach(run(), unitOf(a));
    if (['length', 'rows', 'cols', 'rank', 'corr', 'eigenvecs'].includes(name)) return run();
    if (name === 'var') return attach(run(), power(unitOf(a), 2));
    if (name === 'dot' || name === 'cross') return attach(run(), applyBin('*', unitOf(a), unitOf(b)));
    if (name === 'det') return attach(run(), power(unitOf(a), a.rows.length));
    if (name === 'inv') return attach(run(), power(unitOf(a), -1));
    if (name === 'lsolve') return attach(run(), applyBin('/', unitOf(b), unitOf(a)));
    if (name === 'augment' || name === 'stack') {
      if (!dimsEqual(dimsOf(a), dimsOf(b))) throw new Error(L(`${name}: matricele trebuie să aibă aceeași unitate`, `${name}: matrices must have the same units`));
      return attach(run(), unitOf(hasUnit(a) ? a : b));
    }
    return undefined;
  }

  function callBuiltin(name, args) {
    const need = (n) => { if (args.length !== n) throw new Error(L(`Funcția ${name} așteaptă ${n} argument(e)`, `Function ${name} expects ${n} argument(s)`)); };
    args = args.map(unwrap);
    if (args.some(isUnitMatrix)) {
      const res = callUnitMatrix(name, args);
      if (res !== undefined) return res;
    }
    if (name === 'linspace' && args.length === 3 && args.slice(0, 2).some(isQuantity)) {
      const u = commonUnit(args.slice(0, 2), name);
      return attach(callBuiltin(name, [plain(args[0]), plain(args[1]), args[2]]), u);
    }
    // suma/media/mediana unei singure cantități e cantitatea însăși
    if (['sum', 'mean', 'avg', 'median'].includes(name) && args.length === 1 && isQuantity(args[0])) return args[0];
    const mres = callMatrixFn(name, args);
    if (mres !== undefined) return mres;
    if (name === 'det') { need(1); return checkNum(determinant(toMatrix(args[0]))); }
    if (name === 'inv') { need(1); return inverse(toMatrix(args[0])); }
    if (name === 'transpose' || name === 'trn') { need(1); return transpose(args[0]); }
    if (name === 'to') {
      need(2);
      const val = args[0], unit = args[1];
      if (!isQuantity(unit)) throw new Error(L('to(valoare, unitate): al doilea argument trebuie să fie o unitate, ex. to(x, km)', 'to(value, unit): the second argument must be a unit, e.g. to(x, km)'));
      const vdims = dimsOf(val);
      if (!dimsEqual(vdims, unit.dims)) throw new Error(L(`Conversie imposibilă: ${dimsLabel(vdims) || 'fără unitate'} în ${unit.label}`, `Impossible conversion: ${dimsLabel(vdims) || 'dimensionless'} to ${unit.label}`));
      if (isUnitMatrix(val)) return { matrix: true, rows: val.rows, dims: unit.dims, label: unit.label, factor: unit.factor };
      const si = isQuantity(val) ? val.si : val;
      return { quantity: true, si: checkNum(si), dims: unit.dims, label: unit.label, factor: unit.factor };
    }
    if (name === 'sum') { need(1); return checkNum(flatten(args[0]).reduce((a2, b) => a2 + b, 0)); }
    if (name === 'mean' || name === 'avg') { need(1); const f = flatten(args[0]); return checkNum(f.reduce((a2, b) => a2 + b, 0) / f.length); }
    if (name === 'length' || name === 'rows') { need(1); return toMatrix(args[0]).length; }
    if (name === 'cols') { need(1); return shape(toMatrix(args[0])).c; }
    if (name === 'median') {
      need(1);
      const f = flatten(args[0]).slice().sort((x, y) => x - y);
      const m = Math.floor(f.length / 2);
      return checkNum(f.length % 2 ? f[m] : (f[m - 1] + f[m]) / 2);
    }
    if (name === 'stdev' || name === 'desv') {
      need(1);
      const f = flatten(args[0]);
      if (f.length < 2) throw new Error(L('stdev necesită cel puțin 2 valori (deviație standard de eșantion)', 'stdev requires at least 2 values (sample standard deviation)'));
      const mu = f.reduce((a2, b) => a2 + b, 0) / f.length;
      return checkNum(Math.sqrt(f.reduce((a2, b) => a2 + (b - mu) ** 2, 0) / (f.length - 1)));
    }
    if (name === 'var') {
      need(1);
      const f = flatten(args[0]);
      if (f.length < 2) throw new Error(L('var necesită cel puțin 2 valori', 'var requires at least 2 values'));
      const mu = f.reduce((a2, b) => a2 + b, 0) / f.length;
      return checkNum(f.reduce((a2, b) => a2 + (b - mu) ** 2, 0) / (f.length - 1));
    }
    if (name === 'min' || name === 'max') return extreme(name, args);
    if (name === 'sort') {
      need(1);
      const f = flatten(args[0]).slice().sort((x, y) => x - y);
      return mat(f.map((x) => [x]));
    }
    if (name === 'corr') {
      need(2);
      const x = flatten(args[0]), y = flatten(args[1]);
      if (x.length !== y.length || x.length < 2) throw new Error(L('corr(x,y): vectori de aceeași lungime, minimum 2', 'corr(x,y): equal-length vectors, minimum 2'));
      const mx = x.reduce((a2, b) => a2 + b, 0) / x.length;
      const my = y.reduce((a2, b) => a2 + b, 0) / y.length;
      let num = 0, dx = 0, dy = 0;
      for (let i = 0; i < x.length; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
      return checkNum(num / Math.sqrt(dx * dy));
    }
    if (name === 'linspace') {
      need(3);
      const [a, b, n] = args;
      if (!isNum(a) || !isNum(b) || !isNum(n) || !Number.isInteger(n) || n < 1) throw new Error(L('linspace(a,b,n): n întreg pozitiv', 'linspace(a,b,n): n positive integer'));
      const out = [];
      for (let k = 0; k < n; k++) out.push(n === 1 ? a : a + (b - a) * (k / (n - 1)));
      return mat(out.map((x) => [checkNum(x)]));
    }
    if (SCALAR_FNS[name]) {
      need(1);
      const rawFi = args[0];
      try { return scalarMap(rawFi, SCALAR_FNS[name], name); }
      catch (e) { throw new Error(`${name}: ${e.message}`); }
    }
    return undefined;
  }

  function asPlainNumber(v, what) {
    const u = unwrap(v);
    if (isNum(u)) return u;
    throw new Error(L(`${what || 'Valoarea'} trebuie să fie un număr fără unitate`, `${what || 'Value'} must be a dimensionless number`));
  }

  // ---------- Forme speciale (AST): if, solve, integral, deriv, sume/produse ----------
  function evalSpecialForm(node, env, local, stack) {
    const name = node.name;
    const localWith = (varName, val) => Object.assign({}, local || {}, { [varName]: val });
    const varArg = (idx) => {
      const a = node.args[idx];
      if (!a || a.kind !== 'var') throw new Error(L(`Argumentul ${idx + 1} la ${name} trebuie să fie un nume de variabilă`, `Argument ${idx + 1} to ${name} must be a variable name`));
      return a.name;
    };
    const numArg = (idx) => asPlainNumber(evaluate(node.args[idx], env, local, stack), L(`Argument ${idx + 1}`, `Argument ${idx + 1}`));

    if (name === 'if') {
      if (node.args.length < 2 || node.args.length > 3) throw new Error(L('if(condiție, dacă adevărat, [dacă fals])', 'if(condition, if true, [if false])'));
      const c = asPlainNumber(evaluate(node.args[0], env, local, stack), L('Condiția', 'Condition'));
      if (c !== 0) return evaluate(node.args[1], env, local, stack);
      return node.args.length === 3 ? evaluate(node.args[2], env, local, stack) : 0;
    }

    if (name === 'sumrange' || name === 'prodrange') {
      if (node.args.length !== 4) throw new Error(L(`${name}(expresie, variabilă, de la, până la)`, `${name}(expression, variable, from, to)`));
      const varName = varArg(1);
      const a = numArg(2), b = numArg(3);
      let acc;
      let count = 0;
      for (let x = a; x <= b + 1e-9; x += 1) {
        const v = evaluate(node.args[0], env, localWith(varName, x), stack);
        acc = acc === undefined ? v : applyBin(name === 'sumrange' ? '+' : '*', acc, v);
        if (++count > 1000000) throw new Error(L('Interval prea mare pentru sumă/produs', 'Range too large for sum/product'));
      }
      if (acc === undefined) return name === 'sumrange' ? 0 : 1;
      return acc;
    }

    const valueArg = (idx) => unwrap(evaluate(node.args[idx], env, local, stack));
    const scalarAt = (varName, x, what) => {
      const v = unwrap(evaluate(node.args[0], env, localWith(varName, x), stack));
      if (!isNum(v) && !isQuantity(v)) throw new Error(L(`${what} trebuie să fie o valoare scalară`, `${what} must be a scalar value`));
      return v;
    };

    if (name === 'integral') {
      if (node.args.length !== 4) throw new Error(L('integral(expresie, variabilă, de la, până la)', 'integral(expression, variable, from, to)'));
      const varName = varArg(1);
      const bounds = [valueArg(2), valueArg(3)];
      const uX = commonUnit(bounds, L('Limitele integralei', 'Integral limits'));
      const [a, b] = bounds.map((v) => asPlainNumber(plain(v)));
      const N = 400;
      const h = (b - a) / N;
      const values = [];
      for (let i = 0; i <= N; i++) values.push(scalarAt(varName, attach(a + i * h, uX), L('Integrandul', 'Integrand')));
      const uF = commonUnit(values, L('Integrandul', 'Integrand'));
      let sum = 0;
      values.forEach((v, i) => { sum += (i === 0 || i === N ? 1 : i % 2 ? 4 : 2) * plain(v); });
      return attach(checkNum((sum * h) / 3), applyBin('*', uF, uX));
    }

    if (name === 'deriv') {
      if (node.args.length !== 3) throw new Error(L('deriv(expresie, variabilă, punct)', 'deriv(expression, variable, point)'));
      const varName = varArg(1);
      const point = valueArg(2);
      const uX = unitOf(point);
      const x0 = asPlainNumber(plain(point));
      const h = 1e-6 * ((point.factor || 1) + Math.abs(x0));
      const values = [x0 + h, x0 - h].map((x) => scalarAt(varName, attach(x, uX), L('Funcția derivată', 'Differentiated function')));
      const uF = commonUnit(values, 'deriv');
      return attach(checkNum((plain(values[0]) - plain(values[1])) / (2 * h)), applyBin('/', uF, uX));
    }

    if (name === 'solve' || name === 'findroot') {
      if (node.args.length !== 3) throw new Error(L('solve(expresie, variabilă, aproximație) — ex. solve(x^2-2, x, 1)', 'solve(expression, variable, guess) — e.g. solve(x^2-2, x, 1)'));
      const varName = varArg(1);
      // Unitatea aproximației e unitatea necunoscutei; căutăm în acea unitate.
      const start = valueArg(2);
      const uX = unitOf(start);
      const scale = start.factor || 1;
      const guess = asPlainNumber(plain(start)) / scale;
      const expr = node.args[0];
      let firstError = null;
      const f = (t) => {
        const loc = localWith(varName, attach(t * scale, uX));
        const side = (n) => evaluate(n, env, loc, stack);
        try {
          const r = unwrap(expr.kind === 'cmp' && expr.op === '==' ? applyBin('-', side(expr.left), side(expr.right)) : side(expr));
          return asPlainNumber(plain(r));
        } catch (e) { firstError = firstError || e; throw e; }
      };
      const found = (t) => attach(checkNum(t * scale), uX);
      // Secant
      let x0 = guess, x1 = guess + (Math.abs(guess) * 0.1 + 0.5);
      let f0, f1;
      try { f0 = f(x0); f1 = f(x1); } catch (_) { f0 = NaN; f1 = NaN; }
      const ref = Math.max(1, Math.abs(f0) || 0);
      for (let it = 0; it < 100; it++) {
        if (!Number.isFinite(f0) || !Number.isFinite(f1)) break;
        if (Math.abs(f1) < 1e-12) return found(x1);
        const denom = f1 - f0;
        if (denom === 0) break;
        const x2 = x1 - (f1 * (x1 - x0)) / denom;
        x0 = x1; f0 = f1;
        x1 = x2;
        try { f1 = f(x1); } catch (_) { break; }
        if (Math.abs(x1 - x0) < 1e-13 && Math.abs(f1) < 1e-9) return found(x1);
        // cu unități, reziduul în SI poate fi mare: criteriu relativ
        if (isQuantity(uX) && Math.abs(x1 - x0) <= 1e-12 * Math.abs(x1) && Math.abs(f1) <= 1e-9 * ref) return found(x1);
      }
      // Căutare prin scanare + bisecție
      let prevX = -100, prevF;
      try { prevF = f(prevX); } catch (_) { prevF = NaN; }
      let best = null;
      for (let i = 1; i <= 2000; i++) {
        const x = -100 + i * 0.1;
        let fx;
        try { fx = f(x); } catch (_) { prevX = x; prevF = NaN; continue; }
        if (Number.isFinite(prevF) && Number.isFinite(fx) && prevF * fx < 0) {
          let lo = prevX, hi = x, flo = prevF;
          for (let it = 0; it < 120; it++) {
            const mid = (lo + hi) / 2;
            let fm;
            try { fm = f(mid); } catch (_) { break; }
            if (Math.abs(fm) < 1e-13 || (hi - lo) < 1e-13) { lo = hi = mid; break; }
            if (flo * fm < 0) hi = mid; else { lo = mid; flo = fm; }
          }
          const root = (lo + hi) / 2;
          let residual;
          try { residual = Math.abs(f(root)); } catch (_) { residual = Infinity; }
          // schimbarea de semn la un pol nu e rădăcină: acolo reziduul crește
          if (residual <= Math.min(Math.abs(prevF), Math.abs(fx)) && (best === null || Math.abs(root - guess) < Math.abs(best - guess))) best = root;
        }
        prevX = x; prevF = fx;
      }
      if (best !== null) return found(best);
      if (firstError) throw firstError;
      throw new Error(L(`solve: nu am găsit rădăcina pentru ${varName} pornind de la ${formatNumber(guess)} (încearcă altă aproximație)`, `solve: could not find a root for ${varName} starting from ${formatNumber(guess)} (try another guess)`));
    }

    return undefined;
  }
  const SPECIAL_FORMS = new Set(['if', 'sumrange', 'prodrange', 'integral', 'deriv', 'solve', 'findroot']);

  // ---------- Calcul simbolic ----------
  let symbolicFactory = null, symbolic = null;
  // nume → [argumente minime, maxime]
  const SYMBOLIC = { simplify: [1, 1], expand: [1, 1], factor: [1, 1], diff: [2, 3], integrate: [2, 2], symsolve: [2, 2] };
  const isSymbolicCall = (n, env) => n.kind === 'call' && Object.prototype.hasOwnProperty.call(SYMBOLIC, n.name) && !env.funcs.has(n.name);
  const children = (n) => [n.arg, n.left, n.right, n.target, n.start, n.step, n.end, ...(n.args || []), ...(n.indices || []), ...[].concat(...(n.rows || []))].filter(Boolean);
  const containsSymbolic = (n, env) => isSymbolicCall(n, env) || children(n).some((c) => containsSymbolic(c, env));

  // Înlocuiește recursiv numele din „bindings” și funcțiile utilizatorului cu corpul lor.
  function substitute(n, env, bindings, stack) {
    if (n.kind === 'var') return bindings.has(n.name) ? bindings.get(n.name) : n;
    const sub = (c) => substitute(c, env, bindings, stack);
    if (n.kind === 'call' && env.funcs.has(n.name)) {
      const fn = env.funcs.get(n.name);
      if (stack.includes(n.name) || n.args.length !== fn.params.length) throw new Error(L(`Apel nepermis în calculul simbolic: ${n.name}`, `Call not allowed in symbolic operation: ${n.name}`));
      const args = n.args.map(sub);
      return substitute(fn.body, env, new Map(fn.params.map((p, i) => [p, args[i]])), stack.concat(n.name));
    }
    const out = { ...n };
    for (const k of ['arg', 'left', 'right']) if (n[k]) out[k] = sub(n[k]);
    if (n.args) out.args = n.args.map(sub);
    return out;
  }

  function symbolsOf(n, out) {
    if (n.kind === 'var' && !['pi', 'π', 'e'].includes(n.name)) out.add(n.name);
    children(n).forEach((c) => symbolsOf(c, out));
    return out;
  }

  // Motorul simbolic poate greși: controlăm numeric rezultatul în câteva puncte.
  function verifySymbolic(op, input, results, variable, order) {
    const names = [...[input, ...results].reduce((set, n) => symbolsOf(n, set), new Set(variable ? [variable] : []))];
    const points = [0.37, 1.3, 2.7, -0.8, 0.11, 5.2];
    const empty = emptyEnv();
    const at = (n, values) => {
      try {
        const v = evaluate(n, empty, values, []);
        return isNum(v) && Number.isFinite(v) ? v : NaN;
      } catch (_) { return NaN; }
    };
    const close = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
    const slope = (n, values, k) => {
      const d = (h) => {
        const x = values[variable];
        const around = (dx) => (k > 1 ? slope(n, { ...values, [variable]: x + dx }, k - 1) : at(n, { ...values, [variable]: x + dx }));
        return (around(h) - around(-h)) / (2 * h);
      };
      return d(k > 1 ? 1e-3 : 1e-5);
    };
    let checked = 0, wrong = 0;
    points.forEach((p, i) => {
      const values = {};
      names.forEach((name, j) => { values[name] = name === variable ? p : points[(i + j + 1) % points.length] + 0.53 * j; });
      const pairs = [];
      if (op === 'diff') { if (order <= 2) pairs.push([slope(input, values, order), at(results[0], values), order > 1 ? 1e-3 : 1e-5]); }
      else if (op === 'integrate') pairs.push([at(input, values), slope(results[0], values, 1), 1e-5]);
      else if (op === 'symsolve') {
        for (const root of results) {
          const x = at(root, values);
          if (!Number.isFinite(x)) continue;
          const side = { ...values, [variable]: x };
          const eq = input.kind === 'cmp';
          pairs.push([at(eq ? input.left : input, side), eq ? at(input.right, side) : 0, 1e-6]);
        }
      } else pairs.push([at(input, values), at(results[0], values), 1e-7]);
      for (const [a, b, tol] of pairs) {
        if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
        checked++;
        if (!close(a, b, tol)) wrong++;
      }
    });
    // derivatele de ordin > 2 nu pot fi controlate numeric cu precizie
    if (wrong || (!checked && !(op === 'diff' && order > 2))) {
      throw new Error(L('Calcul simbolic: rezultatul nu a trecut verificarea numerică, așa că nu îl afișez', 'Symbolic: the result failed the numeric check, so it is not shown'));
    }
  }

  function runSymbolic(node, env) {
    const [min, max] = SYMBOLIC[node.name];
    if (node.args.length < min || node.args.length > max) throw new Error(L(`${node.name}: număr greșit de argumente`, `${node.name}: wrong number of arguments`));
    let variable;
    if (min > 1) {
      if (node.args[1].kind !== 'var') throw new Error(L(`${node.name}(expresie, variabilă)`, `${node.name}(expression, variable)`));
      variable = node.args[1].name;
    }
    const order = node.args[2] ? asPlainNumber(evaluate(node.args[2], env, null, [])) : 1;
    if (!Number.isInteger(order) || order < 1 || order > 10) throw new Error(L('Ordinul derivatei: un întreg între 1 și 10', 'Derivative order: an integer from 1 to 10'));
    const input = substitute(expandSymbolic(node.args[0], env), env, new Map(), []);
    const withUnits = (n) => (n.kind === 'bin' && n.implicit && n.right.kind === 'var' && n.left.kind === 'num' && n.right.name !== variable && !env.vars.has(n.right.name) && Object.prototype.hasOwnProperty.call(UNIT_DEFS, n.right.name)) || children(n).some(withUnits);
    if (withUnits(input)) throw new Error(L('Calculul simbolic nu suportă încă unități', 'Symbolic operations do not support units yet'));
    if (!symbolicFactory) throw new Error(L('Motorul simbolic nu este încărcat încă', 'The symbolic engine is not loaded yet'));
    symbolic = symbolic || symbolicFactory(L);
    const results = symbolic(node.name, input, variable, order);
    verifySymbolic(node.name, input, results, variable, order);
    return node.name === 'symsolve' ? { kind: 'matrix', rows: results.map((r) => [r]) } : results[0];
  }

  // Arborele în care apelurile simbolice sunt înlocuite cu formulele rezultate.
  function expandSymbolic(n, env) {
    if (isSymbolicCall(n, env)) return runSymbolic(n, env);
    if (!containsSymbolic(n, env)) return n;
    const sub = (c) => expandSymbolic(c, env);
    const out = { ...n };
    for (const k of ['arg', 'left', 'right', 'target', 'start', 'step', 'end']) if (n[k]) out[k] = sub(n[k]);
    if (n.args) out.args = n.args.map(sub);
    if (n.indices) out.indices = n.indices.map(sub);
    if (n.rows) out.rows = n.rows.map((r) => r.map(sub));
    return out;
  }

  // ---------- Evaluare AST ----------
  function evaluate(node, env, local, stack) {
    switch (node.kind) {
      case 'num': return node.value;
      case 'var': {
        if (local && Object.prototype.hasOwnProperty.call(local, node.name)) return local[node.name];
        if (env.vars.has(node.name)) return env.vars.get(node.name);
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, node.name)) return CONSTANTS[node.name];
        const unit = makeUnit(node.name);
        if (unit) return unit;
        if (TEMPS[node.name]) {
          const sym = TEMPS[node.name][2];
          throw new Error(L(`${sym} se scrie după un număr (20 ${sym}) sau în to(T, ${sym}); pentru diferențe de temperatură folosește K`, `${sym} goes after a number (20 ${sym}) or in to(T, ${sym}); use K for temperature differences`));
        }
        throw Object.assign(new Error(L(`Nume nedefinit: „${node.name}” — definește-l mai sus, ex. ${node.name} := 5`, `Undefined name: "${node.name}" — define it above, e.g. ${node.name} := 5`)), { undefinedName: node.name });
      }
      case 'temp': {
        const [f, offset] = TEMPS[node.unit];
        return { quantity: true, si: node.value * f + offset, dims: { 'Θ': 1 }, label: 'K', factor: 1, show: TEMPS[node.unit] };
      }
      case 'neg': return negate(evaluate(node.arg, env, local, stack));
      case 'fact': return factorial(unwrap(evaluate(node.arg, env, local, stack)));
      case 'transpose': {
        const v = unwrap(evaluate(node.arg, env, local, stack));
        return isUnitMatrix(v) ? attach(transpose(plain(v)), unitOf(v)) : transpose(v);
      }
      case 'cmp': {
        const a = evaluate(node.left, env, local, stack);
        const b = evaluate(node.right, env, local, stack);
        return applyCmp(node.op, a, b);
      }
      case 'bin': {
        const a = evaluate(node.left, env, local, stack);
        const b = evaluate(node.right, env, local, stack);
        return applyBin(node.op, a, b);
      }
      case 'range': {
        const start = asPlainNumber(evaluate(node.start, env, local, stack));
        const end = asPlainNumber(evaluate(node.end, env, local, stack));
        let step = node.step ? asPlainNumber(evaluate(node.step, env, local, stack)) : (end >= start ? 1 : -1);
        if (step === 0) throw new Error(L('Pasul intervalului nu poate fi 0', 'Range step cannot be 0'));
        const rows = [];
        for (let x = start; step > 0 ? x <= end + 1e-9 : x >= end - 1e-9; x += step) {
          rows.push([checkNum(Number(x.toPrecision(12)))]);
          if (rows.length > 100000) throw new Error(L('Interval prea mare (peste 100000 de elemente)', 'Range too large (over 100000 elements)'));
        }
        return mat(rows);
      }
      case 'index': {
        const target = unwrap(evaluate(node.target, env, local, stack));
        const idx = node.indices.map((n) => {
          const v = asPlainNumber(evaluate(n, env, local, stack));
          if (!Number.isInteger(v)) throw new Error(L('Indexul trebuie să fie întreg', 'Index must be an integer'));
          return v;
        });
        const rows = toMatrix(plain(target));
        const s = shape(rows);
        const element = (x) => attach(x, unitOf(target));
        if (idx.length === 1) {
          if (s.c !== 1) throw new Error(L('Indexarea cu un singur indice cere un vector coloană', 'Single-index access requires a column vector'));
          if (idx[0] < 1 || idx[0] > s.r) throw new Error(L(`Index în afara intervalului 1..${s.r}`, `Index out of range 1..${s.r}`));
          return element(rows[idx[0] - 1][0]);
        }
        if (idx.length === 2) {
          if (idx[0] < 1 || idx[0] > s.r || idx[1] < 1 || idx[1] > s.c) throw new Error(L(`Index în afara matricei ${s.r}×${s.c}`, `Index out of range for ${s.r}x${s.c} matrix`));
          return element(rows[idx[0] - 1][idx[1] - 1]);
        }
        throw new Error(L('Prea mulți indici', 'Too many indices'));
      }
      case 'matrix': {
        const rows = node.rows.map((row) => {
          if (!row.length) throw new Error(L('Rând de matrice gol', 'Empty matrix row'));
          return row.map((el) => {
            const v = unwrap(evaluate(el, env, local, stack));
            if (!isNum(v) && !isQuantity(v)) throw new Error(L('Elementele matricei trebuie să fie scalare', 'Matrix elements must be scalars'));
            return v;
          });
        });
        shape(rows);
        return packMatrix(rows);
      }
      case 'call': {
        const temp = node.name === 'to' && node.args.length === 2 && node.args[1].kind === 'var' && !env.vars.has(node.args[1].name) && TEMPS[node.args[1].name];
        if (temp) {
          const v = unwrap(evaluate(node.args[0], env, local, stack));
          if (!hasUnit(v) || !dimsEqual(v.dims, { 'Θ': 1 })) throw new Error(L(`to(T, ${temp[2]}) cere o temperatură (ex. 300 K)`, `to(T, ${temp[2]}) requires a temperature (e.g. 300 K)`));
          return { ...v, label: 'K', factor: 1, show: temp };
        }
        if (SPECIAL_FORMS.has(node.name)) {
          const special = evalSpecialForm(node, env, local, stack);
          if (special !== undefined) return special;
        }
        const argVals = node.args.map((a) => evaluate(a, env, local, stack));
        const builtin = callBuiltin(node.name, argVals);
        if (builtin !== undefined) return builtin;
        const fn = env.funcs.get(node.name);
        if (!fn) throw new Error(L(`Funcție nedefinită: „${node.name}”`, `Undefined function: "${node.name}"`));
        if (argVals.length !== fn.params.length) {
          throw new Error(L(`Funcția ${node.name} așteaptă ${fn.params.length} argument(e), a primit ${argVals.length}`, `Function ${nameOr(node)} expects ${fn.params.length} argument(s), got ${argVals.length}`));
        }
        if (stack.includes(node.name)) throw new Error(L(`Apel recursiv nepermis: ${node.name}`, `Recursive call not allowed: ${node.name}`));
        const innerLocal = {};
        fn.params.forEach((p, idx) => { innerLocal[p] = argVals[idx]; });
        return evaluate(fn.body, env, innerLocal, stack.concat(node.name));
      }
      default: throw new Error(L(`Nod necunoscut: ${node.kind}`, `Unknown node: ${node.kind}`));
    }
  }
  function nameOr(node) { return node.name; }

  // ---------- Document ----------
  function emptyEnv() { return { vars: new Map(), funcs: new Map() }; }

  function applyRegion(env, region) {
    if (!region || region.type !== 'math') return { status: region && region.type === 'text' ? 'text' : 'empty', value: null, message: '' };
    const src = (region.content || '').trim();
    if (!src) return { status: 'empty', value: null, message: '' };
    const parsed = parseLine(src, env.vars.keys());
    // o linie care e direct un apel simbolic afișează formula, nu o valoare
    if (parsed.type === 'eval' && isSymbolicCall(parsed.body, env)) return { status: 'ok', value: { symbolic: true, ast: runSymbolic(parsed.body, env) }, message: '' };
    parsed.body = expandSymbolic(parsed.body, env);
    if (parsed.type === 'define-var') {
      const v = evaluate(parsed.body, env, null, []);
      env.vars.set(parsed.name, v);
      return { status: 'definition', value: v, message: '' };
    }
    if (parsed.type === 'define-func') {
      env.funcs.set(parsed.name, { params: parsed.params, body: parsed.body });
      return { status: 'definition', value: null, message: '' };
    }
    const v = evaluate(parsed.body, env, null, []);
    return { status: 'ok', value: v, message: '' };
  }

  function evaluateDocument(regions, opts) {
    LOCALE = opts && opts.lang === 'en' ? 'en' : 'ro';
    const env = emptyEnv();
    const definedAt = new Map(); // nume -> indexul regiunii care îl definește (pentru mesaje mai clare)
    regions.forEach((region, i) => {
      if (region.type !== 'math') return;
      try {
        const p = parseLine((region.content || '').trim());
        if (p.type !== 'eval' && !definedAt.has(p.name)) definedAt.set(p.name, i);
      } catch (_) { /* eroarea apare la evaluare */ }
    });
    const failed = new Set();
    return regions.map((region, i) => {
      try {
        if (region.type === 'plot') {
          // graficul nu definește variabile; erorile de sintaxă apar la randare
          return { status: 'plot', value: null, message: '' };
        }
        return applyRegion(env, region);
      } catch (e) {
        let message = e.message || String(e);
        const name = e.undefinedName;
        if (name && failed.has(name)) {
          message = L(`„${name}” nu are valoare: definiția lui de mai sus are o eroare — corecteaz-o întâi`, `"${name}" has no value: its definition above has an error — fix that first`);
        } else if (name && definedAt.get(name) > i) {
          message = L(`„${name}” este definit mai jos — mută definiția deasupra acestei linii`, `"${name}" is defined further down — move its definition above this line`);
        }
        for (const [n, idx] of definedAt) if (idx === i) failed.add(n);
        return { status: 'error', value: null, message };
      }
    });
  }

  function buildEnvironment(regions, opts) {
    LOCALE = opts && opts.lang === 'en' ? 'en' : 'ro';
    const env = emptyEnv();
    for (const region of regions) {
      try { if (region.type === 'math') applyRegion(env, region); } catch (_) { /* regiune cu eroare: sărim */ }
    }
    return env;
  }

  function evaluateSnippet(src, contextRegions, locals, opts) {
    LOCALE = opts && opts.lang === 'en' ? 'en' : 'ro';
    const env = buildEnvironment(contextRegions || [], opts);
    const parsed = parseLine(src, env.vars.keys());
    if (parsed.type !== 'eval') throw new Error(L('Se aștepta o expresie, nu o definiție', 'Expected an expression, not a definition'));
    return evaluate(parsed.body, env, locals || null, []);
  }

  // ---------- Grafic XY ----------
  const precedence = (n) => (n.kind === 'bin' ? { '+': 2, '-': 2, '*': 3, '/': 3, '.*': 3, './': 3 }[n.op] || 5 : { cmp: 1, neg: 4, range: 0 }[n.kind] ?? 9);
  const plainOperand = (n, min) => (precedence(n) < min ? `(${astToPlain(n)})` : astToPlain(n));
  function astToPlain(node) {
    if (!node) return '';
    switch (node.kind) {
      case 'num': return formatNumber(node.value);
      case 'temp': return `${formatNumber(node.value)} ${TEMPS[node.unit][2]}`;
      case 'var': return node.name;
      case 'neg': return '-' + plainOperand(node.arg, 4);
      case 'fact': return plainOperand(node.arg, 9) + '!';
      case 'transpose': return plainOperand(node.arg, 9) + "'";
      case 'index': return `${plainOperand(node.target, 9)}[${node.indices.map(astToPlain).join(',')}]`;
      case 'cmp': return `${plainOperand(node.left, 2)} ${node.op} ${plainOperand(node.right, 2)}`;
      case 'bin': {
        const p = precedence(node);
        const power = p === 5;
        const assoc = node.op === '+' || node.op === '*';
        return `${plainOperand(node.left, power ? 6 : p)} ${node.op === '*' ? '·' : node.op} ${plainOperand(node.right, assoc ? p : p + 1)}`;
      }
      case 'range': return `${astToPlain(node.start)}..${astToPlain(node.end)}`;
      case 'call': return `${node.name}(${node.args.map(astToPlain).join(', ')})`;
      case 'matrix': return '[' + node.rows.map((r) => r.map(astToPlain).join(',')).join(';') + ']';
      default: return '';
    }
  }

  function parsePlotSpec(src, defined) {
    const tokens = tokenize(String(src || '').trim());
    const parser = parseWith(tokens, new Set([...(defined || []), ...boundNames(tokens)]));
    const first = parser.next();
    if (!first || first.type !== 'ident' || first.text.toLowerCase() !== 'plot') {
      throw new Error(L('Specificația de grafic trebuie să înceapă cu plot — ex. plot sin(x), x^2 | x=0..6', 'Plot specification must start with plot — e.g. plot sin(x), x^2 | x=0..6'));
    }
    if (parser.isOp('(')) {
      // forma XY: plot(vectorX, vectorY) — parsăm apelul complet
      const save = parser.pos;
      parser.pos -= 1;
      const node = parser.parseExpression();
      ensureEof(parser);
      if (node.kind !== 'call' || node.args.length !== 2) throw new Error(L('Forma XY: plot(vectorX, vectorY)', 'XY form: plot(xVector, yVector)'));
      return { kind: 'xy', xAst: node.args[0], yAst: node.args[1] };
      void save;
    }
    const series = [];
    for (;;) {
      series.push(parser.parseExpression());
      if (parser.isOp(',')) { parser.next(); continue; }
      break;
    }
    if (!parser.isOp('|')) throw new Error(L('Separă seriile de interval prin | — ex. plot sin(x), cos(x) | x=0..6.28', 'Separate series from the interval with | — e.g. plot sin(x), cos(x) | x=0..6.28'));
    parser.next();
    const varTok = parser.next();
    if (!varTok || varTok.type !== 'ident') throw new Error(L('După | urmează variabila, ex. | x=0..6', 'After | comes the variable, e.g. | x=0..6'));
    if (parser.peek().type !== 'eq') throw new Error(L('Dupa variabilă urmează =, ex. x=0..6', 'After the variable comes =, e.g. x=0..6'));
    parser.next();
    const rangeNode = parser.parseExpression();
    ensureEof(parser);
    if (!rangeNode || rangeNode.kind !== 'range') throw new Error(L('Intervalul trebuie de forma a..b, ex. x=0..6', 'Interval must be of the form a..b, e.g. x=0..6'));
    return { kind: 'exprs', series, varName: varTok.text, rangeAst: rangeNode };
  }

  function evaluatePlotData(spec, contextRegions, opts) {
    LOCALE = opts && opts.lang === 'en' ? 'en' : 'ro';
    const env = buildEnvironment(contextRegions || [], opts);
    if (spec.kind === 'xy') {
      const xv = evaluate(spec.xAst, env, null, []);
      const yv = evaluate(spec.yAst, env, null, []);
      const numbers = (v) => (hasUnit(v) ? flatten(plain(v)).map((x) => displayNumber(v, x)) : flatten(v));
      const xs = numbers(xv);
      const ys = numbers(yv);
      if (xs.length !== ys.length) throw new Error(L(`Vectorii X (${xs.length}) și Y (${ys.length}) au lungimi diferite`, `X (${xs.length}) and Y (${ys.length}) vectors have different lengths`));
      if (xs.length < 2) throw new Error(L('Graficul XY cere minimum 2 puncte', 'XY plot requires at least 2 points'));
      const unit = hasUnit(yv) ? ` [${displayUnit(yv)}]` : '';
      return { kind: 'xy', xs, series: [{ label: astToPlain(spec.yAst) + unit, ys }] };
    }
    const rangeVal = evaluate(spec.rangeAst, env, null, []);
    const xs = flatten(rangeVal).map((v) => plainValue(v));
    if (xs.length < 2) throw new Error(L('Intervalul graficului are mai puțin de 2 puncte', 'Plot interval has fewer than 2 points'));
    const step = xs.length > 1 ? (xs[1] - xs[0]) : 1;
    // rafinează discretizarea pentru curbe netede (maxima 400 de puncte)
    const refined = [];
    const perStep = Math.max(1, Math.ceil(400 / Math.max(1, xs.length - 1)));
    for (let i = 0; i < xs.length - 1; i++) {
      for (let k = 0; k < perStep; k++) refined.push(xs[i] + (step * k) / perStep);
    }
    refined.push(xs[xs.length - 1]);
    const series = spec.series.map((ast) => {
      const ys = refined.map((x) => {
        const v = evaluate(ast, env, { [spec.varName]: x }, []);
        const u = unwrap(v);
        if (isQuantity(u)) return displayNumber(u, u.si);
        if (!isNum(u)) throw new Error(L('Seria graficului trebuie să producă valori scalare', 'Plot series must produce scalar values'));
        return u;
      });
      return { label: astToPlain(ast), ys };
    });
    return { kind: 'exprs', xs: refined, series, varName: spec.varName };
  }

  // ---------- Formatare ----------
  function formatNumber(v, decimals) {
    if (Object.is(v, -0)) v = 0;
    const abs = Math.abs(v);
    if (Number.isInteger(decimals) && abs < 1e15) {
      const fixed = v.toFixed(decimals);
      // o valoare nenulă nu se afișează niciodată ca „0.00”
      if (v === 0 || Number(fixed) !== 0) return fixed;
    }
    if (abs !== 0 && (abs < 1e-9 || abs >= 1e15)) {
      return v.toExponential(6).replace(/(\.\d*?)0+e/, '$1e').replace(/\.e/, 'e');
    }
    let s = v.toPrecision(10);
    if (s.includes('e')) return s;
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }

  function formatValue(v) {
    if (v === null || v === undefined) return '';
    if (v.symbolic) {
      return v.ast.kind === 'matrix' ? `[${v.ast.rows.map((r) => r.map(astToPlain).join(',')).join(';')}]` : astToPlain(v.ast);
    }
    v = unwrap(v);
    const withUnit = (x) => `${formatNumber(displayNumber(v, x))}${displayUnit(v) ? ' ' + displayUnit(v) : ''}`;
    if (isQuantity(v)) return withUnit(v.si);
    if (isNum(v)) return formatNumber(v);
    if (isMatrix(v)) return v.rows.map((r) => r.map(v.dims ? withUnit : formatNumber).join('  ')).join('\n');
    return String(v);
  }

  const api = {
    tokenize, parseLine, parseExpressionString, parsePlotSpec, evaluatePlotData,
    evaluateDocument, evaluateSnippet, buildEnvironment,
    formatNumber, formatValue, astToPlain,
    isMatrix, isNum, isQuantity, plainValue, makeUnit, dimsLabel, displayNumber, displayUnit,
    setSymbolic(factory) { symbolicFactory = factory; symbolic = null; },
    setLocale(lang) { LOCALE = lang === 'en' ? 'en' : 'ro'; },
    getLocale() { return LOCALE; },
  };
  global.CalcEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

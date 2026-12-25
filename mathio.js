/* Traducere între sintaxa liniară a motorului și LaTeX-ul editorului 2D (MathLive).
 * Regula de siguranță: ce nu știm să traducem aruncă eroare, nu ghicim. */
(function (global) {
  'use strict';
  const Engine = global.CalcEngine || require('./engine.js');

  const GREEK = { pi: 'π', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'µ', rho: 'ρ', sigma: 'σ', tau: 'tau', phi: 'φ', varphi: 'φ', omega: 'ω', Delta: 'Δ', Sigma: 'Σ', Phi: 'Φ', Omega: 'Ω' };
  const SYMBOLS = { cdot: '*', times: '*', ast: '*', div: '/', le: '<=', leq: '<=', ge: '>=', geq: '>=', ne: '!=', neq: '!=', coloneq: ':=', coloneqq: ':=', colon: ':', lbrack: '[', rbrack: ']', lparen: '(', rparen: ')', vert: '|', mid: '|', degree: '°', circ: '°', prime: "'", lt: '<', gt: '>' };
  const SPACES = new Set([' ', ',', ':', ';', 'quad', 'qquad', '~']);
  const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'det', 'min', 'max']);
  const ARC = { arcsin: 'asin', arccos: 'acos', arctan: 'atan' };

  function fail(what) {
    throw new Error(`Formula nu poate fi tradusă / Cannot translate: ${what}`);
  }

  function latexToLinear(latex) {
    // spațiul de după o comandă o doar termină (convenția TeX)
    const tokens = (String(latex).match(/\\[A-Za-z]+ *|\\.|[\s\S]/g) || []).map((t) => (/^\\[A-Za-z]/.test(t) ? t.trim() : t));
    let i = 0;
    const isName = (c) => /^[\p{L}\p{N}_]$/u.test(c);
    // un argument LaTeX: {grup} sau un singur simbol
    function group() {
      while (tokens[i] === ' ') i++;
      if (tokens[i] === '{') { i++; return sequence('}'); }
      if (i >= tokens.length) fail('argument lipsă');
      return atom();
    }
    function rawGroup() {
      if (tokens[i++] !== '{') fail('{');
      let depth = 1, out = '';
      for (; i < tokens.length; i++) {
        if (tokens[i] === '{') depth++;
        else if (tokens[i] === '}' && --depth === 0) { i++; return out; }
        out += tokens[i];
      }
      return fail('}');
    }
    const wrap = (s) => (/^[\p{L}\p{N}_.]+$/u.test(s) ? s : `(${s})`);
    function matrix() {
      const env = rawGroup();
      if (!/matrix$/.test(env)) fail(env);
      const rows = [[]];
      for (;;) {
        rows[rows.length - 1].push(sequence('&', '\\\\', '\\end').trim());
        const stop = tokens[i - 1];
        if (stop === '\\\\') rows.push([]);
        if (stop === '\\end') { rawGroup(); break; }
      }
      return `[${rows.filter((r) => r.some(Boolean)).map((r) => r.join(',')).join(';')}]`;
    }
    function atom() {
      const tok = tokens[i++];
      if (tok === '{') return sequence('}');
      // „x^10” în TeX este x¹ urmat de 0: fără spațiu am calcula altceva decât se vede
      const gap = () => (i < tokens.length && isName(tokens[i]) ? ' ' : '');
      if (tok === '^') {
        const exp = group();
        return exp === "'" ? "'" : `^${wrap(exp)}${gap()}`;
      }
      if (tok === '_') {
        const sub = group().replace(/[^\p{L}\p{N}_]/gu, () => fail('indice / subscript'));
        return `_${sub}${gap()}`;
      }
      if (tok === '~') return ' ';
      if (tok === '−') return '-';
      if (tok[0] !== '\\') return tok;
      const name = tok.slice(1);
      if (SPACES.has(name)) return ' ';
      if (name === '!') return '';
      if (GREEK[name]) return GREEK[name];
      if (SYMBOLS[name]) return SYMBOLS[name];
      if (FUNCTIONS.has(name)) return name;
      if (ARC[name]) return ARC[name];
      if (name === '{') return fail('{ }');
      if (name === 'left' || name === 'right') {
        const d = atom();
        if (d === '.') return '';
        if (d !== '|') return d;
        if (name === 'right') return fail('|');
        const inner = sequence('\\right');
        if (atom() !== '|') fail('|');
        return `abs(${inner})`;
      }
      if (name === 'lvert') { return `abs(${sequence('\\rvert')})`; }
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const num = group(), den = group();
        return `\u0001${wrap(num)}/${wrap(den)}\u0002`;
      }
      if (name === 'sqrt') {
        if (tokens[i] === '[') {
          i++;
          const n = sequence(']');
          return `\u0001${wrap(group())}^(1/${wrap(n)})\u0002`;
        }
        const inner = group();
        return `sqrt${/^\([^()]*\)$/.test(inner) ? inner : `(${inner})`}`;
      }
      if (name === 'mathrm' || name === 'operatorname' || name === 'mathit' || name === 'text') {
        while (tokens[i] === '*') i++;
        return group();
      }
      if (name === 'differentialD') return 'd';
      if (name === 'exponentialE') return 'e';
      if (name === 'begin') return matrix();
      return fail(tok);
    }
    function sequence(...stops) {
      let out = '';
      for (;;) {
        if (i >= tokens.length) {
          if (stops.length) fail(`lipsește ${stops[0]}`);
          return out;
        }
        if (stops.includes(tokens[i])) { i++; return out; }
        const command = tokens[i][0] === '\\';
        const part = atom();
        // „π r” nu trebuie să devină numele „πr”
        if (command && part && isName(part[0]) && out && isName(out.slice(-1))) out += ' ';
        out += part;
        if (command && part && isName(part.slice(-1)) && i < tokens.length && tokens[i] !== '_' && isName(tokens[i])) out += ' ';
      }
    }
    // parantezele fracției sunt necesare doar dacă are vecini care s-ar lega de ea
    const text = sequence()
      .replace(/(^|[([,;=+\-<>] *)\u0001([^\u0001\u0002]*)\u0002(?= *(?:$|[)\],;+\-<>=!:]))/g, '$1$2')
      .replace(/\u0001/g, '(').replace(/\u0002/g, ')');
    return text.replace(/ {2,}/g, ' ').trim();
  }

  /* ---------- liniar → LaTeX ---------- */
  const LEVEL = { range: 0, cmp: 1, '+': 2, '-': 2, '*': 3, '.*': 3, './': 3, neg: 4, '^': 5, '.^': 5 };
  const level = (n) => (n.kind === 'bin' ? (n.op === '/' ? 9 : LEVEL[n.op]) : n.kind in LEVEL ? LEVEL[n.kind] : 9);
  const paren = (s) => `\\left(${s}\\right)`;
  const greekCommand = Object.fromEntries(Object.entries(GREEK).filter(([k]) => k !== 'tau' && !k.startsWith('var')).map(([k, v]) => [v, `\\${k} `]));

  function name(n) {
    if (n === 'degC' || n === 'degF') return `\\degree ${n.slice(3)}`;
    const [head, ...sub] = n.split('_');
    const base = [...head].map((c) => greekCommand[c] || c).join('');
    return sub.length ? `${base}_{${sub.join('\\_')}}` : base;
  }

  function node(n, min) {
    const s = raw(n);
    return level(n) < (min || 0) ? paren(s) : s;
  }
  function raw(n) {
    switch (n.kind) {
      case 'num': return Engine.formatNumber(n.value) === String(n.value) ? String(n.value) : fail('număr / number');
      case 'temp': return `${n.value}\\:\\degree ${n.unit.slice(3)}`;
      case 'var': return name(n.name);
      case 'neg': return `-${node(n.arg, 4)}`;
      case 'fact': return `${node(n.arg, 9)}!`;
      case 'transpose': return `${node(n.arg, 9)}^{\\prime}`;
      case 'cmp': return `${node(n.left, 2)}${{ '<=': '\\le ', '>=': '\\ge ', '!=': '\\ne ', '==': '==' }[n.op] || n.op}${node(n.right, 2)}`;
      case 'range': return n.step ? fail('interval cu pas / stepped range') : `${node(n.start, 1)}..${node(n.end, 1)}`;
      case 'index': return `${node(n.target, 9)}\\left\\lbrack ${n.indices.map((x) => node(x)).join(',')}\\right\\rbrack `;
      case 'matrix': return `\\begin{bmatrix}${n.rows.map((r) => r.map((x) => node(x)).join(' & ')).join('\\\\ ')}\\end{bmatrix}`;
      case 'call':
        if (n.name === 'sqrt' && n.args.length === 1) return `\\sqrt{${node(n.args[0])}}`;
        return `${name(n.name)}${paren(n.args.map((a) => node(a)).join(','))}`;
      case 'bin': {
        const { op, left, right } = n;
        if (op === '/') return `\\frac{${node(left)}}{${node(right)}}`;
        if (op === '^') return `${left.kind === 'bin' && left.op === '/' ? paren(raw(left)) : node(left, 9)}^{${node(right)}}`;
        if (op === '.*' || op === './' || op === '.^') return fail(op);
        const p = LEVEL[op];
        const sym = op !== '*' ? op : n.implicit ? '\\:' : '\\cdot ';
        return `${node(left, p)}${sym}${node(right, op === '-' ? p + 1 : p)}`;
      }
      default: return fail(n.kind);
    }
  }

  const same = (a, b) => JSON.stringify(a, (k, v) => (k === 'implicit' ? undefined : v)) === JSON.stringify(b, (k, v) => (k === 'implicit' ? undefined : v));

  // LaTeX pentru o linie, sau null dacă editorul 2D nu o poate reprezenta fără să-i schimbe sensul.
  function linearToLatex(src, defined) {
    if (!String(src).trim()) return '';
    try {
      const parsed = Engine.parseLine(src, defined);
      let latex = node(parsed.body);
      if (parsed.type === 'define-var') latex = `${name(parsed.name)}\\coloneq ${latex}`;
      if (parsed.type === 'define-func') latex = `${name(parsed.name)}${paren(parsed.params.map(name).join(','))}\\coloneq ${latex}`;
      if (parsed.type === 'eval' && /=\s*$/.test(src)) latex += '=';
      return same(parsed, Engine.parseLine(latexToLinear(latex), defined)) ? latex : null;
    } catch (_) {
      return null;
    }
  }

  const api = { latexToLinear, linearToLatex };
  global.MathIO = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

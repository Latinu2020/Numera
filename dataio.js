/*
 * Utilitare pure pentru date: CSV (citire/scriere), normalizare tabele,
 * nume de variabile/foi sigure. Folosit în renderer și testabil în Node.
 * CSV-ul exportat folosește „;” (compatibil Excel română) și ghilimele RFC4180.
 */
(function (global) {
  'use strict';

  function parseCSVText(text) {
    const src = String(text || '').replace(/^\ufeff/, '');
    // detectarea delimitatorului după prima linie ne-golită
    const firstLine = src.split(/\r\n|\n|\r/).find((l) => l.trim() !== '') || '';
    const candidates = [';', ',', '\t', '|'];
    let best = ';';
    let bestCount = -1;
    for (const d of candidates) {
      const c = countOutsideQuotes(firstLine, d);
      if (c > bestCount) { bestCount = c; best = d; }
    }
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    const endField = () => { row.push(field); field = ''; };
    const endRow = () => { endField(); rows.push(row); row = []; };
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += ch;
        continue;
      }
      if (ch === '"' && field === '') { inQuotes = true; continue; }
      if (ch === best) { endField(); continue; }
      if (ch === '\r') { if (src[i + 1] === '\n') i++; endRow(); continue; }
      if (ch === '\n') { endRow(); continue; }
      field += ch;
    }
    if (field.length || row.length) endRow();
    return { delimiter: best, rows };
  }

  function countOutsideQuotes(line, delim) {
    let inQ = false, n = 0;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQ = !inQ;
      else if (ch === delim && !inQ) n++;
    }
    return n;
  }

  function aoaToCsv(aoa, delimiter) {
    const d = delimiter || ';';
    const esc = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[";\n\r,]/.test(s) || s.includes(d) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return aoa.map((row) => row.map(esc).join(d)).join('\r\n');
  }

  function parseNumberCell(s) {
    if (s === null || s === undefined) return null;
    let t = String(s).trim().replace(/\s+/g, '');
    if (t === '') return null;
    // zecimală cu virgulă (Excel RO) când delimiterul e „;”
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
    else if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');
    if (!/^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return null;
    const v = Number(t);
    return Number.isFinite(v) ? v : null;
  }

  function normalizeDataset(aoa) {
    let rows = (aoa || []).map((r) => (Array.isArray(r) ? r : [r]).map((c) => (c === null || c === undefined ? '' : String(c))));
    // elimină rândurile complet goale de la sfârșit și celulele goale în exces
    while (rows.length && rows[rows.length - 1].every((c) => String(c).trim() === '')) rows.pop();
    const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
    rows = rows.map((r) => {
      const out = r.slice();
      while (out.length < width) out.push('');
      return out;
    });
    if (!rows.length) return { headers: [], rows: [], hasHeader: false };

    const first = rows[0];
    const second = rows[1] || [];
    const nonEmptyFirst = first.filter((c) => String(c).trim() !== '');
    const firstAllText = nonEmptyFirst.length > 0 && nonEmptyFirst.every((c) => parseNumberCell(c) === null);
    const secondHasNumber = second.some((c) => parseNumberCell(c) !== null);
    const hasHeader = firstAllText && (secondHasNumber || rows.length === 1);
    if (!hasHeader) {
      return {
        hasHeader: false,
        headers: first.map((_, i) => `Col${i + 1}`),
        rows,
      };
    }
    const seen = new Map();
    const headers = first.map((c, i) => {
      let h = String(c).trim() || `Col${i + 1}`;
      const n = (seen.get(h) || 0) + 1;
      seen.set(h, n);
      return n > 1 ? `${h}_${n}` : h;
    });
    return { hasHeader: true, headers, rows: rows.slice(1) };
  }

  function sanitizeIdentifier(name, taken) {
    let base = String(name || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!base) base = 'Col';
    if (/^[0-9]/.test(base)) base = 'C_' + base;
    let candidate = base;
    let k = 2;
    while (taken && taken.has(candidate)) candidate = `${base}_${k++}`;
    if (taken) taken.add(candidate);
    return candidate;
  }

  function sanitizeSheetName(name, taken) {
    let base = String(name || 'Foaie')
      .replace(/[\\/?*[\]:]/g, '_')
      .trim()
      .slice(0, 31) || 'Foaie';
    let candidate = base;
    let k = 2;
    while (taken && taken.has(candidate)) {
      const suffix = `_${k++}`;
      candidate = base.slice(0, 31 - suffix.length) + suffix;
    }
    if (taken) taken.add(candidate);
    return candidate;
  }

  /** Convertește un AOA în blocuri de regiuni gata de inserat pe foaie. */
  function datasetToRegions(dataset, opts) {
    // opts: { title, baseName, takenNames:Set, lang:'ro'|'en', maxRows }
    const lang = (opts && opts.lang) || 'ro';
    const taken = (opts && opts.takenNames) || new Set();
    const maxRows = (opts && opts.maxRows) || 2000;
    const headers = dataset.headers || [];
    const rows = dataset.rows || [];
    const titleText = (opts && opts.title) || (lang === 'en' ? 'Imported data' : 'Date importate');
    const regions = [];
    regions.push({ type: 'text', content: `${titleText}: ${headers.length} × ${rows.length}` });
    regions.push({
      type: 'table',
      name: (opts && opts.baseName) || titleText,
      content: '',
      data: { headers: headers.slice(), rows: rows.map((r) => r.slice()) },
    });

    const truncated = rows.length > maxRows;
    const useRows = truncated ? rows.slice(0, maxRows) : rows;
    const numericCols = [];
    headers.forEach((header, ci) => {
      const cells = useRows.map((r) => r[ci]);
      const parsed = cells.map(parseNumberCell);
      const nonEmpty = parsed.filter((v) => v !== null).length;
      const isNumeric = nonEmpty > 0 && nonEmpty >= Math.ceil(cells.filter((c) => String(c).trim() !== '').length * 0.8);
      if (isNumeric) {
        const varName = sanitizeIdentifier(header, taken);
        const colVals = parsed.map((v) => (v === null ? '0' : String(v)));
        regions.push({ type: 'math', content: `${varName} := [${colVals.join(';')}]` });
        numericCols.push(ci);
      }
    });

    if (numericCols.length >= 2) {
      const matrixName = sanitizeIdentifier(lang === 'en' ? 'Data' : 'Date', taken);
      const mRows = useRows.slice(0, Math.min(useRows.length, 500)).map((r) =>
        numericCols.map((ci) => {
          const v = parseNumberCell(r[ci]);
          return v === null ? '0' : String(v);
        }).join(',')
      );
      regions.push({ type: 'math', content: `${matrixName} := [${mRows.join(';')}]` });
    }

    if (truncated) {
      regions.push({
        type: 'text',
        content: lang === 'en'
          ? `(table truncated to ${maxRows} rows in variables)`
          : `(variabilele sunt trunchiate la ${maxRows} rânduri)`,
      });
    }
    return regions;
  }

  // Antetul și setările documentului, curățate (vin din fișier, deci nu le credem pe cuvânt).
  function normalizeDoc(raw) {
    const d = raw || {};
    const text = (v) => String(v == null ? '' : v).slice(0, 200);
    const decimals = Number.isInteger(d.decimals) && d.decimals >= 0 && d.decimals <= 10 ? d.decimals : null;
    return { title: text(d.title), project: text(d.project), author: text(d.author), date: text(d.date), decimals };
  }

  const api = {
    normalizeDoc, parseCSVText, aoaToCsv, parseNumberCell, normalizeDataset,
    sanitizeIdentifier, sanitizeSheetName, datasetToRegions,
  };
  global.DataIO = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

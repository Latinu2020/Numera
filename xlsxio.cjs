// Citire/scriere .xlsx (fără parser SheetJS vulnerabil). Doar .xlsx; formatul vechi .xls nu e suportat.
const readExcelFile = require('read-excel-file/node').default || require('read-excel-file/node');
const writeExcelFile = require('write-excel-file/node').default || require('write-excel-file/node');

const MAX_BYTES = 50 * 1024 * 1024; // fișier mai mare de 50 MB = refuzat (protecție la fișiere-bombă)

function cellToString(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

async function readXlsx(filePath) {
  const fs = require('fs');
  if ((await fs.promises.stat(filePath)).size > MAX_BYTES) throw new Error('Fișier Excel prea mare (> 50 MB)');
  const sheets = await readExcelFile(filePath);
  return sheets.map((s) => ({ name: s.sheet, rows: s.data.map((row) => row.map(cellToString)) }));
}

function sanitizeSheetName(name, taken) {
  const base = String(name || 'Foaie').replace(/[\\/?*[\]:]/g, '_').trim().slice(0, 31) || 'Foaie';
  let candidate = base;
  let k = 2;
  while (taken.has(candidate)) {
    const suffix = `_${k++}`;
    candidate = base.slice(0, 31 - suffix.length) + suffix;
  }
  taken.add(candidate);
  return candidate;
}

async function writeXlsx(filePath, sheets) {
  const taken = new Set();
  const out = (sheets || []).map((s) => ({
    sheet: sanitizeSheetName(s.name, taken),
    data: (s.aoa && s.aoa.length ? s.aoa : [['']]).map((row) => row.map((v) => (v === '' || v === undefined || v === null ? null : v))),
  }));
  if (!out.length) out.push({ sheet: 'Foaie', data: [[null]] });
  await writeExcelFile(out).toFile(filePath);
}

module.exports = { readXlsx, writeXlsx, sanitizeSheetName };

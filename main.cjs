const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let XLSX = null;
try { XLSX = require('xlsx'); } catch (_) { XLSX = null; }

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 920,
    minWidth: 980,
    minHeight: 640,
    title: 'Aplicație Numerică — foaie de calcul',
    backgroundColor: '#c9d3df',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));
  return win;
}

// ----- Fișiere foaie (.ncalc propriu) -----
ipcMain.handle('file:open', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Deschide foaie de calcul',
    properties: ['openFile'],
    filters: [
      { name: 'Foaie Aplicație Numerică', extensions: ['ncalc', 'json'] },
      { name: 'Toate fișierele', extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths.length) return null;
  const filePath = result.filePaths[0];
  return { path: filePath, content: await fs.promises.readFile(filePath, 'utf8') };
});

ipcMain.handle('file:save', async (_event, payload) => {
  const result = await dialog.showSaveDialog({
    title: 'Salvează foaie de calcul',
    defaultPath: payload.defaultName || 'foaie.ncalc',
    filters: [
      { name: 'Foaie Aplicație Numerică', extensions: ['ncalc'] },
      { name: 'JSON (compatibil vechi)', extensions: ['json'] },
    ],
  });
  if (result.canceled || !result.filePath) return null;
  await fs.promises.writeFile(result.filePath, payload.content, 'utf8');
  return { path: result.filePath };
});

// ----- Date CSV / Excel: deschidere -----
function cellToString(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

ipcMain.handle('data:open', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Importă date (CSV / Excel)',
    properties: ['openFile'],
    filters: [
      { name: 'Date CSV / Excel', extensions: ['csv', 'tsv', 'xlsx', 'xls'] },
      { name: 'Toate fișierele', extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths.length) return null;
  const filePath = result.filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.xlsx' || ext === '.xls') {
    if (!XLSX) throw new Error('Modulul Excel (xlsx) nu este instalat. Rulează: npm.cmd install');
    const wb = XLSX.readFile(filePath, { cellDates: true });
    const sheets = wb.SheetNames.map((name) => {
      const ws = wb.Sheets[name];
      const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      return { name, rows: aoa.map((row) => row.map(cellToString)) };
    });
    return { kind: 'excel', path: filePath, sheets };
  }
  const text = await fs.promises.readFile(filePath, 'utf8');
  return { kind: 'csv', path: filePath, text };
});

// ----- Export CSV / Excel -----
function sanitizeSheetName(name, taken) {
  let base = String(name || 'Foaie').replace(/[\\/?*[\]:]/g, '_').trim().slice(0, 31) || 'Foaie';
  let candidate = base;
  let k = 2;
  while (taken.has(candidate)) {
    const suffix = `_${k++}`;
    candidate = base.slice(0, 31 - suffix.length) + suffix;
  }
  taken.add(candidate);
  return candidate;
}

ipcMain.handle('data:export', async (_event, payload) => {
  const isCsv = payload.kind === 'csv';
  const result = await dialog.showSaveDialog({
    title: isCsv ? 'Exportă CSV' : 'Exportă Excel',
    defaultPath: payload.defaultName || (isCsv ? 'date.csv' : 'date.xlsx'),
    filters: isCsv
      ? [{ name: 'CSV (Excel)', extensions: ['csv'] }]
      : [{ name: 'Excel Workbook', extensions: ['xlsx'] }],
  });
  if (result.canceled || !result.filePath) return null;
  const filePath = result.filePath;
  if (isCsv) {
    await fs.promises.writeFile(filePath, '﻿' + (payload.csvText || ''), 'utf8');
    return { path: filePath };
  }
  if (!XLSX) throw new Error('Modulul Excel (xlsx) nu este instalat. Rulează: npm.cmd install');
  const wb = XLSX.utils.book_new();
  const taken = new Set();
  for (const sheet of payload.sheets || []) {
    const name = sanitizeSheetName(sheet.name, taken);
    const ws = XLSX.utils.aoa_to_sheet(sheet.aoa || []);
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  if (!(payload.sheets || []).length) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['']]), 'Foaie');
  }
  XLSX.writeFile(wb, filePath);
  return { path: filePath };
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

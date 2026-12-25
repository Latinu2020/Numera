const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const { readXlsx, writeXlsx } = require('./xlsxio.cjs');

let lang = 'ro';
ipcMain.on('app:lang', (_event, value) => { lang = value === 'en' ? 'en' : 'ro'; });

// Renderer-ul poate rescrie fără dialog doar fișiere alese de utilizator într-un dialog.
const chosenPaths = new Set();

// Scriere atomică: o întrerupere nu lasă foaia pe jumătate scrisă.
async function writeAtomic(filePath, content) {
  const tmp = `${filePath}.tmp`;
  await fs.promises.writeFile(tmp, content, 'utf8'); // pentru Buffer (PDF) codarea e ignorată
  await fs.promises.rename(tmp, filePath);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 920,
    minWidth: 980,
    minHeight: 640,
    title: 'Numera',
    backgroundColor: '#ffffff', // culoarea ferestrei apare în marginile PDF-ului
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenu(null);
  win.webContents.on('will-prevent-unload', (event) => {
    const en = lang === 'en';
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      buttons: en ? ['Cancel', 'Close without saving'] : ['Renunță', 'Închide fără salvare'],
      defaultId: 0,
      cancelId: 0,
      message: en ? 'The sheet has unsaved changes.' : 'Foaia are modificări nesalvate.',
    });
    if (choice === 1) event.preventDefault(); // permite închiderea
  });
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
  chosenPaths.add(filePath);
  return { path: filePath, content: await fs.promises.readFile(filePath, 'utf8') };
});

ipcMain.handle('file:save', async (_event, payload) => {
  let filePath = payload.path;
  if (payload.saveAs || !chosenPaths.has(filePath)) {
    const result = await dialog.showSaveDialog({
      title: 'Salvează foaie de calcul',
      defaultPath: filePath || payload.defaultName || 'foaie.ncalc',
      filters: [
        { name: 'Foaie Aplicație Numerică', extensions: ['ncalc'] },
        { name: 'JSON (compatibil vechi)', extensions: ['json'] },
      ],
    });
    if (result.canceled || !result.filePath) return null;
    filePath = result.filePath;
    chosenPaths.add(filePath);
  }
  await writeAtomic(filePath, payload.content);
  return { path: filePath };
});

// ----- Date CSV / Excel: deschidere -----
ipcMain.handle('data:open', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Importă date (CSV / Excel)',
    properties: ['openFile'],
    filters: [
      { name: 'Date CSV / Excel', extensions: ['csv', 'tsv', 'xlsx'] },
      { name: 'Toate fișierele', extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths.length) return null;
  const filePath = result.filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.xlsx') {
    return { kind: 'excel', path: filePath, sheets: await readXlsx(filePath) };
  }
  if (ext === '.xls') throw new Error('Formatul vechi .xls nu este suportat — salvează fișierul ca .xlsx sau .csv în Excel.');
  const text = await fs.promises.readFile(filePath, 'utf8');
  return { kind: 'csv', path: filePath, text };
});

// ----- Export CSV / Excel -----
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
  await writeXlsx(filePath, payload.sheets);
  return { path: filePath };
});

// ----- Export PDF (A4, cu titlul și numărul paginii în subsol) -----
const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

ipcMain.handle('pdf:export', async (event, payload) => {
  const result = await dialog.showSaveDialog({
    title: lang === 'en' ? 'Export PDF' : 'Exportă PDF',
    defaultPath: payload.defaultName || 'foaie.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (result.canceled || !result.filePath) return null;
  const pdf = await event.sender.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font-size:8px;padding:0 15mm;display:flex;justify-content:space-between"><span>${escapeHtml(payload.title || '')}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margins: { top: 0.6, bottom: 0.7, left: 0.6, right: 0.6 }, // inch
  });
  await writeAtomic(result.filePath, pdf);
  return { path: result.filePath };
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

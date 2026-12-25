/* Interfața foii de calcul v2: bilingv RO/EN, regiuni math/text/plot/table,
 * randare matematică, grafice XY, import/export CSV și Excel, zoom. */
(function () {
  'use strict';

  const Engine = window.CalcEngine;
  const DataIO = window.DataIO;
  const { evaluateDocument, formatValue, formatNumber, displayNumber, displayUnit, isMatrix, isQuantity, parseLine, parsePlotSpec, evaluatePlotData } = Engine;

  const STORAGE_KEY = 'aplicatie-numerica:foaie-v2';
  const LANG_KEY = 'aplicatie-numerica:lang';
  const ZOOM_KEY = 'aplicatie-numerica:zoom';
  const OWN_FORMAT = 'aplicatie-numerica-foaie';
  const OWN_EXT = '.ncalc';

  /* ================= I18n ================= */
  const STR = {
    ro: {
      appName: 'Aplicație Numerică', docUnsaved: 'foaie de calcul — nesalvată', docNew: 'foaie nouă',
      tabFile: 'Fișier', tabMath: 'Matematică', tabUnits: 'Unități', tabPlot: 'Grafic', tabData: 'Date', tabView: 'Vizualizare',
      editor2d: 'Editor 2D', computes: 'calculează:', untranslated: 'Formulă netradusă. Deschide caseta și corecteaz-o (din exponent, indice sau numitor ieși cu →).',
      exportPdf: 'Export PDF', decimals: 'Zecimale:', decimalsAuto: 'Auto',
      docHeader: 'Antetul documentului', docTitleField: 'Titlul documentului', docProject: 'Proiect', docAuthor: 'Autor', docDate: 'Data',
      new: 'Nou', open: 'Deschide .ncalc', save: 'Salvează', saveAs: 'Salvează ca…', undo: 'Anulează', redo: 'Refă',
      confirmDiscard: 'Foaia are modificări nesalvate. Continui fără să le salvezi?', cancel: 'Renunță', proceed: 'Continuă fără salvare', sample: 'Exemplu', clearAll: 'Șterge tot',
      ownFormatNote: 'Format propriu: .ncalc',
      equation: 'Ecuație', text: 'Text',
      unitsInsert: 'Inserează unitatea:', unitsNote: 'Conversie: to(valoare, unitate)',
      plotFunction: 'Grafic funcție', plotXY: 'Grafic XY (exemplu)', plotNote: 'plot sin(x), cos(x) | x=0..6.28 · plot(xv, yv)',
      importData: 'Import CSV / Excel', exportCsv: 'Export CSV', exportExcel: 'Export Excel',
      dataNote: 'Importul creează tabel + variabile coloană pe foaie',
      zoomReset: '100%', help: 'Ajutor',
      ready: 'Gata', errors: (n) => `${n} eroare${n === 1 ? '' : 'i'} — verifică casetele marcate`,
      saved: (p) => `Salvat: ${p}`, opened: (p) => `Deschis: ${p}`,
      saveDownloaded: 'Salvat (descărcare)', exported: (p) => `Exportat: ${p}`,
      imported: (name, n) => `Importat ${name}: ${n} regiuni adăugate`,
      errorPrefix: 'Eroare',
      newSheet: 'Foaie nouă', sampleLoaded: 'Exemplu încărcat', cleared: 'Foaie golită',
      defined: 'definit', mathPlaceholder: 'ecuație (ex. x := 5)', textPlaceholder: 'Text…',
      plotPlaceholder: 'plot sin(x), cos(x) | x=0..6.28',
      toText: 'Transformă în text', toMath: 'Transformă în ecuație', deleteRegion: 'Șterge caseta',
      drag: 'Trage pentru a muta caseta', dragHint: 'Trage',
      emptyNote: 'Foaia este goală — apasă „+ Ecuație” sau dă clic aici și tastează.',
      pageHint: 'Clic pe foaie → tastează o ecuație. Exemplu: r := 2.5, apoi π·r². Enter = casetă nouă.',
      regions: (n) => `${n} caset${n === 1 ? 'ă' : 'e'}`,
      sheetResults: 'Rezultate', colNum: '#', colType: 'Tip', colExpr: 'Expresie', colValue: 'Valoare', colUnit: 'Unitate', colDims: 'Dimensiuni',
      typeText: 'Text', typePlot: 'Grafic', typeTable: 'Tabel', typeMath: 'Ecuație',
      tableMeta: (r, c) => `${r} rânduri × ${c} coloane`,
      tableMore: (n) => `… și încă ${n} rânduri (afișate primele 200)`,
      exportThisCsv: 'Exportă acest tabel ca CSV', exportThisXlsx: 'Exportă acest tabel ca Excel',
      desktopRequired: 'Exportul Excel necesită aplicația desktop (rulează prin npm.cmd start).',
      importFailed: 'Import eșuat', exportFailed: 'Export eșuat', openFailed: 'Deschidere eșuată',
      defaultFile: 'foaie.ncalc', defaultCsv: 'rezultate.csv', defaultXlsx: 'rezultate.xlsx',
      sampleTitle: 'Exemplu — aria, volumul, unități și grafic',
      sampleUnits: 'Unități de măsură și conversii',
      sampleFunc: 'Funcție definită și graficul ei',
      sampleMatrix: 'Matrice: determinant și transpusa',
      sampleSolve: 'Ecuație rezolvată: x² = 2',
      sampleIntegral: 'Integrala lui x² de la 0 la 1',
    },
    en: {
      appName: 'Numeric Application', docUnsaved: 'calculation sheet — unsaved', docNew: 'new sheet',
      tabFile: 'File', tabMath: 'Math', tabUnits: 'Units', tabPlot: 'Plot', tabData: 'Data', tabView: 'View',
      editor2d: '2D editor', computes: 'computes:', untranslated: 'Untranslated formula. Open the region and fix it (press → to leave an exponent, subscript or denominator).',
      exportPdf: 'Export PDF', decimals: 'Decimals:', decimalsAuto: 'Auto',
      docHeader: 'Document header', docTitleField: 'Document title', docProject: 'Project', docAuthor: 'Author', docDate: 'Date',
      new: 'New', open: 'Open .ncalc', save: 'Save', saveAs: 'Save as…', undo: 'Undo', redo: 'Redo',
      confirmDiscard: 'The sheet has unsaved changes. Continue without saving them?', cancel: 'Cancel', proceed: 'Continue without saving', sample: 'Sample', clearAll: 'Clear all',
      ownFormatNote: 'Own format: .ncalc',
      equation: 'Equation', text: 'Text',
      unitsInsert: 'Insert unit:', unitsNote: 'Conversion: to(value, unit)',
      plotFunction: 'Function plot', plotXY: 'XY plot (sample)', plotNote: 'plot sin(x), cos(x) | x=0..6.28 · plot(xv, yv)',
      importData: 'Import CSV / Excel', exportCsv: 'Export CSV', exportExcel: 'Export Excel',
      dataNote: 'Import creates a table + column variables on the sheet',
      zoomReset: '100%', help: 'Help',
      ready: 'Ready', errors: (n) => `${n} error${n === 1 ? '' : 's'} — check the marked regions`,
      saved: (p) => `Saved: ${p}`, opened: (p) => `Opened: ${p}`,
      saveDownloaded: 'Saved (download)', exported: (p) => `Exported: ${p}`,
      imported: (name, n) => `Imported ${name}: ${n} regions added`,
      errorPrefix: 'Error',
      newSheet: 'New sheet', sampleLoaded: 'Sample loaded', cleared: 'Sheet cleared',
      defined: 'defined', mathPlaceholder: 'equation (e.g. x := 5)', textPlaceholder: 'Text…',
      plotPlaceholder: 'plot sin(x), cos(x) | x=0..6.28',
      toText: 'Convert to text', toMath: 'Convert to equation', deleteRegion: 'Delete region',
      drag: 'Drag to move the region', dragHint: 'Drag',
      emptyNote: 'The sheet is empty — press “+ Equation” or click here and type.',
      pageHint: 'Click the sheet → type an equation. Example: r := 2.5, then π·r². Enter = new region.',
      regions: (n) => `${n} region${n === 1 ? '' : 's'}`,
      sheetResults: 'Results', colNum: '#', colType: 'Type', colExpr: 'Expression', colValue: 'Value', colUnit: 'Unit', colDims: 'Dimensions',
      typeText: 'Text', typePlot: 'Plot', typeTable: 'Table', typeMath: 'Equation',
      tableMeta: (r, c) => `${r} rows × ${c} columns`,
      tableMore: (n) => `… and ${n} more rows (first 200 shown)`,
      exportThisCsv: 'Export this table as CSV', exportThisXlsx: 'Export this table as Excel',
      desktopRequired: 'Excel export requires the desktop app (run via npm.cmd start).',
      importFailed: 'Import failed', exportFailed: 'Export failed', openFailed: 'Open failed',
      defaultFile: 'sheet.ncalc', defaultCsv: 'results.csv', defaultXlsx: 'results.xlsx',
      sampleTitle: 'Sample — area, volume, units and plot',
      sampleUnits: 'Units of measurement and conversions',
      sampleFunc: 'Defined function and its plot',
      sampleMatrix: 'Matrix: determinant and transpose',
      sampleSolve: 'Solved equation: x² = 2',
      sampleIntegral: 'Integral of x² from 0 to 1',
    },
  };

  let lang = 'ro';
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang === 'en' || savedLang === 'ro') lang = savedLang;
  } catch (_) { /* ignore */ }

  const t = (key) => {
    const v = STR[lang][key];
    return v === undefined ? STR.ro[key] : v;
  };

  let zoom = 1;
  try {
    const z = parseFloat(localStorage.getItem(ZOOM_KEY));
    if (Number.isFinite(z) && z >= 0.6 && z <= 1.6) zoom = z;
  } catch (_) { /* ignore */ }

  /* ================= Stare ================= */
  const page = document.getElementById('page');
  const statusText = document.getElementById('statusText');
  const regionCountEl = document.getElementById('regionCount');
  const statusChip = document.getElementById('statusChip');
  const docTitle = document.getElementById('docTitle');
  const fileInput = document.getElementById('fileInput');
  const dataFileInput = document.getElementById('dataFileInput');

  let regions = [];
  let doc = DataIO.normalizeDoc(); // antet și zecimale: parte din fișier
  let printing = false;
  let filePath = null;
  let savedKey = null; // conținutul de la ultima salvare/deschidere
  let activeId = null;
  let typingTag = null;
  const history = window.createHistory();
  const META_KEY = 'aplicatie-numerica:meta';

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const mathRegion = (content) => ({ id: uid(), type: 'math', content: content || '' });
  const textRegion = (content) => ({ id: uid(), type: 'text', content: content || '' });
  const plotRegion = (content) => ({ id: uid(), type: 'plot', content: content || 'plot sin(x), cos(x) | x=0..6.28' });

  function setStatus(msg, isError) {
    statusText.textContent = msg;
    statusText.classList.toggle('error', !!isError);
  }

  function escapeHTML(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function basename(p) {
    const parts = String(p || '').split(/[\\/]/);
    return parts[parts.length - 1] || String(p || '');
  }

  /* ================= I18n UI ================= */
  function helpHTML() {
    if (lang === 'en') {
      return `<h2>Quick syntax</h2><div class="help-cols"><div>
      <h3>Definitions & evaluation</h3><ul>
      <li><code>x := 5</code> or <code>x = 5</code> variable &nbsp;•&nbsp; <code>f(x) := x^2 + 2·x</code> function &nbsp;•&nbsp; <code>x =</code> show value</li>
      <li><code>x + 1</code> evaluates live; result at right. Trailing <code>=</code> also works</li>
      <li>Order matters: definitions above are visible below</li></ul>
      <h3>Operators</h3><ul>
      <li><code>+ - * / ^</code> &nbsp;•&nbsp; <code>· ÷</code> &nbsp;•&nbsp; implicit <code>2x</code> &nbsp;•&nbsp; factorial <code>5!</code></li>
      <li>Compare: <code>&lt; &gt; ≤ ≥ == !=</code> &nbsp;•&nbsp; <code>if(cond, a, b)</code></li></ul>
      <h3>Vectors & matrices</h3><ul>
      <li><code>v := 1..10</code> &nbsp;•&nbsp; <code>0:0.5:2</code> &nbsp;•&nbsp; <code>[1,2;3,4]</code></li>
      <li><code>B'</code> transpose &nbsp;•&nbsp; <code>B^-1</code> inverse &nbsp;•&nbsp; <code>det(B)</code> &nbsp;•&nbsp; <code>B[2,1]</code> indexing</li>
      <li>Elementwise: <code>.* ./ .^</code> &nbsp;•&nbsp; <code>sumrange(k^2,k,1,4)</code></li></ul></div><div>
      <h3>Units</h3><ul>
      <li><code>L := 1500 mm</code> &nbsp;•&nbsp; <code>to(L, m)</code> &nbsp;•&nbsp; <code>36 km/h</code></li>
      <li>…mm cm km s min h kg g N Pa kPa J kJ W deg …</li>
      <li>Vectors, matrices: <code>[1 m; 2 m]</code> (one kind of unit per matrix) • <code>20 °C</code>, <code>to(T, °C)</code>, differences in K</li></ul>
      <h3>Calculus & solving</h3><ul>
      <li><code>solve(x^2-2, x, 1)</code> &nbsp;•&nbsp; <code>integral(x^2, x, 0, 1)</code> &nbsp;•&nbsp; <code>deriv(x^3, x, 2)</code></li>
      <li>Symbolic: <code>diff(f, x)</code> • <code>integrate(f, x)</code> • <code>simplify</code> • <code>expand</code> • <code>factor</code> • <code>symsolve(f, x)</code> (real roots; principal solutions only for periodic equations)</li></ul>
      <h3>Plots & data</h3><ul>
      <li><code>plot sin(x), cos(x) | x=0..6.28</code> &nbsp;•&nbsp; <code>plot(xv, yv)</code></li>
      <li>File → own format <code>.ncalc</code>; Data tab → CSV / Excel import & export</li>
      <li>Functions: sin cos tan asin acos atan sinh cosh tanh sqrt exp ln log abs floor ceil round det inv identity zeros ones diag trace norm dot cross lsolve rank augment stack submatrix eigenvals eigenvecs sum mean median stdev sort corr linspace to</li></ul>
      <h3>Editing</h3><ul><li>2D editor: <code>/</code> fraction, <code>sqrt(</code> radical, <code>^</code> exponent, <code>_</code> subscript; press <code>→</code> to leave them</li><li><code>Ctrl+Z</code> / <code>Ctrl+Y</code> undo, redo • <code>Ctrl+S</code> save • <code>Ctrl+Shift+S</code> save as • <code>Ctrl+P</code> export PDF</li><li><code>Enter</code> new region • <code>↑/↓</code> navigate • <code>Backspace</code> on empty deletes • drag ⠿ reorders</li></ul>
      </div></div>`;
    }
    return `<h2>Sintaxă rapidă</h2><div class="help-cols"><div>
    <h3>Definiții și evaluare</h3><ul>
    <li><code>x := 5</code> sau <code>x = 5</code> variabilă &nbsp;•&nbsp; <code>f(x) := x^2 + 2·x</code> funcție &nbsp;•&nbsp; <code>x =</code> afișează valoarea</li>
    <li><code>x + 1</code> se evaluează live; rezultatul în dreapta. Merge și <code>=</code> final</li>
    <li>Ordinea contează: definițiile de mai sus sunt vizibile mai jos</li></ul>
    <h3>Operatori</h3><ul>
    <li><code>+ - * / ^</code> &nbsp;•&nbsp; <code>· ÷</code> &nbsp;•&nbsp; implicit <code>2x</code> &nbsp;•&nbsp; factorial <code>5!</code></li>
    <li>Comparare: <code>&lt; &gt; ≤ ≥ == !=</code> &nbsp;•&nbsp; <code>if(condiție, a, b)</code></li></ul>
    <h3>Vectori și matrice</h3><ul>
    <li><code>v := 1..10</code> &nbsp;•&nbsp; <code>0:0.5:2</code> &nbsp;•&nbsp; <code>[1,2;3,4]</code></li>
    <li><code>B'</code> transpusa &nbsp;•&nbsp; <code>B^-1</code> inversa &nbsp;•&nbsp; <code>det(B)</code> &nbsp;•&nbsp; indexare <code>B[2,1]</code></li>
    <li>Elementwise: <code>.* ./ .^</code> &nbsp;•&nbsp; <code>sumrange(k^2,k,1,4)</code></li></ul></div><div>
    <h3>Unități de măsură</h3><ul>
    <li><code>L := 1500 mm</code> &nbsp;•&nbsp; <code>to(L, m)</code> &nbsp;•&nbsp; <code>36 km/h</code></li>
    <li>…mm cm km s min h kg g N Pa kPa J kJ W deg …</li>
    <li>Vectori, matrice: <code>[1 m; 2 m]</code> (un singur fel de unitate pe matrice) • <code>20 °C</code>, <code>to(T, °C)</code>, diferențele în K</li></ul>
    <h3>Calcul și rezolvare</h3><ul>
    <li><code>solve(x^2-2, x, 1)</code> &nbsp;•&nbsp; <code>integral(x^2, x, 0, 1)</code> &nbsp;•&nbsp; <code>deriv(x^3, x, 2)</code></li>
    <li>Simbolic: <code>diff(f, x)</code> • <code>integrate(f, x)</code> • <code>simplify</code> • <code>expand</code> • <code>factor</code> • <code>symsolve(f, x)</code> (rădăcini reale; la ecuații periodice doar soluțiile principale)</li></ul>
    <h3>Grafice și date</h3><ul>
    <li><code>plot sin(x), cos(x) | x=0..6.28</code> &nbsp;•&nbsp; <code>plot(xv, yv)</code></li>
    <li>Fișier → format propriu <code>.ncalc</code>; tabul Date → import/export CSV / Excel</li>
    <li>Funcții: sin cos tan asin acos atan sinh cosh tanh sqrt exp ln log abs floor ceil round det inv identity zeros ones diag trace norm dot cross lsolve rank augment stack submatrix eigenvals eigenvecs sum mean median stdev sort corr linspace to</li></ul>
    <h3>Editare</h3><ul><li>Editor 2D: <code>/</code> fracție, <code>sqrt(</code> radical, <code>^</code> exponent, <code>_</code> indice; ieși din ele cu <code>→</code></li><li><code>Ctrl+Z</code> / <code>Ctrl+Y</code> anulează, refă • <code>Ctrl+S</code> salvează • <code>Ctrl+Shift+S</code> salvează ca • <code>Ctrl+P</code> export PDF</li><li><code>Enter</code> casetă nouă • <code>↑/↓</code> navigare • <code>Backspace</code> pe goală șterge • trage ⠿ reordonează</li></ul>
    </div></div>`;
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
    document.getElementById('btnLangRo').classList.toggle('primary', lang === 'ro');
    document.getElementById('btnLangEn').classList.toggle('primary', lang === 'en');
    document.getElementById('helpPanel').innerHTML = helpHTML();
    document.getElementById('pageHint').innerHTML =
      lang === 'ro'
        ? 'Clic pe foaie → tastează o ecuație. Exemplu: <code>r := 2.5</code>, apoi <code>π·r^2</code>. Enter = casetă nouă.'
        : 'Click the sheet → type an equation. Example: <code>r := 2.5</code>, then <code>π·r^2</code>. Enter = new region.';
    updateDocTitle();
    updateZoomLabels();
    if (window.calcAPI && window.calcAPI.setLang) window.calcAPI.setLang(lang);
    try { localStorage.setItem(LANG_KEY, lang); } catch (_) { /* ignore */ }
  }

  function setLang(newLang) {
    lang = newLang === 'en' ? 'en' : 'ro';
    applyI18n();
    render();
  }

  function updateDocTitle() {
    const dirty = isDirty();
    docTitle.textContent = filePath || t('docUnsaved');
    statusChip.classList.toggle('dirty', dirty);
    statusChip.classList.remove('error');
    statusChip.textContent = '●';
    statusChip.title = dirty ? (lang === 'en' ? 'Unsaved changes' : 'Modificări nesalvate') : (lang === 'en' ? 'Saved' : 'Salvat');
  }

  function updateZoomLabels() {
    const pct = Math.round(zoom * 100) + '%';
    document.getElementById('zoomLabel').textContent = pct;
    document.getElementById('zoomStatus').textContent = pct;
    page.style.zoom = String(zoom);
  }

  function setZoom(z) {
    zoom = Math.min(1.6, Math.max(0.6, z));
    updateZoomLabels();
    try { localStorage.setItem(ZOOM_KEY, String(zoom)); } catch (_) { /* ignore */ }
  }

  /* ================= Probă / serializare ================= */
  function sampleRegions() {
    const ro = lang === 'ro';
    return [
      textRegion(ro ? STR.ro.sampleTitle : STR.en.sampleTitle),
      mathRegion('r := 2.5'),
      mathRegion('A := π·r^2'),
      mathRegion('A'),
      mathRegion('l := 10'),
      mathRegion('V := A·l'),
      mathRegion('V ='),
      textRegion(ro ? STR.ro.sampleUnits : STR.en.sampleUnits),
      mathRegion('L := 1500 mm'),
      mathRegion('to(L, m)'),
      mathRegion('v := 36 km/h'),
      mathRegion('to(v, m/s)'),
      textRegion(ro ? STR.ro.sampleFunc : STR.en.sampleFunc),
      mathRegion('f(x) := sin(x)'),
      plotRegion('plot f(x), x/3 | x=0..6.28'),
      mathRegion('f(π/2)'),
      textRegion(ro ? STR.ro.sampleMatrix : STR.en.sampleMatrix),
      mathRegion('B := [1,2;3,4]'),
      mathRegion('det(B)'),
      mathRegion("B'"),
      textRegion(ro ? STR.ro.sampleSolve : STR.en.sampleSolve),
      mathRegion('solve(x^2-2, x, 1)'),
      textRegion(ro ? STR.ro.sampleIntegral : STR.en.sampleIntegral),
      mathRegion('integral(x^2, x, 0, 1)'),
    ];
  }

  function serialize() {
    return JSON.stringify(
      {
        format: OWN_FORMAT,
        version: 2,
        lang,
        savedAt: new Date().toISOString(),
        doc,
        regions: regions.map((r) =>
          r.type === 'table'
            ? { type: 'table', name: r.name || '', data: r.data || { headers: [], rows: [] } }
            : { type: r.type, content: r.content || '' }
        ),
      },
      null,
      2
    );
  }

  function deserialize(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.regions)) throw new Error('Format necunoscut / Unknown format');
    const loaded = data.regions.map((r) => {
      if (r && r.type === 'table') {
        return { id: uid(), type: 'table', content: '', name: String(r.name || ''), data: r.data && Array.isArray(r.data.headers) ? r.data : { headers: [], rows: [] } };
      }
      return {
        id: uid(),
        type: ['text', 'plot'].includes(r && r.type) ? r.type : 'math',
        content: String((r && r.content) ?? ''),
      };
    });
    return { regions: loaded, doc: DataIO.normalizeDoc(data.doc), lang: data.lang === 'en' ? 'en' : data.lang === 'ro' ? 'ro' : null };
  }

  function contentKey() {
    return JSON.stringify([doc, regions.map((r) => [r.type, r.content || '', r.name || '', r.data || null])]);
  }
  function isDirty() { return contentKey() !== savedKey; }
  function markSaved(key) { savedKey = key === undefined ? contentKey() : key; }

  function autosave() {
    try {
      localStorage.setItem(STORAGE_KEY, serialize());
      localStorage.setItem(META_KEY, JSON.stringify({ filePath, savedKey }));
    } catch (_) { /* ignore */ }
  }
  function loadAutosave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const d = deserialize(raw);
        if (d.regions.length) return d;
      }
    } catch (_) { /* ignore */ }
    return null;
  }

  const snapshot = () => JSON.stringify({ regions, filePath, doc });

  /* ================= Antet document ================= */
  const headerEl = document.createElement('div');
  headerEl.className = 'doc-header';
  const headerFields = ['title', 'project', 'author', 'date'].map((key) => {
    const input = document.createElement('input');
    input.className = `doc-field doc-${key}`;
    input.maxLength = 200;
    input.addEventListener('input', () => {
      // antetul nu influențează calculele: fără randare, ca să nu se piardă cursorul
      doc[key] = input.value;
      history.record(snapshot(), `doc:${key}`, Date.now());
      updateDocTitle();
      autosave();
    });
    headerEl.appendChild(input);
    return { key, input };
  });
  function renderHeader() {
    const labels = { title: 'docTitleField', project: 'docProject', author: 'docAuthor', date: 'docDate' };
    headerEl.setAttribute('aria-label', t('docHeader'));
    for (const { key, input } of headerFields) {
      input.value = doc[key];
      input.placeholder = t(labels[key]);
      input.setAttribute('aria-label', t(labels[key]));
      input.classList.toggle('empty', !doc[key]);
    }
    headerEl.classList.toggle('empty', headerFields.every(({ key }) => !doc[key]));
    document.getElementById('decimals').value = doc.decimals === null ? '' : String(doc.decimals);
  }

  /* ================= Export PDF ================= */
  async function exportPdf() {
    const api = window.calcAPI;
    printing = true;
    render();
    let done = null, failure = null;
    try {
      if (!api || !api.exportPdf) { window.print(); return; }
      const res = await api.exportPdf({
        title: doc.title,
        defaultName: (doc.title || basename(filePath || t('defaultFile')).replace(/\.[^.]+$/, '')).replace(/[\\/:*?"<>|]/g, '_') + '.pdf',
      });
      done = res && res.path;
    } catch (e) {
      failure = `${t('exportFailed')}: ${e.message || e}`;
    } finally {
      printing = false;
      render();
    }
    // după render(), care altfel ar suprascrie mesajul
    if (done) setStatus(t('exported')(done), false);
    if (failure) setStatus(failure, true);
  }

  /* ================= Editor 2D (MathLive) ================= */
  const EDITOR_KEY = 'aplicatie-numerica:editor2d';
  let use2d = !!window.MathfieldElement;
  try { use2d = use2d && localStorage.getItem(EDITOR_KEY) !== 'off'; } catch (_) { /* ignore */ }
  if (window.MathfieldElement) window.MathfieldElement.soundsDirectory = null;
  // o singură casetă are editor; elementul se refolosește între randări ca să nu se piardă cursorul
  let editor = null; // {id, el, content, error}

  // „,” și „)” care nu aparțin exponentului / numitorului curent ies singure din el
  function leaveGroups(el) {
    for (let guard = 0; guard < 8; guard++) {
      const depth = el.getElementInfo(el.position)?.depth || 0;
      if (!depth) return;
      let open = 0;
      for (let p = el.position; p > 0; p--) {
        const atom = el.getElementInfo(p) || {};
        if (atom.depth < depth) break;
        if (atom.depth === depth) open += atom.latex === '(' ? 1 : atom.latex === ')' ? -1 : 0;
      }
      if (open > 0 || !el.executeCommand('moveAfterParent')) return;
    }
  }

  function mathEditor(region, defined) {
    if (editor && editor.id === region.id && editor.content === region.content) return editor;
    // o formulă netradusă rămâne LaTeX, ca să poată fi corectată tot în editorul 2D
    const latex = region.content.includes('\\') ? region.content : window.MathIO.linearToLatex(region.content, defined);
    if (latex === null) return null; // nu se poate reprezenta fidel: rămâne editorul text
    const el = new window.MathfieldElement();
    const id = region.id;
    const state = { id, el, content: region.content, error: '' };
    el.className = 'region-input math-2d';
    el.setAttribute('aria-label', t('equation'));
    el.addEventListener('input', () => {
      const current = regions.find((r) => r.id === id);
      if (!current) return;
      try {
        state.content = window.MathIO.latexToLinear(el.value);
        state.error = '';
      } catch (e) {
        // formula rămâne vizibil greșită: nu calculăm altceva decât se vede
        state.content = el.value;
        state.error = e.message;
      }
      current.content = state.content;
      typingTag = id;
      scheduleRecalc();
    });
    el.addEventListener('focus', () => { activeId = id; });
    el.addEventListener('keydown', (e) => {
      // un spațiu înainte de „/” ar deveni singur numărătorul fracției
      if (e.key === '/' && el.position > 0 && el.getValue(el.position - 1, el.position, 'latex') === '\\:') el.executeCommand('deleteBackward');
      if (e.key === ',' || e.key === ')') leaveGroups(el);
      if (e.key === 'Enter' || (e.key === 'Backspace' && el.value === '')) {
        e.stopPropagation();
        onRegionKey(e, regions.findIndex((r) => r.id === id));
      }
    }, { capture: true });
    el.addEventListener('move-out', (e) => {
      const step = { upward: -1, downward: 1 }[e.detail.direction];
      const next = step && regions[regions.findIndex((r) => r.id === id) + step];
      if (!next) return;
      e.preventDefault();
      activeId = next.id;
      render();
      focusRegion(next.id, true);
    });
    // după atașarea în pagină, sincron: un „mount” întârziat ar înghiți primele taste
    state.init = () => {
      state.init = null;
      el.smartFence = false;
      el.smartMode = false;
      el.smartSuperscript = false; // exponentul poate avea mai multe cifre; ieși cu →
      el.mathVirtualKeyboardPolicy = 'manual';
      el.menuItems = [];
      el.mathModeSpace = '\\:';
      // doar scurtăturile pe care traducătorul le înțelege
      el.inlineShortcuts = { pi: '\\pi', '<=': '\\le', '>=': '\\ge', '!=': '\\ne', ':=': '\\coloneq', '*': '\\cdot', sqrt: '\\sqrt{#?}' };
      el.value = latex;
      el.position = el.lastOffset;
    };
    editor = state;
    return state;
  }

  // Butoanele de simboluri, în editorul 2D.
  const LATEX_SYMBOLS = { 'π': '\\pi', '√(': '\\sqrt{#?}', '^2': '^2', '^': '^{#?}', '·': '\\cdot', '÷': '\\frac{#@}{#?}', ' := ': '\\coloneq', "'": '^{\\prime}', ' ≤ ': '\\le', ' ≥ ': '\\ge', ' °C': '\\degree C' };
  function insert2d(el, text) {
    el.focus();
    if (LATEX_SYMBOLS[text]) el.insert(LATEX_SYMBOLS[text]);
    else if (text.startsWith(' ')) el.insert(`\\:\\mathrm{${text.trim().replace(/\^(\d)/, '}^{$1')}}`);
    else el.executeCommand(['typedText', text, { simulateKeystroke: true }]);
    el.dispatchEvent(new Event('input'));
  }

  /* ================= Undo / Redo ================= */
  function timeTravel(direction) {
    clearTimeout(recalcTimer);
    history.record(snapshot(), typingTag, Date.now());
    typingTag = null;
    const state = history[direction]();
    if (state === null) { render(); return; }
    ({ regions, filePath, doc } = JSON.parse(state));
    if (!regions.some((r) => r.id === activeId)) activeId = null;
    render();
    if (activeId) focusRegion(activeId, true);
  }

  /* ================= Confirmare la pierderea modificărilor ================= */
  const confirmDlg = document.getElementById('confirmDlg');
  function confirmDiscard() {
    if (!isDirty()) return Promise.resolve(true);
    confirmDlg.returnValue = '';
    confirmDlg.showModal();
    return new Promise((resolve) => {
      confirmDlg.addEventListener('close', () => resolve(confirmDlg.returnValue === 'ok'), { once: true });
    });
  }

  /* ================= Randare matematică (pretty) ================= */
  function prettyVar(name) {
    const idx = name.indexOf('_');
    if (idx === -1) return escapeHTML(name);
    return `${escapeHTML(name.slice(0, idx))}<sub>${escapeHTML(name.slice(idx + 1))}</sub>`;
  }
  function wrapBin(node, html) {
    return node && node.kind === 'bin' ? `(${html})` : html;
  }
  // Precedența, ca parantezele scrise de utilizator să nu dispară din afișare.
  const PREC = { cmp: 1, '+': 2, '-': 2, '*': 3, '.*': 3, './': 3, neg: 4 };
  function prec(node) {
    if (node.kind === 'bin') return PREC[node.op] || 9; // fracția și puterea se delimitează singure
    return PREC[node.kind] || 9;
  }
  function operand(node, parentPrec) {
    const html = prettyNode(node);
    return prec(node) < parentPrec ? `(${html})` : html;
  }
  function prettyNode(node) {
    if (!node) return '';
    switch (node.kind) {
      case 'num': return escapeHTML(formatNumber(node.value));
      case 'temp': return escapeHTML(Engine.astToPlain(node));
      case 'var': return { degC: '°C', degF: '°F' }[node.name] || prettyVar(node.name);
      case 'neg': return `<span class="op">−</span>${wrapBin(node.arg, prettyNode(node.arg))}`;
      case 'fact': return `${wrapBin(node.arg, prettyNode(node.arg))}!`;
      case 'transpose': return `${wrapBin(node.arg, prettyNode(node.arg))}<sup>T</sup>`;
      case 'index': return `${prettyNode(node.target)}<span class="op">[</span>${node.indices.map(prettyNode).join('<span class="op">,</span>')}<span class="op">]</span>`;
      case 'cmp': {
        const sym = { '<': '<', '>': '>', '<=': '≤', '>=': '≥', '==': '=', '!=': '≠' }[node.op] || node.op;
        return `${prettyNode(node.left)} <span class="op">${escapeHTML(sym)}</span> ${prettyNode(node.right)}`;
      }
      case 'bin': {
        if (node.op === '^') {
          const base = node.left.kind === 'neg' || node.left.kind === 'cmp' ? `(${prettyNode(node.left)})` : wrapBin(node.left, prettyNode(node.left));
          return `${base}<sup>${prettyNode(node.right)}</sup>`;
        }
        if (node.op === '/') {
          return `<span class="frac"><span class="frac-num">${prettyNode(node.left)}</span><span class="frac-den">${prettyNode(node.right)}</span></span>`;
        }
        const sym = node.op === '*' ? '<span class="op">·</span>' : node.op === '.*' ? '<span class="op">.*</span>' : node.op === './' ? '<span class="op">./</span>' : node.op === '.^' ? '<span class="op">.^</span>' : `<span class="op">${escapeHTML(node.op)}</span>`;
        const p = PREC[node.op] || 5;
        const assoc = node.op === '+' || node.op === '*';
        return `${operand(node.left, p)} ${sym} ${operand(node.right, assoc ? p : p + 1)}`;
      }
      case 'range': {
        const mid = node.step ? `:<span class="op">…</span>` : '';
        return node.step
          ? `${prettyNode(node.start)}<span class="op">:</span>${prettyNode(node.step)}<span class="op">:</span>${prettyNode(node.end)}`
          : `${prettyNode(node.start)}<span class="op">..</span>${prettyNode(node.end)}`;
      }
      case 'matrix': {
        const rows = node.rows.map((row) =>
          '<tr>' + row.map((el) => `<td>${prettyNode(el)}</td>`).join('') + '</tr>'
        ).join('');
        return `<span class="mat-wrap"><span class="mat-bracket-l">[</span><table class="matrix-table expr">${rows}</table><span class="mat-bracket-r">]</span></span>`;
      }
      case 'call': {
        if (node.name === 'integral' && node.args.length === 4) {
          return `<span class="op">∫</span><sub>${prettyNode(node.args[2])}</sub><sup>${prettyNode(node.args[3])}</sup> ${prettyNode(node.args[0])} <span class="op">d</span>${prettyVar(node.args[1].name || '')}`;
        }
        if (node.name === 'sumrange' && node.args.length === 4) {
          return `<span class="op">Σ</span><sub>${prettyVar(node.args[1].name || '')}=${prettyNode(node.args[2])}</sub><sup>${prettyNode(node.args[3])}</sup> ${prettyNode(node.args[0])}`;
        }
        if (node.name === 'prodrange' && node.args.length === 4) {
          return `<span class="op">Π</span><sub>${prettyVar(node.args[1].name || '')}=${prettyNode(node.args[2])}</sub><sup>${prettyNode(node.args[3])}</sup> ${prettyNode(node.args[0])}`;
        }
        return `${escapeHTML(node.name)}<span class="op">(</span>${node.args.map((a) => prettyNode(a)).join('<span class="op">, </span>')}<span class="op">)</span>`;
      }
      default: return escapeHTML(Engine.astToPlain ? Engine.astToPlain(node) : '');
    }
  }

  function prettyLineHTML(content, defined) {
    try {
      const parsed = parseLine(content, defined);
      if (parsed.type === 'define-var') return `${prettyVar(parsed.name)} <span class="op">:=</span> ${prettyNode(parsed.body)}`;
      if (parsed.type === 'define-func') return `${escapeHTML(parsed.name)}<span class="op">(</span>${parsed.params.map(prettyVar).join('<span class="op">, </span>')}<span class="op">)</span> <span class="op">:=</span> ${prettyNode(parsed.body)}`;
      return prettyNode(parsed.body);
    } catch (_) {
      return null;
    }
  }

  function resultHTML(result) {
    if (!result || result.status === 'empty' || result.status === 'text' || result.status === 'plot') return '';
    if (result.status === 'error') return '';
    if (result.status === 'definition') {
      return `<span class="defined-tag">${escapeHTML(t('defined'))}</span>`;
    }
    const v = result.value;
    if (v && v.symbolic) return `<span class="eq">=</span><span class="symbolic">${prettyNode(v.ast)}</span>`;
    const unit = (isQuantity(v) || v.dims) && displayUnit(v) ? `<span class="unit">${escapeHTML(displayUnit(v))}</span>` : '';
    const shown = (x) => formatNumber(x, doc.decimals);
    if (isQuantity(v)) return `<span class="eq">=</span>${escapeHTML(shown(displayNumber(v, v.si)))}${unit}`;
    if (isMatrix(v)) {
      const num = (x) => shown(v.dims ? displayNumber(v, x) : x);
      const rows = v.rows.map((row) => '<tr>' + row.map((x) => `<td>${escapeHTML(num(x))}</td>`).join('') + '</tr>').join('');
      return `<span class="eq">=</span><span class="mat-wrap"><span class="mat-bracket-l">[</span><table class="matrix-table">${rows}</table><span class="mat-bracket-r">]</span></span>${unit}`;
    }
    return `<span class="eq">=</span>${escapeHTML(typeof v === 'number' ? shown(v) : formatValue(v))}`;
  }

  /* ================= Grafic SVG ================= */
  const PLOT_COLORS = ['#0b5fa5', '#d97706', '#059669', '#7c3aed', '#dc2626', '#0891b2', '#db2777'];

  function niceTicks(min, max, count) {
    if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    const rawStep = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const ticks = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) {
      ticks.push(Number(v.toPrecision(10)));
      if (ticks.length > 50) break;
    }
    return ticks;
  }
  function fmtTick(v) {
    return formatNumber(Number(v.toPrecision(6)));
  }

  function plotSVG(data) {
    const W = 680, H = 340;
    const m = { l: 58, r: 16, t: 16, b: 44 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
    for (const s of data.series) {
      for (let i = 0; i < data.xs.length; i++) {
        const x = data.xs[i], y = s.ys[i];
        if (Number.isFinite(x)) { xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); }
        if (Number.isFinite(y)) { ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
      }
    }
    if (!Number.isFinite(xmin)) { xmin = 0; xmax = 1; ymin = 0; ymax = 1; }
    if (xmin === xmax) { xmin -= 1; xmax += 1; }
    if (ymin === ymax) { ymin -= 1; ymax += 1; }
    const xpad = (xmax - xmin) * 0.04, ypad = (ymax - ymin) * 0.08;
    xmin -= xpad; xmax += xpad; ymin -= ypad; ymax += ypad;
    const X = (v) => m.l + ((v - xmin) / (xmax - xmin)) * iw;
    const Y = (v) => m.t + ih - ((v - ymin) / (ymax - ymin)) * ih;
    const xt = niceTicks(xmin, xmax, 6);
    const yt = niceTicks(ymin, ymax, 5);
    let g = '';
    g += `<rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="#ffffff" stroke="#b9cbdd"/>`;
    for (const v of yt) {
      g += `<line x1="${m.l}" y1="${Y(v)}" x2="${m.l + iw}" y2="${Y(v)}" stroke="#e3ecf4" stroke-width="1"/>`;
      g += `<text x="${m.l - 7}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#5b6b7a" font-family="Segoe UI">${escapeHTML(fmtTick(v))}</text>`;
    }
    for (const v of xt) {
      g += `<line x1="${X(v)}" y1="${m.t}" x2="${X(v)}" y2="${m.t + ih}" stroke="#e3ecf4" stroke-width="1"/>`;
      g += `<text x="${X(v)}" y="${m.t + ih + 17}" text-anchor="middle" font-size="11" fill="#5b6b7a" font-family="Segoe UI">${escapeHTML(fmtTick(v))}</text>`;
    }
    if (ymin < 0 && ymax > 0) {
      g += `<line x1="${m.l}" y1="${Y(0)}" x2="${m.l + iw}" y2="${Y(0)}" stroke="#8fa9c0" stroke-width="1.2"/>`;
    }
    data.series.forEach((s, si) => {
      const color = PLOT_COLORS[si % PLOT_COLORS.length];
      let d = '';
      let pen = false;
      for (let i = 0; i < data.xs.length; i++) {
        const x = data.xs[i], y = s.ys[i];
        if (!Number.isFinite(x) || !Number.isFinite(y)) { pen = false; continue; }
        d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`;
        pen = true;
      }
      g += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (data.kind === 'xy' && data.xs.length <= 60) {
        for (let i = 0; i < data.xs.length; i++) {
          const x = data.xs[i], y = s.ys[i];
          if (Number.isFinite(x) && Number.isFinite(y)) g += `<circle cx="${X(x)}" cy="${Y(y)}" r="3" fill="${color}"/>`;
        }
      }
    });
    const xLabel = data.kind === 'exprs' && data.varName ? data.varName : 'x';
    g += `<text x="${m.l + iw}" y="${H - 4}" text-anchor="end" font-size="12.5" font-style="italic" fill="#33475c" font-family="Georgia">${escapeHTML(xLabel)}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="plot">${g}</svg>`;
  }

  function plotHolderHTML(region, index) {
    const context = regions.slice(0, index);
    try {
      const spec = parsePlotSpec(region.content, Engine.buildEnvironment(context, { lang }).vars.keys());
      const data = evaluatePlotData(spec, context, { lang });
      const legend = data.series.map((s, i) =>
        `<span class="chip"><span class="dot" style="background:${PLOT_COLORS[i % PLOT_COLORS.length]}"></span>${escapeHTML(s.label)}</span>`
      ).join('');
      return `<div class="plot-holder">${plotSVG(data)}<div class="plot-legend">${legend}</div></div>`;
    } catch (e) {
      return `<div class="plot-error">${escapeHTML(e.message || String(e))}</div>`;
    }
  }

  /* ================= Regiuni ================= */
  function makeTools(region, index) {
    const tools = document.createElement('div');
    tools.className = 'region-tools';
    const mk = (label, title, handler, cls) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.title = title;
      if (cls) b.className = cls;
      b.addEventListener('click', (ev) => { ev.stopPropagation(); handler(); });
      tools.appendChild(b);
      return b;
    };
    if (region.type === 'math' || region.type === 'text') {
      mk(region.type === 'text' ? '𝑥' : 'T', region.type === 'text' ? t('toMath') : t('toText'), () => {
        region.type = region.type === 'text' ? 'math' : 'text';
        render();
        focusRegion(region.id);
      });
    }
    if (region.type === 'table') {
      mk('CSV', t('exportThisCsv'), () => exportTable(region, 'csv'));
      mk('XLS', t('exportThisXlsx'), () => exportTable(region, 'excel'));
    }
    mk('×', t('deleteRegion'), () => {
      regions.splice(index, 1);
      const next = regions[Math.min(index, regions.length - 1)];
      render(next ? next.id : null);
      if (next && (next.type === 'math' || next.type === 'text' || next.type === 'plot')) focusRegion(next.id, true);
    }, 'del');
    return tools;
  }

  function tableHolder(region) {
    const headers = (region.data && region.data.headers) || [];
    const rows = (region.data && region.data.rows) || [];
    const wrap = document.createElement('div');
    wrap.className = 'data-table-wrap';
    const title = document.createElement('div');
    title.className = 'data-table-title';
    const nm = document.createElement('span');
    nm.textContent = region.name || 'Data';
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = t('tableMeta')(rows.length, headers.length);
    title.appendChild(nm);
    title.appendChild(meta);
    wrap.appendChild(title);

    const scroll = document.createElement('div');
    scroll.className = 'data-table-scroll';
    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('thead');
    const hrow = document.createElement('tr');
    const corner = document.createElement('th');
    corner.textContent = '#';
    hrow.appendChild(corner);
    headers.forEach((h) => {
      const th = document.createElement('th');
      th.textContent = h;
      hrow.appendChild(th);
    });
    thead.appendChild(hrow);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    const shown = rows.slice(0, 200);
    shown.forEach((row, ri) => {
      const tr = document.createElement('tr');
      const rn = document.createElement('td');
      rn.className = 'rownum';
      rn.textContent = String(ri + 1);
      tr.appendChild(rn);
      row.forEach((cell) => {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    scroll.appendChild(table);
    wrap.appendChild(scroll);
    if (rows.length > 200) {
      const foot = document.createElement('div');
      foot.className = 'data-table-foot';
      foot.textContent = t('tableMore')(rows.length - 200);
      wrap.appendChild(foot);
    }
    return wrap;
  }

  function render(focusId) {
    if (focusId) activeId = focusId; // caseta nouă apare direct în editorul potrivit
    const results = evaluateDocument(regions, { lang });
    const current = editor && regions.find((r) => r.id === editor.id);
    // Editorul 2D pierde focusul (și taste) dacă e scos din pagină, deci rândul lui nu se mișcă.
    const kept = use2d && !printing && current && current.id === activeId && current.type === 'math'
      && current.content === editor.content && editor.row && editor.row.parentNode === page ? editor.row : null;
    for (const child of [...page.children]) if (child !== kept) child.remove();
    let passed = false;
    const place = (el) => { if (kept && !passed) page.insertBefore(el, kept); else page.appendChild(el); };
    let errorCount = 0;
    renderHeader();
    place(headerEl);
    const defined = new Set(); // variabilele de mai sus au prioritate față de unități

    if (!regions.length) {
      const note = document.createElement('div');
      note.className = 'empty-note';
      note.textContent = t('emptyNote');
      place(note);
    }

    regions.forEach((region, index) => {
      const result = results[index];
      if (result && result.status === 'error') errorCount++;

      const reuse = !!kept && region.id === editor.id;
      const row = reuse ? kept : document.createElement('div');
      row.className = 'region' +
        (region.type === 'text' ? ' text-region' : '') +
        (region.type === 'plot' ? ' plot-region' : '') +
        (region.type === 'table' ? ' table-region' : '') +
        (region.id === activeId ? ' active' : '') +
        (result && result.status === 'error' ? ' has-error' : '');
      row.dataset.id = region.id;

      const drag = document.createElement('div');
      drag.className = 'drag';
      drag.textContent = '⠿';
      drag.title = t('drag');
      drag.draggable = true;
      drag.addEventListener('dragstart', (e) => {
        row.classList.add('dragging');
        e.dataTransfer.setData('text/plain', region.id);
        e.dataTransfer.effectAllowed = 'move';
      });
      drag.addEventListener('dragend', () => row.classList.remove('dragging'));

      const main = reuse ? row.querySelector('.region-main') : document.createElement('div');
      main.className = 'region-main';
      if (reuse) for (const child of [...row.children]) if (child !== main) child.remove();

      const isFocused = !printing && region.id === activeId;
      const prettyHTML = region.type === 'math' && !isFocused && region.content.trim()
        ? prettyLineHTML(region.content, defined)
        : null;
      if (result && result.status === 'definition') {
        const p = parseLine(region.content, defined);
        if (p.type === 'define-var') defined.add(p.name);
      }

      let input = null;
      const math = use2d && !printing && isFocused && region.type === 'math' ? mathEditor(region, [...defined]) : null;
      if (math) {
        if (!reuse) main.appendChild(math.el);
        math.row = row;
        const hint = main.querySelector('.linear-hint') || document.createElement('div');
        hint.className = 'linear-hint';
        hint.textContent = math.error || (region.content ? `${t('computes')} ${region.content}` : '');
        main.appendChild(hint);
      } else if (prettyHTML !== null) {
        const pretty = document.createElement('div');
        pretty.className = 'region-pretty';
        pretty.innerHTML = prettyHTML;
        pretty.title = lang === 'en' ? 'Click to edit' : 'Clic pentru editare';
        pretty.addEventListener('click', () => {
          activeId = region.id;
          render(region.id);
          focusRegion(region.id, true);
        });
        main.appendChild(pretty);
      } else if (printing && region.type !== 'table') {
        // la tipărire textul trebuie să treacă pe rândul următor; specificația graficului nu se tipărește
        if (region.type !== 'plot') {
          const text = document.createElement('div');
          text.className = 'region-print';
          text.textContent = region.content;
          main.appendChild(text);
        }
      } else if (region.type !== 'table') {
        input = document.createElement('input');
        input.type = 'text';
        input.className = 'region-input';
        input.value = region.content;
        input.spellcheck = false;
        input.autocomplete = 'off';
        input.placeholder = region.type === 'text' ? t('textPlaceholder')
          : region.type === 'plot' ? t('plotPlaceholder') : t('mathPlaceholder');
        input.setAttribute('aria-label', region.type === 'text' ? t('text') : region.type === 'plot' ? t('tabPlot') : t('equation'));
        input.addEventListener('focus', () => {
          activeId = region.id;
          document.querySelectorAll('.region.active').forEach((el) => el.classList.remove('active'));
          row.classList.add('active');
        });
        input.addEventListener('input', () => {
          region.content = input.value;
          typingTag = region.id;
          scheduleRecalc();
        });
        input.addEventListener('keydown', (e) => onRegionKey(e, index));
        main.appendChild(input);
      }

      if (region.type === 'plot') {
        const holder = document.createElement('div');
        holder.innerHTML = plotHolderHTML(region, index);
        main.appendChild(holder.firstElementChild || holder);
      }
      if (region.type === 'table') {
        main.appendChild(tableHolder(region));
      }
      if (region.type === 'text' && index > 0 && regions[index - 1].type === 'text') {
        // separare vizuală între titluri consecutive — fără efect funcțional
      }

      const res = document.createElement('div');
      res.className = 'region-result';
      if (result && result.status === 'error') {
        res.classList.add('error-text');
        res.textContent = region.content.includes('\\') ? t('untranslated') : result.message;
      } else {
        res.innerHTML = resultHTML(result);
      }

      if (reuse) row.insertBefore(drag, main);
      else row.append(drag, main);
      if (region.type !== 'plot' && region.type !== 'table') row.appendChild(res);
      row.appendChild(makeTools(region, index));

      row.ondragover = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
      row.ondrop = (e) => {
        e.preventDefault();
        const draggedId = e.dataTransfer.getData('text/plain');
        const from = regions.findIndex((r) => r.id === draggedId);
        if (from === -1 || from === index) return;
        const [moved] = regions.splice(from, 1);
        regions.splice(index, 0, moved);
        render(moved.id);
        if (moved.type !== 'table') focusRegion(moved.id);
      };

      if (reuse) passed = true;
      else place(row);
      if (math && math.init) math.init();
    });

    regionCountEl.textContent = t('regions')(regions.length);
    if (errorCount) {
      setStatus(t('errors')(errorCount), true);
      statusChip.classList.add('error');
      statusChip.classList.remove('dirty');
    } else {
      if (!statusText.classList.contains('error') || statusText.textContent.includes('ero') || statusText.textContent.includes('error')) {
        setStatus(t('ready'), false);
      }
      statusChip.classList.remove('error');
    }

    history.record(snapshot(), typingTag, Date.now());
    typingTag = null;
    updateDocTitle();
    if (errorCount) statusChip.classList.add('error');
    autosave();
    if (focusId) focusRegion(focusId);
  }

  let recalcTimer = null;
  function scheduleRecalc() {
    clearTimeout(recalcTimer);
    recalcTimer = setTimeout(() => {
      const cursor = captureCursor();
      render();
      if (cursor) restoreCursor(cursor);
    }, 90);
  }

  function activeInputEl(id) {
    const row = page.querySelector(`[data-id="${id}"]`);
    return row ? row.querySelector('.region-input') : null;
  }
  function captureCursor() {
    if (!activeId) return null;
    const el = activeInputEl(activeId);
    if (!el || document.activeElement !== el) return null;
    return { id: activeId, start: el.selectionStart, end: el.selectionEnd };
  }
  function restoreCursor(state) {
    const el = activeInputEl(state.id);
    if (!el) return;
    el.focus();
    try { el.setSelectionRange(state.start, state.end); } catch (_) { /* ignore */ }
  }
  function focusRegion(id, toEnd) {
    const el = activeInputEl(id);
    if (!el) return;
    el.focus();
    if (toEnd && el.tagName === 'MATH-FIELD') el.position = el.lastOffset;
    else if (toEnd) { try { el.setSelectionRange(el.value.length, el.value.length); } catch (_) { /* ignore */ } }
  }

  function onRegionKey(e, index) {
    const region = regions[index];
    const input = e.target;
    if (e.key === 'Enter') {
      e.preventDefault();
      const created = region.type === 'plot' ? plotRegion('plot sin(x) | x=0..6.28') : mathRegion('');
      regions.splice(index + 1, 0, created);
      render(created.id);
      focusRegion(created.id);
    } else if (e.key === 'ArrowDown' && regions[index + 1]) {
      e.preventDefault();
      activeId = regions[index + 1].id;
      render();
      focusRegion(regions[index + 1].id, true);
    } else if (e.key === 'ArrowUp' && regions[index - 1]) {
      e.preventDefault();
      activeId = regions[index - 1].id;
      render();
      focusRegion(regions[index - 1].id, true);
    } else if (e.key === 'Backspace' && input.value === '' && regions.length > 1 && region.type !== 'plot') {
      e.preventDefault();
      const prev = regions[index - 1] || regions[index + 1];
      regions.splice(index, 1);
      if (prev) activeId = prev.id;
      render(prev ? prev.id : null);
      if (prev && prev.type !== 'table') focusRegion(prev.id, true);
    }
  }

  function addRegion(region, focus) {
    regions.push(region);
    activeId = region.id;
    render(region.id);
    if (focus !== false && region.type !== 'table') focusRegion(region.id);
    const el = page.querySelector(`[data-id="${region.id}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return region;
  }

  function insertSymbol(text) {
    let target = regions.find((r) => r.id === activeId);
    if (!target || target.type === 'table' || target.type === 'text') {
      target = mathRegion('');
      regions.push(target);
    }
    const el = activeInputEl(target.id);
    if (use2d && target.type === 'math') {
      activeId = target.id;
      render();
      const field = activeInputEl(target.id);
      if (field && field.tagName === 'MATH-FIELD') { insert2d(field, text); return; }
    }
    let pos = target.content.length;
    if (el && document.activeElement === el && typeof el.selectionStart === 'number') pos = el.selectionStart;
    target.content = target.content.slice(0, pos) + text + target.content.slice(pos);
    activeId = target.id;
    render(target.id);
    const after = activeInputEl(target.id);
    if (after) {
      after.focus();
      const caret = pos + text.length;
      try { after.setSelectionRange(caret, caret); } catch (_) { /* ignore */ }
    }
  }

  /* ================= Date: import / export ================= */
  function takenNames() {
    const taken = new Set(['pi', 'e', 'tau']);
    for (const r of regions) {
      if (r.type === 'math') {
        const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([^)]*)\)\s*)?:=/.exec(r.content || '');
        if (m) {
          taken.add(m[1]);
          if (m[2]) m[2].split(',').forEach((p) => taken.add(p.trim()));
        }
      }
      if (r.type === 'table' && r.name) taken.add(r.name);
    }
    return taken;
  }

  function appendDataset(dataset, title, baseName) {
    const taken = takenNames();
    const created = DataIO.datasetToRegions(dataset, {
      title,
      baseName: DataIO.sanitizeIdentifier(baseName || title, taken),
      takenNames: taken,
      lang,
    }).map((r) => ({ id: uid(), ...r }));
    regions.push(...created);
    return created;
  }

  async function importData() {
    const api = window.calcAPI;
    if (api && api.openData) {
      try {
        const res = await api.openData();
        if (!res) return;
        const fileName = basename(res.path);
        let count = 0;
        if (res.kind === 'excel') {
          for (const sheet of res.sheets || []) {
            const dataset = DataIO.normalizeDataset(sheet.rows || []);
            if (!dataset.headers.length) continue;
            const created = appendDataset(dataset, `${fileName} · ${sheet.name}`, sheet.name || fileName.replace(/\.[^.]+$/, ''));
            count += created.length;
          }
        } else {
          const parsed = DataIO.parseCSVText(res.text || '');
          const dataset = DataIO.normalizeDataset(parsed.rows);
          const created = appendDataset(dataset, fileName, fileName.replace(/\.[^.]+$/, ''));
          count = created.length;
        }
        if (count) {
          render();
          const first = regions[regions.length - count];
          const el = first ? page.querySelector(`[data-id="${first.id}"]`) : null;
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setStatus(t('imported')(fileName, count), false);
        }
      } catch (e) {
        setStatus(`${t('importFailed')}: ${e.message || e}`, true);
      }
      return;
    }
    dataFileInput.click();
  }

  function buildResultsAOA() {
    const results = evaluateDocument(regions, { lang });
    const aoa = [[t('colNum'), t('colType'), t('colExpr'), t('colValue'), t('colUnit'), t('colDims')]];
    regions.forEach((region, i) => {
      const num = i + 1;
      if (region.type === 'text') { aoa.push([num, t('typeText'), region.content, '', '', '']); return; }
      if (region.type === 'plot') { aoa.push([num, t('typePlot'), region.content, '', '', '']); return; }
      if (region.type === 'table') {
        const rows = (region.data && region.data.rows) || [];
        const cols = (region.data && region.data.headers) || [];
        aoa.push([num, t('typeTable'), region.name || '', `${rows.length}×${cols.length}`, '', '']);
        return;
      }
      const res = results[i];
      if (!res || res.status === 'error') { aoa.push([num, t('typeMath'), region.content, res ? res.message : '', '', '']); return; }
      const v = res.value;
      if (v && v.symbolic) { aoa.push([num, t('typeMath'), region.content, formatValue(v), '', '']); return; }
      if (v === null || v === undefined) { aoa.push([num, t('typeMath'), region.content, '', '', '']); return; }
      if (isQuantity(v)) {
        aoa.push([num, t('typeMath'), region.content, formatNumber(displayNumber(v, v.si)), displayUnit(v), Engine.dimsLabel(v.dims)]);
        return;
      }
      if (isMatrix(v)) {
        const cell = v.rows.map((r) => r.map((x) => formatNumber(v.dims ? displayNumber(v, x) : x)).join(' ')).join(' | ');
        aoa.push([num, t('typeMath'), region.content, cell, v.dims ? displayUnit(v) : '', `${v.rows.length}×${v.rows[0] ? v.rows[0].length : 0}`]);
        return;
      }
      aoa.push([num, t('typeMath'), region.content, formatValue(v), '', '']);
    });
    return aoa;
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportData(kind, sheets, aoaSingle, stem) {
    const defaultName = kind === 'csv' ? `${stem}.csv` : `${stem}.xlsx`;
    const api = window.calcAPI;
    if (api && api.exportData) {
      try {
        const payload = kind === 'csv'
          ? { kind: 'csv', defaultName, csvText: DataIO.aoaToCsv(aoaSingle, ';') }
          : { kind: 'excel', defaultName, sheets };
        const res = await api.exportData(payload);
        if (res && res.path) setStatus(t('exported')(res.path), false);
      } catch (e) {
        setStatus(`${t('exportFailed')}: ${e.message || e}`, true);
      }
      return;
    }
    if (kind === 'csv') {
      downloadBlob('﻿' + DataIO.aoaToCsv(aoaSingle, ';'), defaultName, 'text/csv;charset=utf-8');
      setStatus(t('saveDownloaded'), false);
    } else {
      setStatus(t('desktopRequired'), true);
    }
  }

  async function exportOverall(kind) {
    const aoa = buildResultsAOA();
    const taken = new Set();
    const sheets = [{ name: DataIO.sanitizeSheetName(t('sheetResults'), taken), aoa }];
    for (const r of regions) {
      if (r.type !== 'table') continue;
      const rows = (r.data && r.data.rows) || [];
      const headers = (r.data && r.data.headers) || [];
      sheets.push({ name: DataIO.sanitizeSheetName(r.name || 'Data', taken), aoa: [headers, ...rows] });
    }
    await exportData(kind, sheets, aoa, kind === 'csv' ? 'rezultate' : 'rezultate');
  }

  async function exportTable(region, kind) {
    const headers = (region.data && region.data.headers) || [];
    const rows = (region.data && region.data.rows) || [];
    const aoa = [headers, ...rows];
    const stem = DataIO.sanitizeIdentifier(region.name || 'data', new Set()).toLowerCase() || 'data';
    await exportData(kind, [{ name: region.name || 'Data', aoa }], aoa, stem);
  }

  /* ================= Fișier .ncalc ================= */
  function defaultSheetName() {
    return filePath ? basename(filePath) : t('defaultFile');
  }

  async function doSave(saveAs) {
    const content = serialize();
    const key = contentKey();
    const api = window.calcAPI;
    if (api && api.saveFile) {
      try {
        const res = await api.saveFile(content, defaultSheetName(), filePath, !!saveAs);
        if (res && res.path) {
          filePath = res.path;
          markSaved(key);
          render();
          setStatus(t('saved')(res.path), false);
        }
      } catch (e) {
        setStatus(`${t('errorPrefix')}: ${e.message || e}`, true);
      }
      return;
    }
    downloadBlob(content, defaultSheetName(), 'application/json');
    markSaved(key);
    render();
    setStatus(t('saveDownloaded'), false);
  }

  function applyLoaded(data, pathLabel) {
    regions = data.regions;
    doc = data.doc;
    filePath = pathLabel;
    if (data.lang && data.lang !== lang) {
      lang = data.lang;
      applyI18n();
    }
    markSaved();
    activeId = regions[0] ? regions[0].id : null;
    render();
    setStatus(t('opened')(pathLabel), false);
  }

  async function doOpen() {
    if (!(await confirmDiscard())) return;
    const api = window.calcAPI;
    if (api && api.openFile) {
      try {
        const res = await api.openFile();
        if (res && res.content) applyLoaded(deserialize(res.content), res.path);
      } catch (e) {
        setStatus(`${t('openFailed')}: ${e.message || e}`, true);
      }
      return;
    }
    fileInput.click();
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try { applyLoaded(deserialize(await file.text()), file.name); }
    catch (e) { setStatus(`${t('openFailed')}: ${e.message || e}`, true); }
    fileInput.value = '';
  });

  dataFileInput.addEventListener('change', async () => {
    const file = dataFileInput.files[0];
    if (!file) return;
    try {
      const parsed = DataIO.parseCSVText(await file.text());
      const dataset = DataIO.normalizeDataset(parsed.rows);
      const created = appendDataset(dataset, file.name, file.name.replace(/\.[^.]+$/, ''));
      render();
      setStatus(t('imported')(file.name, created.length), false);
    } catch (e) {
      setStatus(`${t('importFailed')}: ${e.message || e}`, true);
    }
    dataFileInput.value = '';
  });

  // Înlocuiește toată foaia (se poate anula cu Ctrl+Z).
  async function replaceSheet(next, message) {
    if (!(await confirmDiscard())) return;
    regions = next();
    doc = DataIO.normalizeDoc();
    filePath = null;
    activeId = regions.length === 1 ? regions[0].id : null;
    markSaved();
    render(activeId);
    setStatus(t(message), false);
  }

  /* ================= Legături UI ================= */
  const blank = () => [mathRegion('')];
  document.getElementById('btnNew').addEventListener('click', () => replaceSheet(blank, 'newSheet'));
  document.getElementById('btnOpen').addEventListener('click', doOpen);
  document.getElementById('btnSave').addEventListener('click', () => doSave(false));
  document.getElementById('btnSaveAs').addEventListener('click', () => doSave(true));
  document.getElementById('btnPdf').addEventListener('click', exportPdf);
  const editorToggle = document.getElementById('editor2d');
  editorToggle.checked = use2d;
  editorToggle.disabled = !window.MathfieldElement;
  editorToggle.addEventListener('change', () => {
    use2d = editorToggle.checked;
    editor = null;
    try { localStorage.setItem(EDITOR_KEY, use2d ? 'on' : 'off'); } catch (_) { /* ignore */ }
    render();
  });
  document.getElementById('decimals').addEventListener('change', (e) => {
    doc.decimals = e.target.value === '' ? null : Number(e.target.value);
    render();
  });
  document.getElementById('btnUndo').addEventListener('click', () => timeTravel('undo'));
  document.getElementById('btnRedo').addEventListener('click', () => timeTravel('redo'));
  document.getElementById('btnAddMath').addEventListener('click', () => addRegion(mathRegion('')));
  document.getElementById('btnAddText').addEventListener('click', () => addRegion(textRegion('')));
  document.getElementById('btnAddPlot').addEventListener('click', () => addRegion(plotRegion('plot sin(x), cos(x) | x=0..6.28')));
  document.getElementById('btnAddPlotXY').addEventListener('click', () => {
    addRegion(mathRegion('xv := linspace(0, 6.28, 50)'), false);
    addRegion(mathRegion('yv := sin(xv)'), false);
    addRegion(plotRegion('plot(xv, yv)'));
  });
  document.getElementById('btnSample').addEventListener('click', () => replaceSheet(sampleRegions, 'sampleLoaded'));
  document.getElementById('btnClear').addEventListener('click', () => replaceSheet(blank, 'cleared'));
  document.getElementById('btnImportData').addEventListener('click', importData);
  document.getElementById('btnExportCsv').addEventListener('click', () => exportOverall('csv'));
  document.getElementById('btnExportXlsx').addEventListener('click', () => exportOverall('excel'));
  document.getElementById('btnHelp').addEventListener('click', () => {
    const panel = document.getElementById('helpPanel');
    panel.hidden = !panel.hidden;
  });
  document.getElementById('btnZoomIn').addEventListener('click', () => setZoom(zoom + 0.1));
  document.getElementById('btnZoomOut').addEventListener('click', () => setZoom(zoom - 0.1));
  document.getElementById('btnZoomReset').addEventListener('click', () => setZoom(1));
  document.getElementById('btnLangRo').addEventListener('click', () => setLang('ro'));
  document.getElementById('btnLangEn').addEventListener('click', () => setLang('en'));
  document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  document.querySelectorAll('[data-insert]').forEach((btn) => {
    btn.addEventListener('click', () => insertSymbol(btn.dataset.insert));
  });
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === tab));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === tab.dataset.tab));
    });
  });
  page.addEventListener('click', (e) => {
    if (e.target === page) addRegion(mathRegion(''));
  });
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || confirmDlg.open) return;
    const key = e.key.toLowerCase();
    if ('szyp'.includes(key)) e.stopPropagation(); // editorul 2D are propriul Undo; îl folosim pe al foii
    if (key === 'p') {
      e.preventDefault();
      exportPdf();
    } else if (key === 's') {
      e.preventDefault();
      doSave(e.shiftKey);
    } else if (key === 'z' || key === 'y') {
      e.preventDefault();
      timeTravel(key === 'y' || e.shiftKey ? 'redo' : 'undo');
    }
  }, { capture: true });
  window.addEventListener('symbolic-ready', () => render());
  // Electron: main.cjs întreabă utilizatorul; în browser apare avertismentul standard.
  window.addEventListener('beforeunload', (e) => {
    if (!isDirty()) return;
    e.preventDefault();
    e.returnValue = '';
  });

  /* ================= Pornire ================= */
  applyI18n();
  const restored = loadAutosave();
  regions = restored ? restored.regions : sampleRegions();
  if (restored) doc = restored.doc;
  if (restored) {
    try { ({ filePath = null, savedKey = null } = JSON.parse(localStorage.getItem(META_KEY)) || {}); } catch (_) { /* fără meta: tratăm ca nesalvată */ }
  } else markSaved();
  render();
})();

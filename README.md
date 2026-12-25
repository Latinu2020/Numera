# Aplicație Numerică v2 — foaie de calcul tip Mathcad (RO / EN)

Aplicație desktop Windows (Electron) bilingvă, cu interfață profesională
tip Mathcad Prime: panglică cu taburi, pagină de calcul, casete matematice
cu randare frumoasă (exponenți, fracții, matrice cu paranteze) la
nefocalizare și editare liniară la clic.

## Rulare

```powershell
cd C:\Data\opencode\aplicatie-numerica
npm.cmd install   # o singură dată
npm.cmd start
npm.cmd test      # testele motorului + date
```

**Installer Windows (.exe):** descarcă `Numera-Setup-2.0.0.exe` din secțiunea
[Releases](https://github.com/Latinu2020/Numera/releases) și rulează-l
(instalează Numera cu shortcut pe Desktop și în Start Menu, dezinstalare din
Setări → Aplicații). Instalatorul nu este semnat digital, deci Windows poate
afișa avertizarea SmartScreen — alege „Mai multe informații → Executare oricum”.
Pentru a construi instalatorul local: `npm.cmd run dist` (output în `dist/`).

**Limba:** comutatorul `RO | EN` din bara de titlu (sau tabul Vizualizare).
Interfața, ajutorul și mesajele de eroare sunt traduse; limba se păstrează
automat și în fișierul salvat.

## Format propriu: `.ncalc`

- **Fișier → Salvează .ncalc / Deschide .ncalc** — formatul propriu al aplicației
  (JSON versionat, extensia `.ncalc`). Conține regiunile (ecuații, text,
  grafice, tabele de date), limba și metadate.
- Fișierele `.ncalc.json` din v1 se deschid în continuare.
- Autosalvarea locală păstrează foaia curentă între sesiuni.

## Import / Export date (CSV și Excel)

Tab **Date**:

- **Import CSV / Excel** — deschide `.csv`, `.tsv`, `.xlsx` (formatul vechi `.xls` nu mai este suportat — salvează-l ca `.xlsx`).
  Creează pe foaie: un titlu, un **tabel** cu datele (antet + rânduri,
  vizualizare tip Excel) și **variabile coloană** pentru coloanele numerice
  (ex. `Fortă := [1.5;2.5;…]`), plus o matrice cu toate coloanele numerice.
  Detectează automat delimitatorul (`, ; TAB |`) și antetul; CSV-ul românesc
  cu `;` și zecimale cu virgulă este acceptat.
- **Export CSV** — exportă rezultatele foii (`;`, UTF-8+BOM, se deschide
  corect în Excel RO) sau, din butoanele unei regiuni-tabel, doar acel tabel.
- **Export Excel** — workbook `.xlsx` cu foaia **Rezultate/Results** (o linie
  per regiune: expresie, valoare, unitate, dimensiuni) și câte o foaie per
  tabel importat.

## Funcții Mathcad implementate

- **Calcul live pe foaie**: definiții `x := 5`, funcții `f(x) := x^2+2x`,
  evaluare instantă, reordonare prin drag, casete text.
- **Unități de măsură**: `L := 1500 mm`, `to(L, m)` → `1.5 m`, `36 km/h`,
  `F/A` → `N/m²` — peste 40 de unități (m, mm, cm, km, s, min, h, kg, g, N,
  Pa, kPa, MPa, bar, psi, J, kJ, kWh, W, kW, hp, Hz, L, m², m³, deg, °, V …),
  cu verificare de compatibilitate și conversii. Tabul **Unități** le inserează.
- **Unități peste tot**: vectori și matrice (`[1 m; 2 m]`, `lsolve(K, F)`, `det`, inversă), `integral`, `deriv`, `sumrange`, `solve` (unitatea aproximației dă unitatea soluției), grafice. O matrice are un singur fel de unitate.
- **Temperaturi**: `20 °C`, `212 °F`, `to(T, °C)`; diferențele de temperatură se exprimă în K.
- **Grafice XY**: `plot sin(x), cos(x) | x=0..6.28` (funcții pe interval) și
  `plot(xv, yv)` (perechi de vectori importați/definiți), cu axe, grilă și legendă.
- **Rezolvare ecuații**: `solve(x^2-2, x, 1)` / `findroot(...)`.
- **Calcul numeric**: `integral(x^2, x, 0, 1)`, `deriv(x^3, x, 2)`,
  `sumrange(k^2, k, 1, 4)`, `prodrange(...)`.
- **Vectori și matrice**: intervale `1..10`, `0:0.5:2`, literal `[1,2;3,4]`,
  transpusa `B'`, inversa `B^-1`, `det(B)`, indexare `B[2,1]` / `v[3]`,
  operații elementwise `.* ./ .^`, `linspace`.
- **Funcții matriceale**: `identity(n)`, `zeros(r,c)`, `ones(r,c)`, `diag(v)`, `trace`, `norm`, `dot`, `cross`, `rank`, `lsolve(A,b)` (rezolvă A·x=b), `augment`, `stack`, `submatrix(A,r1,r2,c1,c2)`, `eigenvals`/`eigenvecs` (matrice simetrice).
- **Programare simplă**: comparații `< > ≤ ≥ == !=` și `if(condiție, a, b)`.
- **Statistici**: `mean`, `median`, `stdev`, `var`, `sort`, `corr`, `min`, `max`, `sum`.
- **Funcții matematice**: `sin cos tan asin acos atan sinh cosh tanh sqrt exp ln log abs floor ceil round` + constante `π/pi`, `e`, `tau`.
- **Siguranța foii**: Anulează/Refă (`Ctrl+Z` / `Ctrl+Y`), Salvează (`Ctrl+S`) și Salvează ca (`Ctrl+Shift+S`), confirmare înainte de a înlocui o foaie nesalvată, avertisment la închidere.
- **Calcul simbolic** (Compute Engine): `diff`, `integrate` (primitivă), `simplify`, `expand`, `factor`, `symsolve`. Variabilele rămân simboluri; se pot folosi în definiții (`g(x) := diff(x^3, x)`). Fiecare rezultat e verificat numeric; fără unități; `symsolve` dă numai rădăcini reale, iar la ecuații periodice (ex. `cos(x) = 0.5`) numai soluțiile principale.
- **Editor 2D** (MathLive): fracții, radicali și exponenți scrise direct; sub casetă apare expresia liniară calculată. Se poate opri din tabul Vizualizare. Liniile pe care nu le poate reprezenta fidel (integrale, operații `.*`) se editează ca text.
- **Documente**: antet (titlu, proiect, autor, dată), număr de zecimale pentru rezultate, export **PDF** A4 cu titlu și număr de pagină (`Ctrl+P`).
- **Zoom** 60–160% (tab Vizualizare), ștergere/navigare cu tastatura ca în Mathcad.

Randarea expresiilor (nefocalizat) arată exponenți sus (`r²`), fracții
suprapuse, Σ/∫ cu limite și matrice cu paranteze; clic pe expresie revine
la editarea liniară (`x^2`, `a/b`).

## Structură

- `main.cjs` — Electron: fereastră, dialoguri, citire/scriere `.ncalc`, CSV, `.xlsx` (via `xlsxio.cjs`)
- `preload.cjs` — punte sigură între procese
- `index.html` / `styles.css` — interfața (panglică cu taburi, pagină, tabele, grafice)
- `renderer.js` — UI bilingv, regiuni, randare matematică, plot SVG, import/export date
- `engine.js` — parser/evaluator: variabile, funcții, matrice, unități, solve, integrale/derivate numerice, plot-data, erori RO/EN
- `xlsxio.cjs` — citire/scriere `.xlsx` (read-excel-file / write-excel-file)
- `history.js` — istoric Undo/Redo
- `mathio.js` — traducere între sintaxa liniară și editorul 2D
- `dataio.js` — CSV pur (parsare/scriere), normalizare dataset, nume sigure
- `test-engine.cjs`, `test-features.cjs`, `test-dataio.cjs` — teste automate

## Limitări v2

- Fără compatibilitate cu fișiere Mathcad reale (`.mcdx`) — doar formatul propriu `.ncalc`
- Matricele cu unități diferite pe elemente (ex. matrice de rigiditate cu translații și rotiri) nu sunt suportate; intervalele `a..b` nu au unități
- Fără grafice 3D, imagini, OLE sau regiuni plasate liber pe pagină (ordinea e prin drag)
- Calculul simbolic acoperă funcții elementare; nu are unități, numere complexe, limite sau sisteme de ecuații

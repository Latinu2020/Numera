# Etapa 1: fiabilitate

**Scop:** un calcul afișat de Numera să fie corect, iar foaia să nu se piardă din greșeală.

**Abordări:** A — dezvoltare pe codul actual (aleasă); B — rescriere cu alt editor/altă bibliotecă (respinsă: durează mult și reface ce merge deja).

**Intră în etapă**
1. Unități: `2 cm · 3 cm` = 6 cm², `5 m / 2 m` = 2.5 (număr + unitate se leagă mai strâns decât `/`, doar dacă numele nu e variabilă).
2. Funcții pe cantități: `min/max` compară corect; `sum/mean/median` păstrează unitatea; restul dau eroare în loc să piardă unitatea.
3. Afișare: parantezele necesare apar și în caseta randată.
4. Undo/Redo (Ctrl+Z / Ctrl+Y).
5. Confirmare înainte de Nou / Șterge tot / Exemplu / Deschide, dacă există modificări nesalvate.
6. Salvează (fără dialog) separat de Salvează ca (Ctrl+Shift+S); scriere atomică.
7. Avertisment la închiderea ferestrei cu modificări nesalvate.

**Nu intră:** unități în matrice/integrale/solve, °C, PDF, editor 2D, calcul simbolic (etapele 2–4).

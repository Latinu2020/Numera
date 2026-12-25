# Etapa 4b: calcul simbolic

**Scop:** derivate, primitive, simplificări și soluții exacte ca formule.

**Abordări:** A — Compute Engine (ales: a rezolvat corect exemplele de probă și lucrează cu arbori, nu cu text); B — nerdamer-prime (modulele nu s-au încărcat în proba rapidă); C — reguli scrise de noi (doar derivate, mult de întreținut).

**Sintaxă:** funcții, ca restul aplicației: `diff(f, x[, n])`, `integrate(f, x)`, `simplify`, `expand`, `factor`, `symsolve(f, x)`.

**Siguranță:** fiecare rezultat este verificat numeric de motorul Numera; dacă nu trece sau nu poate fi exprimat (Erf, numere complexe), apare eroare. Variabilele definite rămân simboluri. O funcție a utilizatorului cu același nume are prioritate.

**Nu intră:** unități, complexe, limite, serii, sisteme de ecuații.

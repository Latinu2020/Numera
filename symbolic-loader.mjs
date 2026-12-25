// Compute Engine e modul ES și e mare: se încarcă după interfață, apoi foaia se recalculează.
try {
  const { ComputeEngine } = await import('./node_modules/@cortex-js/compute-engine/dist/esm-min/compute-engine.js');
  window.CalcEngine.setSymbolic((L) => window.createSymbolic(new ComputeEngine(), L));
} catch (e) {
  console.error('Calculul simbolic nu s-a putut încărca / Symbolic engine failed to load:', e);
}
window.dispatchEvent(new Event('symbolic-ready'));

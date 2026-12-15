const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readXlsx, writeXlsx } = require('./xlsxio.cjs');

(async () => {
  const f = path.join(os.tmpdir(), `numera-test-${process.pid}.xlsx`);
  await writeXlsx(f, [
    { name: 'Rezultate', aoa: [['expr', 'val'], ['x', 5], ['text', 'a;b'], ['gol', '']] },
    { name: 'Rezultate', aoa: [['a'], [1.5]] }, // nume duplicat -> redenumit
  ]);
  const back = await readXlsx(f);
  fs.unlinkSync(f);
  assert.strictEqual(back.length, 2);
  assert.strictEqual(back[0].name, 'Rezultate');
  assert.strictEqual(back[1].name, 'Rezultate_2');
  assert.deepStrictEqual(back[0].rows[1], ['x', '5']);
  assert.deepStrictEqual(back[1].rows[1], ['1.5']);
  console.log('test-xlsx: toate testele au trecut ✔');
})().catch((e) => { console.error(e); process.exit(1); });

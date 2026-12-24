const { app, file, lines, data, sleep } = require('./harness');
/* A file whose bytes arrive slowly, like a multi-gigabyte dump. */
function slowFile(name, text, chunk = 40000, delay = 120) {
  const buf = Buffer.from(text);
  return { name, size: buf.length, lastModified: 2, slice: (a, b) => new Blob([buf.subarray(a, b)]),
    stream() { let i = 0; return new ReadableStream({ async pull(c) { await sleep(delay); if (i >= buf.length) return c.close(); c.enqueue(new Uint8Array(buf.subarray(i, i + chunk))); i += chunk; } }); } };
}
const many = n => Array.from({ length: n }, (_, i) => ({ marketId: 128000000 + i, type: 'Outpost', name: 'S' + i, allegiance: 'Federation', systemName: 'Y' + (i % 500), x: i % 900, y: i % 40, z: i % 700 }));
module.exports = async () => {
  await test('progress shows a percentage and moving dots while loading', async () => {
    const a = app(); const seen = new Set(), dots = new Set();
    Object.defineProperty(a.$('fi'), 'files', { value: [slowFile('big.json', lines(many(6000)))], configurable: true });
    a.$('lb').click(); await sleep(50);
    eq(a.$('lb').textContent, 'Cancel');
    for (let i = 0; i < 200 && a.ev('LD.active'); i++) { const p = a.$('ms').querySelector('.nm'), d = a.$('lbd') || a.$('ms').querySelector('.dt'); if (p && /%/.test(a.$('ms').textContent)) seen.add(p.textContent); if (d) dots.add(d.textContent.length); await sleep(100); }
    ok(seen.size >= 3, 'several different percentages: ' + [...seen]); ok(dots.size >= 3, 'dots cycle: ' + [...dots]);
    eq(a.$('lb').textContent, 'Load'); eq(a.ev('S.length'), 6000); eq(a.errors, []);
  });
  await test('cancel stops the load and keeps a consistent partial result', async () => {
    const a = app(); Object.defineProperty(a.$('fi'), 'files', { value: [slowFile('big.json', lines(many(8000)))], configurable: true });
    a.$('lb').click(); await sleep(700); a.$('lb').click();
    for (let i = 0; i < 100 && a.ev('LD.active'); i++) await sleep(100);
    const n = a.ev('S.length'); ok(n > 0 && n < 8000, 'partial: ' + n); ok(/Cancelled/.test(a.$('ms').textContent)); eq(a.ev('F.length'), n); eq(a.errors, []);
    ok(!a.ev('[...LOADED].length'), 'a cancelled file can be loaded again');
  });
};

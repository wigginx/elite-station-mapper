/* Load-time comparison: node tests/bench.js [older-build.html] */
const fs = require('fs');
const { app, file, lines, sleep } = require('./harness');
const nSys = 60000, st = [], sy = [];
for (let i = 0; i < nSys; i++) {
  sy.push({ id: i, id64: 5e12 + i, name: 'Sys' + i, coords: { x: i % 900, y: i % 40, z: i % 700 }, allegiance: 'Federation', government: 'Democracy', date: '2016-05-01 12:00:00', stations: [] });
  for (let k = 0; k < 4; k++) st.push({ id: i * 4 + k, marketId: 128000000 + i * 4 + k, type: 'Outpost', name: 'S' + k, allegiance: 'Federation', economy: 'Industrial', updateTime: { information: '2024-01-01 00:00:00' }, systemId64: 5e12 + i, systemName: 'Sys' + i });
}
const A = lines(st), B = lines(sy);
async function run(label, html) {
  const a = app(html ? { html } : {});
  Object.defineProperty(a.$('fi'), 'files', { value: [file('stations.json', A), file('systemsPopulated.json', B)], configurable: true });
  const t = Date.now(); a.$('lb').click();
  let longest = 0, last = Date.now(), ticks = 0; const beat = setInterval(() => { const n = Date.now(); longest = Math.max(longest, n - last); last = n; ticks++; }, 100);
  while (!/stations located/.test(a.$('ms').textContent)) await sleep(100);
  clearInterval(beat);
  console.log(`${label}: ${a.w.eval('S.length')} stations in ${((Date.now() - t) / 1000).toFixed(1)} s; longest freeze ${(longest / 1000).toFixed(1)} s; timer ran ${ticks} times; errors ${a.errors.length}`);
}
(async () => {
  console.log(`input: ${(A.length / 1e6).toFixed(0)} MB stations + ${(B.length / 1e6).toFixed(0)} MB systems`);
  if (process.argv[2]) await run('previous build', fs.readFileSync(process.argv[2], 'utf8'));
  await run('new build     ');
  process.exit(0);
})();

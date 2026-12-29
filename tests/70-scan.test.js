const { app, file } = require('./harness');
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/* Station rows in several Market ID blocks of 1,000,000. plant(i, x, block) can force bits of the ID. */
function make(nBlocks, perBlock, plant) {
  const rows = [];
  for (let b = 0; b < nBlocks; b++) for (let i = 0; i < perBlock; i++) {
    const x = Math.round(rnd() * 4000 - 2000), y = Math.round(rnd() * 400 - 200), z = Math.round(rnd() * 4000 - 2000);
    let id = 128000000 + b * 1000000 + Math.floor(rnd() * 1000000);
    id = plant ? plant(id, { x, y, z, b }) : id;
    rows.push({ marketId: id, type: 'Outpost', name: 'S' + b + '_' + i, allegiance: 'Federation', systemName: 'Sys' + b + '_' + i, x, y, z });
  }
  return rows;
}
const setBit = (id, bit, on) => { const has = Math.floor(id / 2 ** bit) % 2; return has === +on ? id : id + (on ? 2 ** bit : -(2 ** bit)); };
async function scan(rows) {
  const a = app(); await a.load(file('d.json', JSON.stringify(rows))); a.size(); a.$('bg').value = 1000000; a.$('bg').dispatchEvent(new a.w.Event('input'));
  a.$('psb').click(); a.$('psmin').value = 300; a.$('psrun').click();
  for (let i = 0; i < 400 && a.ev('PS.running'); i++) await a.sleep(100);
  return a;
}
const top = (a, n = 5) => a.ev(`PS.rows.filter(r=>r.a.kind==='bit').slice(0,${n}).map(r=>[r.a.name,r.b.name,+r.Z.toFixed(1),r.strong+'/'+r.k])`);
module.exports = async () => {
  await test('scan finds a planted trend and a planted non-monotonic relation, ahead of noise', async () => {
    const rows = make(5, 2500, (id, p) => { id = setBit(id, 3, Math.floor(p.x / 500) % 2 === 0); if (p.b < 3) id = setBit(id, 5, p.x > 0); return id; });
    const a = await scan(rows); eq(a.errors, []); const t = top(a, 6), names = t.map(r => r[0] + ' / ' + r[1]);
    console.log('       top:', t.slice(0, 4).map(r => `${r[0].replace('Market ID ', '')} x ${r[1]} Z=${r[2]}`).join('; '));
    ok(names.includes('Market ID bit 3 / X') && names.includes('Market ID bit 5 / X'), 'planted pairs are among the leaders: ' + names);
    eq(a.ev("[...new Set(PS.rows.filter(r=>r.a.kind==='bit'&&r.Z>15).map(r=>r.a.bit))].sort()"), [3, 5], 'only the planted bits stand out');
    const others = a.ev("PS.rows.filter(r=>r.a.kind==='bit'&&r.a.bit!==3&&r.a.bit!==5).map(r=>r.Z)"); ok(t[0][2] > 15 && Math.max(...others) < 6, 'planted pairs stand far above every other bit: ' + JSON.stringify(t.map(r => r[2])) + ' vs ' + Math.max(...others).toFixed(1));
    ok(a.ev('PS.rows[0].r!==undefined'));
  });
  await test('results are described in plain words and a planted relation is called strong', async () => {
    const a = await scan(make(4, 2500, (id, p) => setBit(id, 4, p.z > 0))); const txt = a.$('psres').textContent;
    ok(/Strength/.test(txt) && /Verdict/.test(txt) && /Effect size/.test(txt), 'plain column names'); ok(!/score Z|\bZ\b.*\bblocks\b.*\bV\b/.test(a.$('psres').querySelector('th').parentElement.textContent), 'no bare statistics headers');
    ok(a.$('psres').querySelector('tr[data-i="0"] td.v3'), 'the planted relation is called strong'); ok(/rise together|opposite|not a simple trend/.test(txt));
  });
  await test('pure noise: nothing rises far above the stated chance level', async () => {
    const a = await scan(make(5, 2500)); const z = a.ev('Math.max(...PS.rows.map(r=>r.Z))'), chance = a.ev('Math.sqrt(2*Math.log(400))');
    ok(z < 5.5, 'largest Z under noise was ' + z.toFixed(1) + ' (chance level ~' + chance.toFixed(1) + ')'); ok(/How to read this/.test(a.$('psres').textContent) && /within noise|weak/.test(a.$('psres').textContent), 'plain-language reading is present');
  });
  await test('clicking a result plots it; the best-block link filters to that block', async () => {
    const a = await scan(make(4, 2000, (id, p) => setBit(id, 7, p.y > 0)));
    a.$('psres').querySelector('tr[data-i="0"]').dispatchEvent(new a.w.MouseEvent('click', { bubbles: true }));
    ok(/Plotted/.test(a.$('psstat').textContent)); eq(a.ev('pc[0].ys.value'), 'm:d.bits_7_7'); eq(a.ev("pc[0].s.value"), a.ev("PS.rows[0].b.kind==='pv'?PS.rows[0].b.key:'m:'+PS.rows[0].b.key")); ok(['y', 'm:d.sol_elev'].includes(a.ev('pc[0].s.value')), 'a y-related field leads: ' + a.ev('pc[0].s.value'));
    a.$('psres').querySelector('a[data-blk]').dispatchEvent(new a.w.MouseEvent('click', { bubbles: true })); ok(+a.$('ml').value >= 128000000 && +a.$('mh').value - +a.$('ml').value === 999999); eq(a.errors, []);
  });
  await test('cancel stops a scan; too-small blocks give a clear message', async () => {
    const a = app(); await a.load(file('d.json', JSON.stringify(make(2, 400)))); a.size(); a.$('bg').value = 1000000; a.$('bg').dispatchEvent(new a.w.Event('input'));
    a.$('psb').click(); a.$('psmin').value = 5000; a.$('psmin').dispatchEvent(new a.w.Event('input')); ok(/Not enough stations/.test(a.$('pspre').textContent), 'preview explains before running: ' + a.$('pspre').textContent); a.$('psrun').click(); await a.sleep(300); ok(/no block has the 5,000 required/.test(a.$('psstat').textContent) && /Lower the smallest block/.test(a.$('psstat').textContent), a.$('psstat').textContent);
    a.$('psmin').value = 100; a.$('psrun').click(); a.$('pscan').click(); for (let i = 0; i < 100 && a.ev('PS.running'); i++) await a.sleep(50); ok(!a.ev('PS.running'));
  });
  await test('a small selection (62 stations) can be scanned; the dialog explains one-station-per-system counts and uses the Market ID range as the block', async () => {
    const a = app(); const rows = make(1, 62); await a.load(file('d.json', JSON.stringify(rows))); a.size(); a.$('ml').value = 128000000; a.$('mh').value = 128999999; a.$('ml').dispatchEvent(new a.w.Event('input')); await a.sleep(700);
    a.$('psb').click(); eq(a.$('psmode').value, 'all', 'a set range makes everything shown the block'); ok(/62 stations/.test(a.$('pspre').textContent) && /your Market ID range/.test(a.$('pspre').textContent), a.$('pspre').textContent);
    a.$('psmin').value = 30; a.$('psmin').dispatchEvent(new a.w.Event('input')); ok(/Will test 62 stations/.test(a.$('pspre').textContent) && /small sample/.test(a.$('pspre').textContent), a.$('pspre').textContent);
    a.$('psrun').click(); for (let i = 0; i < 100 && a.ev('PS.running'); i++) await a.sleep(50); ok(/Done/.test(a.$('psstat').textContent), a.$('psstat').textContent); ok(a.ev('PS.rows.length') > 0); eq(a.errors, []);
  });
  await test('scan speed: 300,000 stations in 30 blocks', async () => {
    const t0 = Date.now(), a = await scan(make(30, 10000)); const s = (Date.now() - t0) / 1000; console.log(`       ${a.ev('PS.rows.length')} rows listed, ${a.ev('S.length')} stations, total ${s.toFixed(1)} s including loading; status: ${a.$('psstat').textContent}`);
    ok(a.ev('!PS.running')); eq(a.errors, []);
  });
};

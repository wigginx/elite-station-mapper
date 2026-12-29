const { app, file, lines } = require('./harness');
const rows = () => { const r = []; for (let i = 0; i < 300; i++) r.push({ marketId: 128000000 + i * 16 + (i % 2 ? 5 : 0), type: i % 3 ? 'Outpost' : 'Orbis Starport', name: 'S' + i, allegiance: i % 5 ? 'Federation' : 'Empire', systemName: 'Y' + (i % 200), distanceToArrival: i, population: 1000 * i, x: (i - 150) * 20, y: (i % 7) * 10 + 1, z: i * 30 - 3000 }); return r; };
async function loaded(opts) { const a = app(opts); await a.load(file('d.json', lines(rows()))); a.size(); return a; }
const ctl = (a, ids) => Object.fromEntries(ids.map(i => [i, a.$(i).type === 'checkbox' ? a.$(i).checked : a.$(i).value]));
const IDS = ['dg', 'lo', 'hi', 'bs', 'mn', 'ps', 'gr', 'ly', 'cm', 'cf', 'px0', 'py0', 'px1', 'py1', 'yk', 'sn', 'sg', 'lm', 'le', 'lg', 'pk', 'bp'];
module.exports = async () => {
  await test('a view code round-trips: controls, filters, derived fields, camera and selection', async () => {
    const a = await loaded();
    // build a distinctive view
    a.$('dg').value = 3; a.$('ly').value = 'mean'; a.$('bs').value = 250; a.$('ps').value = 5; a.$('sg').checked = true; a.$('lm').checked = false; a.$('pk').value = 'one';
    a.$('hi').value = 800; a.$('bp').value = 'xxx1'; a.$('bp').onchange();
    const ct = [...a.$('ct').querySelectorAll('label')].find(l => l.textContent.trim() === 'Outpost'); ct.querySelector('input').checked = false; ct.querySelector('input').onchange();
    a.$('ff').value = 'population'; a.$('ff').onchange({ target: a.$('ff') }); const ins = a.ev("FL.find(f=>f.k==='population').row.querySelectorAll('input')"); ins[0].value = 5000; ins[0].oninput(); ins[1].value = 250000; ins[1].oninput(); await a.sleep(650);
    a.$('an').open = true; a.$('an').ontoggle(); a.$('da').value = 'x'; a.$('dop').value = '÷'; a.$('db').value = 'z'; a.$('dadd').click(); a.ev('bitField(2,2)');
    a.ev("pc[0].s.value='m:d.x ÷ z';pc[0].ys.value='fsp';prof()"); a.$('cf').value = 'population';
    a.ev('Y.a=0.7;Y.b=-0.4;Y.sc=0.123;Y.cx=11;Y.cy=-5;Y.cz=700'); a.ev('setSel(selOf(F[3]))');
    a.$('shb').click(); await a.sleep(300); const code = a.$('shc').value; ok(/^fsp1\./.test(code), code.slice(0, 12)); ok(code.length < 2500, 'code length ' + code.length);
    const before = { ctl: ctl(a, IDS), n: a.ev('F.length'), cam: a.ev('[Y.a,Y.b,Y.sc,Y.cx,Y.cy,Y.cz].join()'), sel: a.ev('SEL&&SEL.k'), px: a.ev('pc[0].s.value'), fl: a.ev('FL.length'), defs: a.ev('DEFS.length') };
    // a fresh session with the same data
    const b = await loaded(); b.$('sha').value = code; b.$('shap').click(); await b.sleep(500);
    eq(b.errors, []); ok(/View applied/.test(b.$('shm').textContent), b.$('shm').textContent);
    eq(ctl(b, IDS), before.ctl, 'controls'); eq(b.ev('F.length'), before.n, 'same stations shown'); eq(b.ev('[Y.a,Y.b,Y.sc,Y.cx,Y.cy,Y.cz].join()'), before.cam, 'camera');
    eq(b.ev('SEL&&SEL.k'), before.sel, 'selection'); eq(b.ev('pc[0].s.value'), before.px); eq(b.ev('FL.length'), before.fl); eq(b.ev('DEFS.length'), before.defs);
  });
  await test('a shared link opened before any data is loaded applies once the data arrives', async () => {
    const a = await loaded(); a.$('dg').value = 3; a.$('hi').value = 500; a.$('ly').value = 'dn'; a.$('ff').value = 'population'; a.$('ff').onchange({ target: a.$('ff') });
    const ins = a.ev("FL[0].row.querySelectorAll('input')"); ins[0].value = 3000; ins[0].oninput(); await a.sleep(650);
    a.$('shb').click(); await a.sleep(300); const link = a.$('shc').value, n = a.ev('F.length');
    const b = app(); await b.sleep(100); b.$('sha').value = 'https://example.github.io/FSP/#v=' + link; b.$('shap').click(); await b.sleep(300);
    eq(b.$('ly').value, 'dn'); eq(b.ev('PENDING_VIEW!==null'), true); ok(/No data is loaded yet/.test(b.$('shm').textContent));
    await b.load(file('d.json', lines(rows()))); eq(b.ev('PENDING_VIEW'), null); eq(b.ev('F.length'), n, 'filters applied after load'); eq(b.ev('FL.length'), 1); eq(b.$('dg').value, '3'); eq(b.errors, []);
  });
  await test('views from different data are applied as far as possible and the gaps are reported', async () => {
    const a = await loaded(); a.$('ff').value = 'population'; a.$('ff').onchange({ target: a.$('ff') }); a.$('cf').value = 'population';
    a.$('shb').click(); await a.sleep(300); const code = a.$('shc').value;
    const b = app(); await b.load(file('o.json', lines(rows().map(r => { const { population, ...rest } = r; return rest; })))); b.size();
    b.$('sha').value = code; b.$('shap').click(); await b.sleep(400);
    const msg = b.$('shm').textContent; ok(/population/.test(msg) && /skipped/.test(msg), msg); ok(/The sender had 300 stations/.test(msg) === false, 'same count, no warning'); eq(b.errors, []);
  });
  await test('bad codes fail politely, and the note travels with the code', async () => {
    const a = await loaded(); a.$('sha').value = 'not a code'; a.$('shap').click(); await a.sleep(100); ok(/Could not apply/.test(a.$('shm').textContent));
    a.$('shn').value = 'bit 4 follows x in the first block'; a.$('shb').click(); await a.sleep(300); a.$('shn').oninput(); await a.sleep(500);
    const b = await loaded(); b.$('sha').value = a.$('shc').value.replace(/(.{40})/g, '$1\n'); b.$('shap').click(); await b.sleep(300);
    ok(b.$('shm').textContent.includes('bit 4 follows x'), b.$('shm').textContent);
  });
};

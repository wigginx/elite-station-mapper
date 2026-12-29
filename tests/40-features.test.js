/* Regression checks for the existing interface features (still in 80-legacy.js). */
const { app, file, lines, data } = require('./harness');
const set = () => { const rows = []; for (let i = 0; i < 400; i++) rows.push({ marketId: 128000000 + i * 16 + (i % 2 ? 5 : 0), type: i % 3 ? 'Outpost' : 'Orbis Starport', name: 'S' + i, allegiance: 'Federation', systemName: 'Y' + (i % 300), distanceToArrival: i, x: (i - 200) * 20, y: (i % 7) * 10 + 1, z: i * 30 - 3000 }); rows.push({ marketId: null, type: 'Outpost', name: 'NoId', allegiance: 'Federation', systemName: 'Y1', x: -3980, y: 11, z: -2970 }); return rows; };
async function ready(opts) { const a = app(opts); await a.load(file('d.json', lines(set()))); a.size(); return a; }
module.exports = async () => {
  await test('filters, bands, FSP digits', async () => {
    const a = await ready(); eq(a.ev('F.length'), 400);
    a.$('lo').value = 0; a.$('hi').value = 4999; a.$('lo').dispatchEvent(new a.w.Event('input')); await a.sleep(650); ok(a.ev('F.length') < 400);
    a.$('lo').value = ''; a.$('hi').value = ''; a.$('hi').dispatchEvent(new a.w.Event('input')); await a.sleep(650);
    ok(a.$('bd').options.length >= 2, 'bands listed'); a.$('dg').value = 3; a.$('dg').dispatchEvent(new a.w.Event('input')); await a.sleep(650); eq(a.ev('M'), 1000);
    eq(a.errors, []);
  });
  await test('selection: station vs system, rings and details box', async () => {
    const a = await ready(); a.ev('setSel(selOf(F[1]))'); eq(a.ev('selIdx().length'), 1); ok(/Station in/.test(a.$('sdb').textContent));
    a.ev('setSel({k:null,sy:F[1].sy,nm:null})'); ok(a.ev('selIdx().length') >= 1); ok(/System/.test(a.$('sdb').textContent));
    a.ev('setSel(null)'); ok(/Nothing selected/.test(a.$('sdb').textContent)); eq(a.errors, []);
  });
  await test('lower plots accept any variable on either axis; defaults are Market ID', async () => {
    const a = await ready(); eq(a.$('cf').value, 'market_id'); eq(a.$('yk').value, 'mk'); eq([a.$('bs').value, a.$('mn').value], ['1', '1']);
    eq(a.ev('pc[0].ys.options.length'), a.ev('pc[0].s.options.length'));
    a.ev("pc[0].s.value='z';pc[0].ys.value='x';pc[1].s.value='mk';pc[1].ys.value='fsp';pc[2].s.value='m:distance_to_arrival';pc[2].ys.value='rc';prof()");
    ok(a.ev('pc.every(o=>o.c.hit&&F.every((s,i)=>isFinite(o.c.hit.sy(yv(s,o.c._ym)))))'), 'all points placed'); ok(/Pearson r/.test(a.$('st').textContent)); eq(a.errors, []);
  });
  await test('field aliases, derived fields, bit tools, block table, sector overlay', async () => {
    const a = await ready(); ok(a.ev('S[0].m.system_name!==undefined&&S[0].m.systemName===undefined'), 'aliased');
    ok([...a.$('cf').options].some(o => o.textContent.includes(' = ')), 'alias names shown');
    a.$('an').open = true; a.$('an').ontoggle(); a.$('da').value = 'x'; a.$('dop').value = 'atan2°'; a.$('db').value = 'z'; a.$('dadd').click();
    ok(a.ev("S[5].m['d.x atan2° z']!==undefined"));
    a.$('blo').value = 0; a.$('bw').value = 4; a.$('badd').click(); eq(a.ev("[...new Set(S.map(s=>s.m['d.bits_0_3']))].sort().join()"), '0,5');
    a.$('bp').value = '0101'; a.$('bp').onchange(); eq(a.ev('F.length'), 200); a.$('bp').value = ''; a.$('bp').onchange();
    a.$('bmap').click(); ok(a.$('ad').querySelectorAll('tr').length >= 7); a.$('btab').click(); ok(a.$('ad').querySelectorAll('tr[data-r]').length > 0);
    a.$('sg').checked = true; a.ev('Y.sc=0.05;drawNow()'); eq(a.errors, []);
  });
  await test('polar view: geometry, recentring, saved fields', async () => {
    const a = await ready(); Object.defineProperty(a.$('cp'), 'clientWidth', { value: 900 }); Object.defineProperty(a.$('cp'), 'clientHeight', { value: 700 });
    const pb = [...a.w.document.querySelectorAll('#tb button')].find(b => b.textContent === 'Polar view'); pb.click(); await a.sleep(100);
    a.$('pr').value = '@d'; a.ev('polar()'); a.$('pc0').value = 'sga'; a.$('pc0').onchange(); eq(a.$('pcz').value, '25899.97'); a.ev('polar()');
    a.$('pst').click(); ok(a.ev("S[0].m['d.polar_r']>0")); eq(a.errors, []);
  });
  await test('polar view: readouts outside the canvas, pan and zoom toward the pointer', async () => {
    const a = await ready(); Object.defineProperty(a.$('cp'), 'clientWidth', { value: 900 }); Object.defineProperty(a.$('cp'), 'clientHeight', { value: 700 });
    [...a.w.document.querySelectorAll('#tb button')].find(b => b.textContent === 'Polar view').click(); a.$('pr').value = '@d'; a.ev('polar()');
    ok(/^n = \d/.test(a.$('pi-n').textContent) && /angular dipole/.test(a.$('pi-dip').textContent) && /highest toward/.test(a.$('pi-dir').textContent), 'summary readouts are outside the canvas');
    ok(a.$('pi-dip').title.length > 20 && a.$('pi-cur').title.length > 20, 'with hover explanations');
    const m = a.ev('PL.map'); a.$('cp').dispatchEvent(new a.w.MouseEvent('pointermove', { clientX: m.cx / a.ev('DPR'), clientY: m.cy / a.ev('DPR') - m.R / 2 / a.ev('DPR'), bubbles: true }));
    ok(/cursor 0\.0\u00b0/.test(a.$('pi-cur').textContent), 'cursor straight up reads 0 degrees: ' + a.$('pi-cur').textContent);
    a.ev('setSel(selOf(F[0]))'); a.ev('polar()'); ok(/^selected S0: \d+\.\d\u00b0, [\d,]+ ly$/.test(a.$('pi-sel').textContent), a.$('pi-sel').textContent);
    a.$('cp').dispatchEvent(new a.w.MouseEvent('pointerdown', { clientX: 100, clientY: 100, bubbles: true })); a.$('cp').dispatchEvent(new a.w.MouseEvent('pointermove', { clientX: 160, clientY: 130, bubbles: true }));
    a.$('cp').dispatchEvent(new a.w.MouseEvent('pointerup', { bubbles: true })); ok(a.ev('PL.ox') !== 0 || a.ev('PL.oy') !== 0, 'dragging pans'); 
    const z0 = a.ev('PL.z'); a.$('cp').dispatchEvent(new a.w.WheelEvent('wheel', { deltaY: -300, clientX: 300, clientY: 200, bubbles: true, cancelable: true })); ok(a.ev('PL.z') > z0, 'wheel zooms');
    a.$('cp').dispatchEvent(new a.w.MouseEvent('dblclick', { bubbles: true })); eq([a.ev('PL.z'), a.ev('PL.ox'), a.ev('PL.oy')], [1, 0, 0]); eq(a.errors, []);
  });
  await test('gradient pickers, help dialog, tooltips', async () => {
    const a = await ready({ dark: true }); a.$('g0').value = '#ff0000'; a.$('g0').dispatchEvent(new a.w.Event('input')); eq(a.ev('ST[0]'), [255, 0, 0]); a.$('gz').click(); eq(a.ev('ST[0]'), [94, 155, 255]);
    const h = a.w.document.querySelector('dialog').textContent; for (const t of ['Getting data in', 'Lower plots', 'Selecting', 'Polar view', 'Analysis tools']) ok(h.includes(t), 'help section ' + t);
    ok(['bs', 'mn', 'ly', 'dg', 'gr'].every(i => a.$(i).closest('label')?.title), 'tooltips'); eq(a.errors, []);
  });
  await test('3D interaction paths run: hover, click, rotate, grid, layers', async () => {
    const a = await ready(); a.ev("tip({clientX:5,clientY:5});pick({clientX:5,clientY:5});anchor();Y.a=.7;Y.b=-.6;drawNow()");
    for (const L of ['mean', 'sd', 'dn', 'pt']) { a.$('ly').value = L; a.ev('drawNow()'); }
    a.$('sn').checked = true; a.ev('drawNow();showSel()'); eq(a.errors, []);
  });
};

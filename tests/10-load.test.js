const { app, file, lines, data } = require('./harness');
module.exports = async () => {
  await test('page starts without script errors and wires the controls', async () => {
    const a = app(); await a.sleep(200);
    eq(a.errors, []); ok(a.$('lb') && a.$('ms') && a.$('svf'), 'load/save controls exist');
    ok(a.$('lb').textContent === 'Load');
  });
  await test('EDSM stations then systemsPopulated: coordinates, system fields, no-ID station', async () => {
    const a = app(); const msg = await a.load(file('stations.json', lines(data.edsmStations())), file('systemsPopulated.json', lines(data.edsmSystems())));
    eq(a.errors, []);
    eq(a.S(), '100:Alpha@SysA|200:Beta@SysA|300:Gamma@SysB|400:Delta@SysC'); eq(a.NM(), 'Zeta@SysC');
    eq(a.ev('S.find(s=>s.nm==="Alpha").m["sys.date"]'), '2016-01-01 00:00:00', 'system fields attached');
    ok(/4 stations located \(\+1 without a Market ID\)/.test(msg), msg); ok(!/lack coordinates/.test(msg), msg);
  });
  await test('stations alone: all pending, no invented merges (the reported false "1 duplicates merged")', async () => {
    const a = app(); const rows = data.edsmStations(); rows.push({ id: 6, marketId: 300, type: 'Outpost', name: 'Gamma', allegiance: 'Federation', systemId64: 5e12 + 2, systemName: 'SysB' });
    // a second, distinct station with the same system and name as Zeta, one with no id and one with an id, in the SAME file
    rows.push({ id: 7, marketId: 555, type: 'Outpost', name: 'Zeta', allegiance: 'Federation', systemId64: 5e12 + 3, systemName: 'SysC' });
    const msg = await a.load(file('stations.json', lines(rows)));
    eq(a.ev('S.length+NM.length'), 0); eq(a.ev('pend.length'), 6, 'six distinct stations wait for coordinates (duplicate Market ID 300 merged)');
    eq(a.ev('DUP.name'), 0, 'no merge by name inside one file'); eq(a.ev('DUP.same'), 1, 'the same-file name coincidence is counted');
    ok(/same-file name coincidence/.test(msg) && /\(1 by Market ID, 0 by system and name\)/.test(msg), msg);
    ok(/still lack coordinates/.test(msg), msg);
  });
  await test('pending stations never take another system\'s coordinates when ids are missing', async () => {
    const a = app();
    const st = [{ marketId: 1, type: 'Outpost', name: 'P1', allegiance: 'Federation', systemName: 'One' }, { marketId: 2, type: 'Outpost', name: 'P2', allegiance: 'Federation', systemName: 'Two' }];
    const sy = [{ name: 'One', coords: { x: 1, y: 1, z: 1 }, stations: [] }, { name: 'Two', coords: { x: 2, y: 2, z: 2 }, stations: [] }];
    await a.load(file('s.json', lines(st)), file('p.json', lines(sy)));
    eq(a.ev('S.map(s=>s.nm+":"+s.x).sort().join()'), 'P1:1,P2:2');
  });
  await test('load order does not change the result (Spansh-like, EDSM stations, EDSM systems)', async () => {
    const mk = () => ({ sp: file('spansh.json', lines(data.spansh())), st: file('edsm.json', lines(data.edsmStations())), po: file('pop.json', lines(data.edsmSystems())) });
    const res = [];
    for (const order of [['sp', 'st', 'po'], ['st', 'po', 'sp'], ['st', 'sp', 'po']]) {
      const a = app(), f = mk(); await a.load(...order.map(k => f[k]));
      res.push([a.S(), a.NM(), a.ev('pend.length'), a.ev('S.every(s=>s.m["sys.date"]!==undefined||s.sy==="SysB")')]);
    }
    eq(res[0], res[1]); eq(res[0], res[2]);
    eq(res[0][0], '100:Alpha@SysA|200:Beta@SysA|300:Gamma@SysB|400:Delta@SysC'); eq(res[0][1], 'Zeta@SysC'); eq(res[0][2], 0);
  });
  await test('cross-file merge: first file wins fields, second adds missing ones, disagreements kept', async () => {
    const a = app(); await a.load(file('spansh.json', lines(data.spansh())), file('edsm.json', lines(data.edsmStations())), file('pop.json', lines(data.edsmSystems())));
    const alpha = a.ev('JSON.stringify(S.find(s=>s.nm==="Alpha"))'); const A = JSON.parse(alpha);
    eq(A.al, 'Federation', 'first file keeps allegiance'); eq(A.m.alt_allegiance, 'Empire'); ok(A.m.extra_spansh === 'a' && A.m['sys.date'], 'union of fields');
    eq(A.m.source, 'spansh.json + edsm.json');
    eq(a.ev('S.find(s=>s.nm==="Gamma").id'), 300, 'Spansh Gamma (no id) gained EDSM Market ID');
  });
  await test('the same file is not loaded twice in one session', async () => {
    const a = app(); const f = file('stations.json', lines(data.edsmStations()));
    await a.load(f, file('systemsPopulated.json', lines(data.edsmSystems()))); const n = a.ev('S.length+NM.length');
    const msg = await a.load(f); eq(a.ev('S.length+NM.length'), n); ok(/already loaded/.test(msg), msg);
  });
  await test('CSV loads', async () => {
    const a = app(); await a.load(file('x.csv', 'market_id,name,type,allegiance,system_name,x,y,z\n128000001,Alpha,Orbis Starport,Federation,SysA,1,2,3\n128000002,Beta,Outpost,Federation,SysA,1,2,3\n'));
    eq(a.ev('S.length'), 2); eq(a.ev('S[0].x'), 1);
  });
  await test('allegiance filter applies while loading', async () => {
    const a = app(); a.$('la').value = 'empire'; await a.load(file('s.json', lines(data.edsmStations())), file('p.json', lines(data.edsmSystems())));
    eq(a.S(), '100:Alpha@SysA');
  });
  await test('a minified single-line JSON array loads (every record, not one blob)', async () => {
    const a = app(); await a.load(file('min.json', JSON.stringify(data.spansh())));
    eq(a.ev('S.length+NM.length'), 3); eq(a.errors, []);
  });
  await test('records starting on the bracket line, and CRLF line endings, load', async () => {
    const a = app(); await a.load(file('b.json', '[' + data.spansh().map(r => JSON.stringify(r)).join(',\n') + ']')); eq(a.ev('S.length+NM.length'), 3);
    const b = app(); await b.load(file('c.json', '[\r\n' + data.spansh().map(r => JSON.stringify(r)).join(',\r\n') + '\r\n]\r\n')); eq(b.ev('S.length+NM.length'), 3);
  });
  await test('multi-line (pretty printed) JSON uses the scanner fallback', async () => {
    const a = app(); const pretty = JSON.stringify(data.spansh(), null, 2);
    await a.load(file('pretty.json', pretty)); eq(a.ev('S.length'), 2); eq(a.ev('NM.length'), 1);
  });
};

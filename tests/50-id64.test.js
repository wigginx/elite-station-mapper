const { app, file, data } = require('./harness');
/* Known systems: the decoded boxel must contain the system's published position. */
const KNOWN = [['Sol', '10477373803', [0, 0, 0]], ['Sagittarius A*', '20578934', [25.21875, -20.90625, 25899.96875]], ['Colonia', '3238296097059', [-9530.5, -910.28125, 19808.125]]];
module.exports = async () => {
  await test('system addresses decode to the sector and boxel that contain the system', async () => {
    const a = app(); await a.sleep(100); const O = [-49985, -40985, -24105];
    for (const [name, id, xyz] of KNOWN) {
      const d = a.ev(`decodeId64('${id}')`), size = 10 * 2 ** d.mc;
      [[d.xs, d.xb], [d.ys, d.yb], [d.zs, d.zb]].forEach(([s, b], i) => { const lo = O[i] + s * 1280 + b * size; ok(xyz[i] >= lo && xyz[i] <= lo + size, name + ' axis ' + i); });
    }
  });
  await test('64-bit addresses beyond 2^53 survive loading, joining and saving exactly', async () => {
    const big = '36028807508923243';   // 2^55-ish: a plain JSON number would be rounded
    ok(String(Number(big)) !== big, 'precondition: this value is not exact as a number');
    const stations = `[\n{"marketId":1,"type":"Outpost","name":"A","allegiance":"Federation","systemId64":${big},"systemName":"Deep"}\n]`;
    const systems = `[\n{"id64":${big},"name":"Deep","coords":{"x":1,"y":2,"z":3},"stations":[]}\n]`;
    const a = app({ claude: 'ok' }); await a.load(file('stations.json', stations), file('systemsPopulated.json', systems));
    eq(a.ev('S[0].m.system_id64'), big); eq(a.ev('S[0].m["d.mass_code"]'), Number(BigInt(big) & 7n)); eq(a.ev('S[0].x'), 1);
    a.$('svf').value = 'plain'; a.$('sv').click(); await a.sleep(400);
    ok((await a.saved[0].data.text()).includes(`"${big}"`), 'saved as an exact string');
  });
  await test('allocation fields: rank, gap, offset within the system', async () => {
    const rows = [['S', 128000000], ['S', 128000064], ['T', 128000008], ['S', 128000016]].map(([sy, id], i) => ({ market_id: id, type: 'Outpost', name: 'n' + i, allegiance: 'Federation', system_name: sy, system_x: 1, system_y: 1, system_z: 1 }));
    const a = app(); await a.load(file('x.json', JSON.stringify(rows)));
    const got = a.ev("S.slice().sort((p,q)=>p.id-q.id).map(s=>[s.id-128000000,s.m['d.market_rank'],s.m['d.market_gap']??null,s.m['d.market_offset_in_system'],s.m['d.stations_in_system']])");
    eq(got, [[0, 0, null, 0, 3], [8, 1, 8, 0, 1], [16, 2, 8, 16, 3], [64, 3, 48, 64, 3]]);
    ok([...a.$('px0').options].some(o => o.value === 'm:d.market_rank'), 'available as a plot variable');
  });
};

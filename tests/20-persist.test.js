const { app, file, lines, data } = require('./harness');
const zlib = require('zlib');
/** Independent check of the archive using Node's own zlib: signatures, sizes, inflation, CRC (where this Node can compute it). */
function checkZip(buf) {
  eq(buf.readUInt32LE(0), 0x04034b50, 'local header signature'); eq(buf.readUInt16LE(8), 8, 'deflate method');
  const crc = buf.readUInt32LE(14), csize = buf.readUInt32LE(18), usize = buf.readUInt32LE(22), n = buf.readUInt16LE(26), start = 30 + n, cd = start + csize;
  eq(buf.subarray(30, start).toString(), 'edme_dataset.json', 'entry name');
  const raw = zlib.inflateRawSync(buf.subarray(start, cd)); eq(raw.length, usize, 'uncompressed size');
  if (zlib.crc32) eq(zlib.crc32(raw) >>> 0, crc, 'crc32');
  eq(buf.readUInt32LE(cd), 0x02014b50, 'central directory signature');
  const e = buf.length - 22; eq(buf.readUInt32LE(e), 0x06054b50, 'end-of-archive signature');
  eq([buf.readUInt16LE(e + 8), buf.readUInt16LE(e + 10), buf.readUInt32LE(e + 12), buf.readUInt32LE(e + 16)], [1, 1, 46 + n, cd], 'end record: entries, directory size and offset');
  ok(Array.isArray(JSON.parse(raw.toString())), 'the entry is a JSON array');
}
/* A larger realistic-shaped dataset: systems with several stations and many metadata fields. */
function bigStations(nSys = 400, per = 4) {
  const st = [], sy = [];
  for (let i = 0; i < nSys; i++) {
    const name = 'Sys' + i, id64 = 5e12 + i;
    sy.push({ id: 1000 + i, id64, name, coords: { x: i * 3.25, y: (i % 17) * 1.5, z: i * 7.125 }, allegiance: 'Federation', government: 'Democracy', state: 'None', economy: 'Industrial', security: 'High', population: 100000 + i, date: '2016-05-0' + (1 + i % 9) + ' 12:00:00', controllingFaction: { id: 42, name: 'Faction ' + (i % 30), allegiance: 'Federation' }, stations: [] });
    for (let k = 0; k < per; k++) st.push({ id: i * 10 + k, marketId: k === 3 && i % 5 === 0 ? null : 128000000 + i * 64 + k * 8, type: k % 2 ? 'Coriolis Starport' : 'Outpost', name: `Stn ${i}-${k}`, body: { id: k, name: name + ' ' + k, latitude: null, longitude: null }, distanceToArrival: 100 * k, allegiance: 'Federation', government: 'Democracy', economy: 'Industrial', secondEconomy: 'Refinery', haveMarket: true, haveShipyard: k % 2 === 0, haveOutfitting: true, otherServices: 'Black Market; Interstellar Factors', controllingFaction: { id: 42, name: 'Faction ' + (i % 30) }, updateTime: { information: '2024-03-01 10:00:00', market: '2024-03-02 10:00:00' }, systemId: 1000 + i, systemId64: id64, systemName: name });
  }
  return { st, sy };
}
const strip = s => { const o = JSON.parse(s); return o; };
module.exports = async () => {
  await test('save then reload reproduces every station exactly (format 2, plain)', async () => {
    const { st, sy } = bigStations(60);
    const a = app({ claude: 'ok' }); await a.load(file('stations.json', lines(st)), file('systemsPopulated.json', lines(sy)));
    const before = a.ev('JSON.stringify([...S,...NM].map(s=>({id:s.id,nm:s.nm,sy:s.sy,al:s.al,ty:s.ty,x:s.x,y:s.y,z:s.z,m:Object.fromEntries(Object.entries(s.m).filter(([k])=>!k.startsWith("d.")).sort())})).sort((p,q)=>(p.sy+p.nm<q.sy+q.nm?-1:1)))');
    a.$('svf').value = 'plain'; [...a.w.document.querySelectorAll('button')].find(b => b.textContent === 'Save dataset').click(); await a.sleep(500);
    eq(a.saved.length, 1); eq(a.saved[0].filename, 'edme_dataset.json');
    const text = await a.saved[0].data.text();
    const b = app(); await b.load(file('edme_dataset.json', text)); eq(b.errors, []);
    const after = b.ev('JSON.stringify([...S,...NM].map(s=>({id:s.id,nm:s.nm,sy:s.sy,al:s.al,ty:s.ty,x:s.x,y:s.y,z:s.z,m:Object.fromEntries(Object.entries(s.m).filter(([k])=>!k.startsWith("d.")).sort())})).sort((p,q)=>(p.sy+p.nm<q.sy+q.nm?-1:1)))');
    eq(after, before, 'stations differ after a save/reload round trip');
  });
  await test('compressed saves reload and are valid zip archives, with or without a host download capability', async () => {
    const { st, sy } = bigStations(40);
    for (const [claude, expectName] of [['ok', 'edme_dataset.zip'], [null, 'edme_dataset.zip']]) {
      const a = app({ claude }); await a.load(file('stations.json', lines(st)), file('systemsPopulated.json', lines(sy)));
      const n = a.ev('S.length+NM.length'), sv = [...a.w.document.querySelectorAll('button')].find(b => b.textContent === 'Save dataset'); sv.click(); await a.sleep(800);
      let blob, name;
      if (claude) { blob = a.saved[0].data; name = a.saved[0].filename; } else { blob = a.dl[0]; name = a.dl[1].replace('click:', ''); }
      eq(name, expectName); ok(blob.size > 0);
      checkZip(Buffer.from(await blob.arrayBuffer()));
      const b = app(); await b.load(file('renamed_to_anything.bin', blob)); eq(b.errors, []);
      eq(b.ev('S.length+NM.length'), n, expectName + ' reloads all stations');
    }
  });
  await test('a gzip-compressed dataset (renamed arbitrarily) loads', async () => {
    const { st, sy } = bigStations(15); const a = app({ claude: 'ok' }); await a.load(file('stations.json', lines(st)), file('systemsPopulated.json', lines(sy)));
    const n = a.ev('S.length+NM.length'); a.$('svf').value = 'plain'; a.$('sv').click(); await a.sleep(400);
    const gz = require('zlib').gzipSync(Buffer.from(await a.saved[0].data.text()));
    const b = app(); await b.load(file('whatever.dat', new Blob([gz]))); eq(b.ev('S.length+NM.length'), n); eq(b.errors, []);
  });
  await test('a saved dataset loaded into a session that already has the raw files merges, not duplicates', async () => {
    const { st, sy } = bigStations(20);
    const a = app({ claude: 'ok' }); await a.load(file('stations.json', lines(st)), file('systemsPopulated.json', lines(sy)));
    a.$('svf').value = 'plain'; [...a.w.document.querySelectorAll('button')].find(b => b.textContent === 'Save dataset').click(); await a.sleep(400);
    const n = a.ev('S.length+NM.length'), text = await a.saved[0].data.text();
    await a.load(file('edme_dataset.json', text)); eq(a.ev('S.length+NM.length'), n);
    eq(a.ev('JSON.stringify(S.find(s=>s.id>0).m.source)'), JSON.stringify('stations.json'), 'provenance unchanged');
  });
  await test('stations still waiting for coordinates are saved and resume', async () => {
    const { st, sy } = bigStations(10);
    const a = app({ claude: 'ok' }); await a.load(file('stations.json', lines(st))); const pending = a.ev('pend.length'); ok(pending > 0);
    a.$('svf').value = 'plain'; [...a.w.document.querySelectorAll('button')].find(b => b.textContent === 'Save dataset').click(); await a.sleep(400);
    const b = app(); await b.load(file('edme_dataset.json', await a.saved[0].data.text())); eq(b.ev('pend.length'), pending, 'pending preserved');
    await b.load(file('systemsPopulated.json', lines(sy))); eq(b.ev('pend.length'), 0); eq(b.ev('S.length+NM.length'), pending);
    ok(b.ev('S.every(s=>s.m["sys.date"])'), 'system fields attached after resume');
  });
  await test('size: format 2 is far smaller than one-object-per-station, before and after compression', async () => {
    const { st, sy } = bigStations(1500);
    const a = app({ claude: 'ok' }); await a.load(file('stations.json', lines(st)), file('systemsPopulated.json', lines(sy)));
    const old = a.ev('[...S,...NM].map(s=>JSON.stringify(s)).join(",\\n")').length;      // what the previous version wrote
    a.$('svf').value = 'plain'; [...a.w.document.querySelectorAll('button')].find(b => b.textContent === 'Save dataset').click(); await a.sleep(1500);
    const plain = a.saved[0].data.size;
    a.saved.length = 0; a.$('svf').value = 'z'; [...a.w.document.querySelectorAll('button')].find(b => b.textContent === 'Save dataset').click(); await a.sleep(2500);
    const zip = a.saved[0].data.size;
    console.log(`       stations ${a.ev('S.length+NM.length')}: previous format ${(old / 1e6).toFixed(2)} MB, format 2 ${(plain / 1e6).toFixed(2)} MB (${(100 * plain / old).toFixed(0)}%), zip ${(zip / 1e6).toFixed(2)} MB (${(100 * zip / old).toFixed(0)}%)`);
    ok(plain < old * 0.6, 'format 2 should be under 60% of the previous size'); ok(zip < plain * 0.35, 'zip should be well under a third of plain');
  });
};

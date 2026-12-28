/* 60-persist.js: save and reload the loaded stations without re-parsing the big dumps.
   Format "fspDataset 2" is a JSON array with one element per line:
     header   {"fspDataset":2, keys:[metadata field names], sources:[file names], ...}
     systems  ["S", name, {keyIndex: value}]      system-level (sys.*) fields, stored once per system
     stations ["T", marketId, name, systemIndex, allegiance, type, x, y, z, sourceIndex, {keyIndex: value}, joinKeys?]
   Station fields that equal the system's, and everything derivable (d.* fields, market_id, source,
   sys_name_class), are left out and rebuilt on load; a null value means "absent". Stations still
   waiting for coordinates are saved too (x, y, z null, with their join keys), so nothing is dropped.
   Older saves (one object per station) still load. */
const DS_SKIP = k => k === 'source' || k === 'market_id' || k === 'sys_name_class' || k.startsWith('d.');
let DS = null;   // reader state for the dataset being loaded
function datasetParts() {
  const all = S.concat(NM, pend);
  const keys = [], kix = new Map(), srcs = [], six = new Map(), sysIdx = new Map(), sysList = [];
  const K = k => { let i = kix.get(k); if (i == null) { i = keys.length; keys.push(k); kix.set(k, i); } return i; };
  const SR = v => { let i = six.get(v); if (i == null) { i = srcs.length; srcs.push(v); six.set(v, i); } return i; };
  for (const s of all) {
    if (!sysIdx.has(s.sy)) {
      const o = {}; for (const k in s.m) if (k.startsWith('sys.')) o[k] = s.m[k];
      sysIdx.set(s.sy, sysList.length); sysList.push([s.sy, o]);
    }
  }
  const rows = [];
  for (const s of all) {
    const si = sysIdx.get(s.sy), cm = sysList[si][1], o = {};
    for (const k in s.m) { if (DS_SKIP(k)) continue; if (k.startsWith('sys.') && cm[k] === s.m[k]) continue; o[K(k)] = s.m[k]; }
    for (const k in cm) if (!(k in s.m)) o[K(k)] = null;
    const pending = s.x == null;
    const row = ['T', s.id || 0, s.nm, si, s.al, s.ty, pending ? null : s.x, pending ? null : s.y, pending ? null : s.z, SR(s.m.source || ''), o];
    if (pending) row.push(s.k);
    rows.push(JSON.stringify(row));
  }
  const sysRows = sysList.map(([n, o]) => { const q = {}; for (const k in o) q[K(k)] = o[k]; return JSON.stringify(['S', n, q]); });
  const header = JSON.stringify({ fspDataset: 2, app: 'E:D MarketID Explorer', created: new Date().toISOString(), counts: { located: S.length, noMarketId: NM.length, pending: pend.length }, keys, sources: srcs });
  const lines = [header, ...sysRows, ...rows], parts = ['[\n'];
  for (let i = 0; i < lines.length; i += 2000) parts.push(lines.slice(i, i + 2000).join(',\n') + (i + 2000 < lines.length ? ',\n' : '\n'));
  parts.push(']\n');
  return parts;
}
function dsHeader(o) { DS = { keys: o.keys || [], srcs: o.sources || [], sys: [], names: [] }; }
function dsRow(a) {
  if (!DS) throw new Error('dataset rows before header');
  if (a[0] === 'S') {
    const m = {}; for (const k in a[2]) m[DS.keys[k]] = a[2][k];
    DS.names.push(a[1]); DS.sys.push(m); return;
  }
  const [, id, nm, si, al, ty, x, y, z, sr, mo, join] = a;
  const m = { ...DS.sys[si] };
  for (const k in mo) { const key = DS.keys[k]; if (mo[k] === null) delete m[key]; else m[key] = mo[k]; }
  const sy = DS.names[si], r = { id, nm, sy, al, ty, m, _ds: true };
  if (DS.srcs[sr]) m.source = DS.srcs[sr];
  m.sys_name_class = cls(String(sy));
  if (id) m.market_id = id;
  if (x != null) { r.x = x; r.y = y; r.z = z; if (!dedupe(r)) addS(r); return; }
  if (dedupe(r)) return;
  r.k = join || ['', String(sy).toLowerCase()]; pend.push(r);
  if (r.k[0]) need.add(r.k[0]);
  if (r.k[1]) need.add(r.k[1]);
}
/** Records from saves made before format 2: one object per station. */
function dsRecordV1(o) {
  delete o.v; delete o.k; o._ds = true;
  if (o.id && o.m.market_id == null) o.m.market_id = o.id;
  if (!dedupe(o)) addS(o);
}
/* ---- containers ---- */
const CRCT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crcOfParts(parts) {
  const enc = new TextEncoder(); let c = 0xFFFFFFFF, size = 0;
  for (const p of parts) { const u = typeof p === 'string' ? enc.encode(p) : p; for (let i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ (c >>> 8); size += u.length; }
  return { crc: (c ^ 0xFFFFFFFF) >>> 0, size };
}
const squeeze = (blob, kind) => new Response(blob.stream().pipeThrough(new CompressionStream(kind))).arrayBuffer();
/** A valid one-file .zip (deflate) holding the dataset; readable by any unzip tool and by this tool. */
async function zipOf(parts, name) {
  const { crc, size } = crcOfParts(parts), comp = await squeeze(new Blob(parts), 'deflate-raw');
  const nb = new TextEncoder().encode(name), d = new Date();
  const dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const lfh = new DataView(new ArrayBuffer(30)), cdh = new DataView(new ArrayBuffer(46)), eo = new DataView(new ArrayBuffer(22));
  lfh.setUint32(0, 0x04034b50, true); lfh.setUint16(4, 20, true); lfh.setUint16(6, 0x0800, true); lfh.setUint16(8, 8, true);
  lfh.setUint16(10, tm, true); lfh.setUint16(12, dt, true); lfh.setUint32(14, crc, true); lfh.setUint32(18, comp.byteLength, true); lfh.setUint32(22, size, true); lfh.setUint16(26, nb.length, true);
  cdh.setUint32(0, 0x02014b50, true); cdh.setUint16(4, 20, true); cdh.setUint16(6, 20, true); cdh.setUint16(8, 0x0800, true); cdh.setUint16(10, 8, true);
  cdh.setUint16(12, tm, true); cdh.setUint16(14, dt, true); cdh.setUint32(16, crc, true); cdh.setUint32(20, comp.byteLength, true); cdh.setUint32(24, size, true); cdh.setUint16(28, nb.length, true);
  eo.setUint32(0, 0x06054b50, true); eo.setUint16(8, 1, true); eo.setUint16(10, 1, true); eo.setUint32(12, 46 + nb.length, true); eo.setUint32(16, 30 + nb.length + comp.byteLength, true);
  return new Blob([lfh, nb, comp, cdh, nb, eo], { type: 'application/zip' });
}
const gzipOf = async parts => new Blob([await squeeze(new Blob(parts), 'gzip')], { type: 'application/gzip' });

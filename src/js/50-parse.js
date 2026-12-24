/* 50-parse.js: read records out of EDSM, Spansh, CSV and saved-dataset files.
   JSON is read as a stream: files with one record per line take a fast path (JSON.parse per line);
   anything else falls back to a bracket-matching scanner. Neither needs the whole file in memory. */
/** System addresses can exceed 2^53, where JSON numbers lose their low bits (the mass code): keep those as strings. */
const BIG = /\d{16}/;
const quoteBig = t => !BIG.test(t) ? t : t.replace(/"(id64|systemId64|system_id64|systemAddress|system_address)"\s*:\s*(\d{16,})/g, '"$1":"$2"');
/** One station row from a source. */
function stn(s, c, sn, key, sm) {
  const r = mkRecord(s, c, sn, sm);
  if (!r) return;
  if (r.x != null) { if (!dedupe(r)) addS(r); return; }
  if (dedupe(r)) return;
  const k0 = key != null && key !== '' ? String(key) : (g(s, 'systemId64', 'system_id64') != null ? String(g(s, 'systemId64', 'system_id64')) : '');
  const k1 = r.sy === '?' ? '' : String(r.sy).toLowerCase();
  r.k = [k0, k1];
  pend.push(r);
  if (k0) need.add(k0);
  if (k1) need.add(k1);
}
/** One parsed top-level element of a file: a system row, a station row, or part of a saved dataset. */
function ing(o) {
  if (Array.isArray(o)) return dsRow(o);
  if (o.fspDataset) return dsHeader(o);
  if (o.m && o.al && o.x != null) return dsRecordV1(o);
  const c = o.coords, key = g(o, 'id64', 'systemId64', 'system_id64'), nm = o.name;
  if (c && nm) {
    const a = key != null ? String(key) : '', b = String(nm).toLowerCase();
    const L = bySys.get(b);
    if (L) { const m2 = flat(o, 'sys.'); for (const r of L) { for (const q in m2) if (!(q in r.m)) r.m[q] = m2[q]; if (r.x == null) { r.x = +c.x; r.y = +c.y; r.z = +c.z; } } }
    if ((a && need.has(a)) || need.has(b)) {
      const cc = { x: c.x, y: c.y, z: c.z, _m: flat(o, 'sys.') };
      if (a) sys.set(a, cc);
      sys.set(b, cc);
    }
  }
  if (Array.isArray(o.stations)) {
    const sm = flat(o, 'sys.'); sm['sys.n_stations'] = o.stations.length;
    o.stations.forEach(s => stn(s, c, nm, key, sm));
  } else if (g(o, ...MK) != null || (typeof o.type === 'string' && g(o, ...SN))) stn(o, null, null, null);
}
const splitCSV = l => {
  const o = []; let c = '', q = 0;
  for (const ch of l.replace(/\r$/, '')) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; }
  o.push(c); return o;
};
/** Bracket-matching scanner: calls onEl with each element of the top-level array (or each top-level object). */
function makeScanner(onEl, init) {
  let depth = (init && init.depth) || 0, top = init ? init.top : null, ins = 0, esc = 0, cur = null, bad = 0;
  return {
    feed(ch) {
      let st = cur === null ? -1 : 0;
      for (let i = 0; i < ch.length; i++) {
        const c = ch.charCodeAt(i);
        if (ins) { if (esc) esc = 0; else if (c === 92) esc = 1; else if (c === 34) ins = 0; continue; }
        if (c === 34) { ins = 1; continue; }
        if (c === 123 || c === 91) { if (top === null) top = c === 91; if (depth === (top ? 1 : 0) && cur === null) { st = i; cur = ''; } depth++; }
        else if (c === 125 || c === 93) {
          depth--;
          if (depth === (top ? 1 : 0) && cur !== null) { try { onEl(JSON.parse(quoteBig(cur + ch.slice(st, i + 1)))); } catch (e) { bad++; } cur = null; st = -1; }
        }
      }
      if (cur !== null) cur += ch.slice(st);
    },
    get bad() { return bad; },
  };
}
/** Parse one file into the shared state. P = { cancel, tick(src, count) }. Returns { count, bad }. */
async function parseFile(f, P) {
  const src = await openText(f);
  let count = 0, bad = 0, yieldAt = performance.now();
  const emit = o => { count++; try { ing(o); } catch (e) { bad++; if (bad <= 3) console.warn('record skipped:', e); } };
  const pace = async () => { const t = performance.now(); if (t - yieldAt > 40) { P.tick(src, count); await tick(); yieldAt = performance.now(); } };
  let first = await src.next();
  if (first === null) return { count: 0, bad: 0 };
  first = first.replace(/^\uFEFF/, '');
  const lead = first.trimStart()[0];
  if (lead !== '[' && lead !== '{') {                       // CSV with a header row
    let buf = first, hd = null;
    for (;;) {
      const ls = buf.split('\n'); buf = ls.pop();
      for (const l of ls) {
        if (!l.trim()) continue;
        if (!hd) { hd = splitCSV(l).map(h => h.trim().replace(/\s+/g, '_').toLowerCase()); continue; }
        const v = splitCSV(l), o = {}; hd.forEach((h, i) => o[h] = v[i]); emit(o);
      }
      if (P.cancel) break;
      await pace();
      const nx = await src.next(); if (nx === null) break; buf += nx;
    }
    if (buf.trim() && hd && !P.cancel) { const v = splitCSV(buf), o = {}; hd.forEach((h, i) => o[h] = v[i]); emit(o); }
    if (P.cancel) src.cancel();
    return { count, bad };
  }
  // JSON: gather a few lines to decide whether it is one element per line
  let buf = first;
  while (buf.split('\n', 5).length < 5) { const nx = await src.next(); if (nx === null) break; buf += nx; }
  const parse1 = ln => { const t = ln.trim().replace(/,$/, ''); if (!t || t === '[' || t === ']') return null; try { return JSON.parse(quoteBig(t)); } catch (e) { return undefined; } };
  const probe = buf.split('\n', 4).map(parse1);
  const lines = probe.length > 1 && probe[0] === null && buf.split('\n', 1)[0].trim() === '[' && probe.every(v => v !== undefined) && probe.some(v => v);
  let mode = lines ? 'lines' : 'scan', carry = '';
  const scn = makeScanner(emit, lines ? { depth: 1, top: true } : null);
  const handle = text => {
    if (mode === 'scan') { scn.feed(text); return; }
    const parts = (carry + text).split('\n'); carry = parts.pop();
    for (let i = 0; i < parts.length; i++) {
      const v = parse1(parts[i]);
      if (v === null) continue;
      if (v === undefined) { mode = 'scan'; scn.feed(parts.slice(i).join('\n') + '\n' + carry); carry = ''; return; }
      emit(v);
    }
  };
  // some sources deliver very large chunks: work through them in slices so the page stays responsive
  const feed = async t => { for (let i = 0; i < t.length && !P.cancel; i += 1 << 18) { handle(t.slice(i, i + (1 << 18))); await pace(); } };
  await feed(buf);
  while (!P.cancel) { const nx = await src.next(); if (nx === null) break; await feed(nx); }
  if (mode === 'lines' && carry.trim() && !P.cancel) { const v = parse1(carry); if (v) emit(v); }
  if (P.cancel) src.cancel();
  return { count, bad: bad + scn.bad };
}

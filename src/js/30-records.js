/* 30-records.js: turn one source record into a station record.
   Every scalar field of the source (one nested level deep) is kept in r.m under its own name. */
const SKIP_KEYS = /^(coords|stations|factions|bodies|commodities|outfitting|ships)$/;
function flat(o, p = '') {
  const r = {};
  for (const k in o) {
    const v = o[k];
    if (v == null || SKIP_KEYS.test(k)) continue;
    if (Array.isArray(v)) { if (v.length < 30 && v.every(x => typeof x === 'string')) r[p + k] = v.join('; '); }
    else if (typeof v === 'object') { for (const j in v) { const w = v[j]; if (w != null && typeof w !== 'object') r[p + k + '.' + j] = w; } }
    else r[p + k] = v;
  }
  return r;
}
/** Heuristic class of a system name: procedural sector name, catalogue name, or a named system. */
const cls = n => /sector/i.test(n) || /\b[A-Z]{1,2}-[A-Z] [a-z]\d/.test(n) ? 'procedural'
  : /^(HIP|HD|HR|GJ|LFT|LTT|LHS|Wolf|Ross|BD|CD|CPD|LP|LPM|2MASS|TYC|NLTT|Gliese|\d)/i.test(n) ? 'catalog' : 'named';
/** Station record from one source station s. c = coordinates if the caller knows them,
    sn/sm = the system's name and flattened sys.* fields when the station is nested inside a system row.
    Returns null for stations that are filtered out (allegiance filter, fleet carriers). */
function mkRecord(s, c, sn, sm) {
  const mk = g(s, ...MK);
  const id = Number(mk != null ? mk : MK.some(k => k in s) ? 0 : s.id) || 0;
  const al = String(g(s, 'allegiance') || 'None'), ty = String(g(s, 'type') || '?');
  if ((LA && !al.toLowerCase().includes(LA)) || /carrier/i.test(ty)) return null;
  c = c || s.coords || (s.system_x != null ? { x: s.system_x, y: s.system_y, z: s.system_z } : (g(s, 'x') != null ? s : null));
  const sy = sn || g(s, ...SN) || '?';
  const r = { id, al, ty, nm: s.name || s.stationName || '?', sy,
    m: { ...flat(s), ...sm, sys_name_class: cls(String(sy)), ...(id ? { market_id: id } : {}) } };
  if (c && isFinite(+c.x) && isFinite(+c.y) && isFinite(+c.z)) { r.x = +c.x; r.y = +c.y; r.z = +c.z; }
  return r;
}

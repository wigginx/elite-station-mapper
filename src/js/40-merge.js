/* 40-merge.js: combine records from several sources without duplicating stations.
   Identity: two records are the same station if they share a Market ID. A record with no Market ID
   matches another by system and station name, but only across different source files (or when one
   of them comes from a saved dataset): two rows in one dump with the same system and name are kept
   apart and logged, because they might be different stations. The record that arrived first keeps
   its name, allegiance, type and position; the other contributes every field the first lacks, and
   disagreements on allegiance or type are kept in alt_allegiance / alt_type. */
const byId = new Map(), byName = new Map(), bySys = new Map();
const DUP = { id: 0, name: 0, up: 0, conf: 0, same: 0 };
const MLOG = [];          // up to 500 merge decisions, shown by the Merge details button
const LOADED = new Set(); // name|size|modified of files already loaded this session
const nk = r => (r.sy + '|' + r.nm).toLowerCase();
const srcOf = r => String(r.m.source || '').split(' + ').filter(Boolean);
function logMerge(kind, e, r) {
  if (MLOG.length < 500) MLOG.push({ kind, sy: e.sy, nm: e.nm, eid: e.id, rid: r.id, esrc: e.m.source, rsrc: r.m.source });
}
function addS(r) { (r.id ? S : NM).push(r); }
function register(r, n) {
  if (r.id) byId.set(r.id, r);
  if (!byName.has(n)) byName.set(n, r);
  const sk = String(r.sy).toLowerCase();
  if (!bySys.has(sk)) bySys.set(sk, []);
  bySys.get(sk).push(r);
}
/** Merge r into an existing record if it is the same station. Returns true if it was merged away. */
function dedupe(r) {
  r.m = r.m || {};
  if (!r.m.source) r.m.source = SRC;
  const n = nk(r);
  let e = r.id ? byId.get(r.id) : null, how = 'id';
  if (!e) {
    const q = byName.get(n);
    if (q && (!q.id || !r.id)) {
      const otherFile = !srcOf(r).some(s => srcOf(q).includes(s));
      if (otherFile || r._ds || q._ds) {
        e = q; how = 'name';
        if (r.id && !q.id) {   // the earlier record had no Market ID: it gains this one
          const i = NM.indexOf(q);
          if (i >= 0) { NM.splice(i, 1); S.push(q); }
          q.id = r.id; q.m.market_id = r.id; byId.set(r.id, q); DUP.up++;
        }
      } else { DUP.same++; logMerge('kept separate: same file, same system and name', q, r); }
    }
  }
  if (!e) { register(r, n); return false; }
  DUP[how]++;
  logMerge(how === 'id' ? 'merged by Market ID' : 'merged by system and name', e, r);
  for (const k in r.m) if (!(k in e.m)) e.m[k] = r.m[k];
  if (r.m.source && !String(e.m.source).includes(r.m.source)) e.m.source += ' + ' + r.m.source;
  if (r.al !== e.al && !e.m.alt_allegiance) { e.m.alt_allegiance = r.al; DUP.conf++; }
  if (r.ty !== e.ty && !e.m.alt_type) { e.m.alt_type = r.ty; DUP.conf++; }
  if (e.x == null && r.x != null) { e.x = r.x; e.y = r.y; e.z = r.z; }
  return true;
}
/** Give pending stations coordinates (and system fields) from the system rows seen so far. */
function resolve() {
  const keep = [];
  for (const r of pend) {
    const c = sys.get(r.k[0]) || sys.get(r.k[1]);
    if (r.x != null) { if (c) for (const q in c._m) if (!(q in r.m)) r.m[q] = c._m[q]; addS(r); continue; }
    if (c) { r.x = +c.x; r.y = +c.y; r.z = +c.z; for (const q in c._m) if (!(q in r.m)) r.m[q] = c._m[q]; addS(r); }
    else keep.push(r);
  }
  pend.length = 0;
  for (const r of keep) pend.push(r);
}
/** One-line summary of what merging did. */
const dupNote = () => {
  const t = DUP.id + DUP.name;
  const parts = [];
  if (t) parts.push(`${t} duplicate${t > 1 ? 's' : ''} merged (${DUP.id} by Market ID, ${DUP.name} by system and name${DUP.up ? `, ${DUP.up} gained a Market ID` : ''}${DUP.conf ? `; ${DUP.conf} allegiance/type disagreements kept in alt_* fields` : ''})`);
  if (DUP.same) parts.push(`${DUP.same} same-file name coincidence${DUP.same > 1 ? 's' : ''} kept separate`);
  return parts.length ? ' \u00b7 ' + parts.join(' \u00b7 ') : '';
};

/* 78-share.js: view codes. A code captures the settings and view (not the data) as a short text string,
   "fsp1." + base64url(deflate(JSON)), so findings can be exchanged by pasting a code or opening a link
   ending in #v=<code>. Applying a code works with whatever data is loaded; whatever cannot be applied
   yet (no data, missing field) is listed, and the rest waits for the next load. */
const VC_TEXT = ['dg', 'lo', 'hi', 'ml', 'mh', 'mm', 'mr', 'bg', 'bs', 'mn', 'ps', 'gr', 'ge', 'pcx', 'pcy', 'pcz', 'blo', 'bw', 'bp', 'alx'];
const VC_SEL = ['ly', 'cm', 'pk', 'pp', 'pc0'];                          // options exist from the start
const VC_DYN = ['cf', 'px0', 'px1', 'px2', 'py0', 'py1', 'py2', 'yk', 'pa', 'pr'];   // options depend on the loaded data
const VC_CHK = ['sn', 'sg', 'gs', 'lm', 'le', 'lg', 'pm'];
let PENDING_VIEW = null;
/* ---- encoding ---- */
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function encodeView(v) {
  const json = JSON.stringify(v);
  if (typeof CompressionStream !== 'undefined') return 'fsp1.' + b64u(new Uint8Array(await squeeze(new Blob([json]), 'deflate-raw')));
  return 'fsp0.' + b64u(new TextEncoder().encode(json));
}
/** Accepts a bare code, a link containing #v=code, or a code wrapped over several lines. */
async function decodeView(text) {
  const m = String(text).replace(/\s+/g, '').match(/fsp([01])\.([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('no view code found');
  const raw = unb64u(m[2]);
  const json = m[1] === '1' ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(raw);
  const v = JSON.parse(json);
  if (!v || v.v !== 1) throw new Error('unsupported view version');
  return v;
}
/* ---- capture ---- */
const num = x => +(+x).toPrecision(7);
function captureView(note) {
  const c = {};
  for (const id of VC_TEXT.concat(VC_SEL, VC_DYN)) c[id] = $(id).value;
  for (const id of VC_CHK) c[id] = $(id).checked ? 1 : 0;
  const unticked = box => [...box.querySelectorAll('label')].filter(l => !l.querySelector('input').checked).map(l => l.textContent.trim());
  const srcs = new Set(); for (const s of S) { if (srcs.size > 8) break; for (const x of String(s.m.source || '').split(' + ')) if (x) srcs.add(x); }
  return {
    v: 1, note: note || '', created: new Date().toISOString(),
    meta: { n: S.length + NM.length, src: [...srcs].slice(0, 8) },
    c,
    ex: { al: unticked($('ca')), ty: unticked($('ct')) },
    fl: FL.filter(f => f.t !== 'mask').map(f => f.t === 'cat' ? { k: f.k, t: f.t, ex: unticked(f.row) } : { k: f.k, t: f.t, v: [...f.row.querySelectorAll('input')].map(i => i.value) }),
    def: DEFS.slice(),
    cam: { a: num(Y.a), b: num(Y.b), sc: num(Y.sc), cx: num(Y.cx), cy: num(Y.cy), cz: num(Y.cz), g: Y.g ? Y.g.map(num) : null },
    pl: { on: PL.on, z: num(PL.z), ox: num(PL.ox), oy: num(PL.oy) },
    sel: SEL ? { k: SEL.k, sy: SEL.sy, nm: SEL.nm } : null,
    gc: GC ? ['g0', 'g1', 'g2'].map(i => $(i).value) : null,
  };
}
/* ---- apply ---- */
function setControl(id, val, notes) {
  const e = $(id); if (!e || val === undefined) return false;
  if (e.type === 'checkbox') { e.checked = !!val; return true; }
  if (e.tagName === 'SELECT') { if ([...e.options].some(o => o.value === val)) { e.value = val; return true; } notes.push(`${id}: "${val}" is not available with the data loaded here`); return false; }
  e.value = val; return true;
}
function applyStatic(v, notes) {
  for (const id of VC_TEXT.concat(VC_SEL)) setControl(id, v.c[id], notes);
  for (const id of VC_CHK) setControl(id, v.c[id], notes);
  if (v.gc) { v.gc.forEach((x, i) => { $('g' + i).value = x; }); GC = true; gcus(); }
  Object.assign(Y, v.cam); Y.g = v.cam.g;
  PL.z = v.pl.z; PL.ox = v.pl.ox || 0; PL.oy = v.pl.oy || 0;
}
async function applyData(v, notes) {
  for (const d of v.def || []) {                                   // derived fields first: lists and filters may refer to them
    const name = d.kind === 'bits' ? `d.bits_${d.lo}_${d.lo + d.w - 1}` : null;
    if (d.kind === 'bits') { if (!S[0] || S[0].m[name] === undefined) bitField(d.lo, d.w); }
    else if (d.kind === 'pair') makePairField(d.a, d.op, d.b, d.n);
    await tick();
  }
  for (const id of VC_DYN) setControl(id, v.c[id], notes);
  const wasOn = PL.on; polarOn(true); setControl('pa', v.c.pa, notes); setControl('pr', v.c.pr, notes); if (!v.pl.on) polarOn(false); else if (!wasOn) polarOn(true);
  // allegiance and type lists: switch off what the sender had off
  for (const [box, set, list] of [[$('ca'), on.al, v.ex.al], [$('ct'), on.ty, v.ex.ty]])
    box.querySelectorAll('label').forEach(l => { const i = l.querySelector('input'), val = l.textContent.trim(); if (list.includes(val)) { i.checked = false; set.delete(val); } });
  // metadata filters: replace the current ones
  for (const f of FL.slice()) f.row && f.row.remove(); FL = FL.filter(f => f.t === 'mask');
  for (const s of v.fl || []) {
    if (!FD[s.k] || FD[s.k] !== s.t) { notes.push(`filter on "${s.k}" skipped: that field is not in the data loaded here`); continue; }
    const f = buildFilter(s.k);
    if (s.t === 'cat') f.row.querySelectorAll('label').forEach(l => { const i = l.querySelector('input'), val = l.textContent.trim(); if (s.ex.includes(val)) { i.checked = false; f.set.delete(val); } });
    else f.row.querySelectorAll('input').forEach((i, n) => { i.value = s.v[n] || ''; i.oninput(); });
  }
  if (v.c.alx) applyAliases();
  applyBitPattern();
  bands(); update();
  if (v.sel && S.concat(NM).some(s => v.sel.k ? skey(s) === v.sel.k : s.sy === v.sel.sy)) setSel(v.sel); else if (v.sel) notes.push('the selected station is not in the data loaded here');
  polarOn(PL.on);
}
/** Apply a decoded view now, or keep it for the next data load if nothing is loaded yet. */
async function applyView(v) {
  const notes = [];
  applyStatic(v, notes);
  const haveData = S.length + NM.length > 0;
  if (haveData) { PENDING_VIEW = null; await applyData(v, notes); }
  else { PENDING_VIEW = v; notes.push('No data is loaded yet: the filters, plots and selection will apply when you load the data.'); }
  draw(); prof(); pcomp();
  const mine = S.length + NM.length;
  if (haveData && v.meta && v.meta.n && Math.abs(v.meta.n - mine) > 0)
    notes.push(`The sender had ${v.meta.n.toLocaleString('en-US')} stations loaded${v.meta.src.length ? ' (from ' + v.meta.src.join(', ') + ')' : ''}; you have ${mine.toLocaleString('en-US')}. Results may differ.`);
  return notes;
}
async function applyCode(text) {
  const out = $('shm');
  try {
    const v = await decodeView(text), notes = await applyView(v);
    out.innerHTML = `<b>View applied.</b>${v.note ? ' Note from the sender: <i>' + hx(v.note) + '</i>' : ''}` + (notes.length ? '<ul>' + notes.map(n => `<li>${hx(n)}</li>`).join('') + '</ul>' : '');
    return true;
  } catch (e) { out.textContent = 'Could not apply that code: ' + e.message; return false; }
}
/* ---- dialog ---- */
let shTimer = 0;
async function refreshCode() {
  const code = await encodeView(captureView($('shn').value.trim()));
  $('shc').value = code; $('shs').textContent = `${code.length} characters`;
}
const viewLink = () => location.origin + location.pathname + '#v=' + $('shc').value;
async function copyText(t, label) {
  try { await navigator.clipboard.writeText(t); $('shs').textContent = label + ' copied'; }
  catch (e) { $('shc').select(); $('shs').textContent = 'Press Ctrl+C to copy the selected text'; }
}
async function openShare() { $('shd').showModal(); $('shm').textContent = ''; await refreshCode(); }

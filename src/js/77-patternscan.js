/* 77-patternscan.js: automatic search for relationships between Market ID properties and everything else.
   Method: inside each block of Market IDs (blocks matter because IDs from different eras differ in
   everything), every column is cut into up to 16 quantile bins (or its own values if it has 16 or fewer),
   and each pair (Market ID side x other side) gets a chi-square test of independence with Cramer's V and a
   rank-style correlation r for direction. Chi-square is turned into a z score (Wilson-Hilferty), and the
   per-block z scores are combined (Stouffer) into one Z per pair. Stations of one system share their
   system-level values, so by default one station per system (the lowest Market ID) is used. */
const PS = { cancel: false, running: false, rows: [] };
const fN = v => Math.round(v).toLocaleString('en-US');
function psBandSize() { return +$('bg').value || +($('bg').placeholder.split(': ')[1]) || 1e6; }
/** True when a Market ID range is filled in: the scan then treats it as the one block. */
const psRanged = () => $('ml').value !== '' || $('mh').value !== '';
/** Columns derived from the Market ID itself. */
function psIdColumns(max) {
  const nb = Math.floor(Math.log2(max)) + 1, cols = [];
  for (let b = 0; b < nb; b++) cols.push({ name: `Market ID bit ${b}`, kind: 'bit', bit: b, get: s => Math.floor(s.id / 2 ** b) % 2 });
  cols.push({ name: 'Market ID (position inside the block)', kind: 'mk', get: s => s.id });
  cols.push({ name: `FSP ID (${N} digits)`, kind: 'fsp', get: s => s.id % M });
  for (const k of [3, 6, 9, 12]) cols.push({ name: `Market ID mod ${2 ** k}`, kind: 'mod', k, get: s => s.id % 2 ** k });
  for (const key of ['d.id_trailing_zeros', 'd.id_popcount', 'd.market_offset_in_system', 'd.market_gap']) cols.push({ name: key, kind: 'm', key, get: s => +s.m[key] });
  return cols;
}
/** Position and system columns: coordinates, then derived and metadata numeric/date fields with enough coverage. */
function psOtherColumns(sample) {
  const cols = [['X', 'x', s => s.x], ['Y', 'y', s => s.y], ['Z', 'z', s => s.z], ['distance from Sol', 'r', s => Math.hypot(s.x, s.y, s.z)], ['azimuth about Sol', 'az', s => pv(s, 'az')]]
    .map(([name, key, get]) => ({ name, kind: 'pv', key, get }));
  const skip = k => /^d\.(market_|id_|bits_)/.test(k) || k === 'market_id' || k === 'marketId' || /^d\..* mod /.test(k) || /^(x|y|z|system_[xyz]|coords\.[xyz])$/.test(k);   // source coordinates duplicate X, Y, Z
  const cand = Object.keys(FD).filter(k => (FD[k] === 'num' || FD[k] === 'dt') && !skip(k)).map(k => {
    let ok = 0; for (const s of sample) if (isFinite(mv(s, k))) ok++;
    return { k, cov: ok / sample.length };
  }).filter(c => c.cov >= .5).sort((a, b) => (b.k.startsWith('d.') - a.k.startsWith('d.')) || b.cov - a.cov).slice(0, 60);
  for (const c of cand) cols.push({ name: c.k, kind: 'm', key: c.k, get: s => mv(s, c.k) });
  return cols;
}
/** Quantile bins (or the column's own values if it has 16 or fewer). 255 marks a missing value. */
function psBin(vals, nbMax) {
  const n = vals.length, tmp = new Float64Array(n); let valid = 0;
  for (let i = 0; i < n; i++) { const v = vals[i]; if (v === v && isFinite(v)) tmp[valid++] = v; }
  if (valid < 30) return null;
  const srt = tmp.subarray(0, valid).slice().sort();
  let uniq = 1; for (let i = 1; i < valid; i++) if (srt[i] !== srt[i - 1]) uniq++;
  if (uniq < 2) return null;
  const bins = new Uint8Array(n).fill(255);
  if (uniq <= 16) {
    const dv = []; for (let i = 0; i < valid; i++) if (i === 0 || srt[i] !== srt[i - 1]) dv.push(srt[i]);
    const map = new Map(dv.map((v, i) => [v, i]));
    for (let i = 0; i < n; i++) { const v = vals[i]; if (v === v && isFinite(v)) bins[i] = map.get(v); }
    return { bins, nb: dv.length };
  }
  const T = [...new Set(Array.from({ length: nbMax - 1 }, (_, k) => srt[Math.floor((k + 1) * valid / nbMax)]))];
  for (let i = 0; i < n; i++) {
    const v = vals[i]; if (!(v === v && isFinite(v))) continue;
    let lo = 0, hi = T.length; while (lo < hi) { const m = (lo + hi) >> 1; if (v < T[m]) hi = m; else lo = m + 1; }
    bins[i] = lo;
  }
  return { bins, nb: T.length + 1 };
}
const whZ = (chi, df) => ((chi / df) ** (1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
/** Statistics of one pair inside one block, or null if there is too little to test. */
function psPair(A, B, counts) {
  const ba = A.nb, bb = B.nb, a = A.bins, b = B.bins, n = a.length; counts.fill(0, 0, ba * bb);
  let nn = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let i = 0; i < n; i++) { const x = a[i], y = b[i]; if (x === 255 || y === 255) continue; counts[x * bb + y]++; nn++; sa += x; sb += y; saa += x * x; sbb += y * y; sab += x * y; }
  if (nn < 30) return null;
  const row = new Float64Array(ba), col = new Float64Array(bb);
  for (let i = 0; i < ba; i++) for (let j = 0; j < bb; j++) { const c = counts[i * bb + j]; row[i] += c; col[j] += c; }
  const nr = row.filter(v => v > 0).length, nc = col.filter(v => v > 0).length;
  if (nr < 2 || nc < 2 || nn / (nr * nc) < 3) return null;
  let chi = 0; for (let i = 0; i < ba; i++) if (row[i]) for (let j = 0; j < bb; j++) if (col[j]) { const e = row[i] * col[j] / nn, d = counts[i * bb + j] - e; chi += d * d / e; }
  const df = (nr - 1) * (nc - 1), den = Math.sqrt((nn * saa - sa * sa) * (nn * sbb - sb * sb));
  return { z: whZ(chi, df), V: Math.sqrt(chi / (nn * Math.min(nr - 1, nc - 1))), r: den ? (nn * sab - sa * sb) / den : 0, n: nn };
}
/** The scan. opt: { mode: 'band'|'all', minN, maxN, onePer }. onTick(text) reports progress. */
/** What a scan would test with the current filters and options. */
function psOpts() { return { mode: $('psmode').value, minN: Math.max(30, +$('psmin').value || 100), maxN: Math.max(1000, +$('psmax').value || 60000), onePer: $('psone').checked }; }
function psPlan(opt) {
  const total = F.filter(s => s.id), systems = new Set(total.map(s => s.sy)).size; let st = total;
  if (opt.onePer) { st = total.slice().sort((a, b) => a.id - b.id); const seen = new Set(); st = st.filter(s => seen.has(s.sy) ? false : (seen.add(s.sy), true)); }
  const Bsz = psBandSize(), groups = new Map();
  for (const s of st) { const k = opt.mode === 'all' ? 0 : Math.floor(s.id / Bsz); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
  const qualifying = [...groups.entries()].filter(([, a]) => a.length >= opt.minN);
  const blocks = qualifying.sort((a, b) => b[1].length - a[1].length).slice(0, 40).sort((a, b) => a[0] - b[0]);
  const largest = Math.max(0, ...[...groups.values()].map(a => a.length));
  return { total: total.length, systems, st, groups: groups.size, blocks, qualifying: qualifying.length, largest, Bsz };
}
/** Plain-language account of a plan, and whether it can run. */
function psDescribe(opt, p) {
  const rng = psRanged() ? ` in your Market ID range ${$('ml').value || 'min'}\u2013${$('mh').value || 'max'}` : '';
  if (!p.total) return { ok: false, text: 'No stations with a Market ID are shown. Load data or widen the filters.' };
  const kept = opt.onePer ? `${fN(p.st.length)} stations (one per system, from ${fN(p.total)} shown${rng})` : `${fN(p.st.length)} stations${rng}`;
  if (!p.blocks.length) {
    const hint = opt.mode === 'all' ? `Lower the smallest block (down to 30)${opt.onePer && p.total > p.st.length ? `, or untick "one station per system" to count all ${fN(p.total)}` : ''}, or widen the Market ID range.` : `The largest band has ${fN(p.largest)}. Lower the smallest block (down to 30), raise Band size in the left panel, or choose "everything shown, as one block".`;
    return { ok: false, text: `Not enough stations to test: ${kept}${opt.mode === 'all' ? '' : ' in ' + fN(p.groups) + ' band' + (p.groups > 1 ? 's' : '')}, and no block has the ${fN(opt.minN)} required. ${hint}` };
  }
  if (opt.mode === 'all') return { ok: true, weak: p.st.length < 100, text: `Will test ${kept} as one block.${p.st.length < 100 ? ' This is a small sample: only strong relationships will show.' : ''}` };
  return { ok: true, text: `Will test ${p.blocks.length} of ${p.groups} bands (width ${fN(p.Bsz)}; ${kept} in all); the largest has ${fN(p.largest)} stations.${p.qualifying < p.groups ? ` ${p.groups - p.qualifying} smaller bands are skipped.` : ''}` };
}
function psPreview() { const d = psDescribe(psOpts(), psPlan(psOpts())); const el = $('pspre'); el.textContent = d.text; el.classList.toggle('warn', !d.ok || !!d.weak); }
/** Open the dialog with a sensible starting choice: a Market ID range the user set is the block. */
function psOpen() { $('psmode').value = psRanged() ? 'all' : 'band'; psPreview(); $('psd').showModal(); }
/** The scan. opt: { mode: 'all'|'band', minN, maxN, onePer }. onTick(text) reports progress. */
async function patternScan(opt, onTick) {
  const plan = psPlan(opt), d = psDescribe(opt, plan); if (!d.ok) throw new Error(d.text);
  const st = plan.st, Bsz = plan.Bsz, blocks = plan.blocks;
  let max = 0; for (const s of st) if (s.id > max) max = s.id;
  const idc = psIdColumns(max), oc = psOtherColumns(st.slice(0, 3000));
  const acc = new Map(), counts = new Int32Array(256); let last = performance.now(), pairs = 0;
  for (let bi = 0; bi < blocks.length; bi++) {
    const [k, all] = blocks[bi], stride = Math.ceil(all.length / opt.maxN), s0 = stride > 1 ? all.filter((_, i) => i % stride === 0) : all, n = s0.length, nbMax = Math.max(2, Math.min(16, Math.floor(Math.sqrt(n / 5))));
    const label = opt.mode === 'all' ? (psRanged() ? `your range ${$('ml').value || 'min'}\u2013${$('mh').value || 'max'}` : 'all shown') : `${fN(k * Bsz)}\u2013${fN((k + 1) * Bsz - 1)}`;
    const bin = cols => cols.map(c => { const v = new Float64Array(n); for (let i = 0; i < n; i++) v[i] = c.get(s0[i]); return psBin(v, nbMax); });
    onTick(`Block ${bi + 1} of ${blocks.length} (${fN(n)} stations): preparing columns\u2026`); await tick();
    const IB = bin(idc), OB = bin(oc);
    for (let i = 0; i < idc.length; i++) {
      if (!IB[i]) continue;
      for (let j = 0; j < oc.length; j++) {
        if (!OB[j] || PS.cancel) continue;
        const r = psPair(IB[i], OB[j], counts); if (!r) continue;
        const key = i + '|' + j; let e = acc.get(key); if (!e) acc.set(key, e = { i, j, zs: [], Vs: [], rs: [], blk: [] });
        e.zs.push(r.z); e.Vs.push(r.V); e.rs.push(r.r); e.blk.push([label, k, r.z, r.V]); pairs++;
      }
      if (performance.now() - last > 60) { onTick(`Block ${bi + 1} of ${blocks.length} (${fN(n)} stations): ${idc[i].name}\u2026`); await tick(); last = performance.now(); }
      if (PS.cancel) break;
    }
    if (PS.cancel) break;
  }
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const rows = [...acc.values()].map(e => {
    const k = e.zs.length, Z = e.zs.reduce((a, b) => a + b, 0) / Math.sqrt(k), pos = e.rs.filter(v => v > 0).length, best = e.blk.reduce((a, b) => b[2] > a[2] ? b : a);
    return { a: idc[e.i], b: oc[e.j], Z, k, strong: e.zs.filter(z => z > 3).length, V: med(e.Vs), r: med(e.rs), agree: Math.max(pos, k - pos) / k, best };
  }).sort((a, b) => b.Z - a.Z);
  return { rows, nPairs: acc.size, blocks: blocks.length, stations: st.length, cancelled: PS.cancel, chance: Math.sqrt(2 * Math.log(Math.max(2, acc.size))) };
}
/* ---- dialog ---- */
/** Best rows first, at most `per` for each Market ID column so one strong signal does not fill the list. */
function psTop(rows, per, max) { const cnt = new Map(), out = []; for (const r of rows) { const c = cnt.get(r.a.name) || 0; if (c >= per) continue; cnt.set(r.a.name, c + 1); out.push(r); if (out.length >= max) break; } return out; }
/** Plain-language reading of a pair's evidence, relative to what noise alone reaches for this many pairs. */
const psVerdict = ratio => ratio < 1 ? ['within noise', 'v0'] : ratio < 1.5 ? ['weak', 'v1'] : ratio < 2.5 ? ['clear', 'v2'] : ['strong', 'v3'];
const psDirection = r => r >= .15 ? '\u2191 rise together' : r <= -.15 ? '\u2193 opposite' : 'not a simple trend';
function psRender(res) {
  const bits = psTop(res.rows.filter(r => r.a.kind === 'bit'), 3, 30), rest = psTop(res.rows.filter(r => r.a.kind !== 'bit'), 3, 30);
  PS.rows = [...bits, ...rest];
  const table = (rows, at) => `<table><tr><th>#</th><th>Market ID side</th><th>other field</th><th title='How far above chance, in units of the strongest pair that noise alone typically gives (1.0)'>Strength</th><th>Verdict</th><th title='How many Market ID blocks show the relationship on their own'>Blocks</th><th title='How tight the relationship is: 0 = none, 1 = perfect'>Effect size</th><th>Direction</th><th>Best block</th></tr>${rows.map((r, i) => {
    const ratio = r.Z / res.chance, v = psVerdict(ratio);
    return `<tr data-i=${at + i}><td>${i + 1}</td><td style='text-align:left'>${hx(r.a.name)}</td><td style='text-align:left'>${hx(r.b.name)}</td><td title='${r.Z.toFixed(1)} standard deviations above chance (a Z score)'>${ratio.toFixed(1)}</td><td class=${v[1]}>${v[0]}</td><td>${r.strong} of ${r.k}</td><td>${r.V.toFixed(2)}</td><td title='rank correlation ${r.r.toFixed(2)}'>${psDirection(r.r)}${r.agree < .75 && r.k > 1 ? ' (varies by block)' : ''}</td><td style='text-align:left'><a data-blk='${hx(r.best[1])}'>${hx(r.best[0])}</a></td></tr>`;
  }).join('')}</table>`;
  $('psres').innerHTML = `<p class=m>${res.cancelled ? 'Cancelled. ' : ''}${fN(res.nPairs)} pairs tested over ${res.blocks} block${res.blocks > 1 ? 's' : ''} (${fN(res.stations)} stations).</p>
  <p class=m><b>How to read this.</b> Each row pairs a property of the Market ID with another field. <b>Strength</b> compares the pair with what pure chance produces: with this many pairs tested, noise alone typically gives a best pair of about 1.0, so anything near or below 1.0 is not evidence. <b>Verdict</b> puts the strength in words. <b>Blocks</b> counts the Market ID blocks that show the relationship by themselves, which is the best sign it is real. <b>Effect size</b> says how tight it is, and <b>Direction</b> whether the two rise together. Click a row to plot the pair, or a block range to filter to it. Only three rows are shown for each Market ID property.</p>
  <details class=m><summary>How the numbers are made</summary><p>Inside each block, each field is cut into up to 16 groups of equal size, and a chi-square test of independence is run on each pair. Each block's result becomes a Z score (standard deviations above chance) and the blocks are combined (Stouffer). Strength = combined Z divided by &radic;(2 ln pairs), the size of the largest Z that noise typically reaches among that many pairs (about ${res.chance.toFixed(1)} here). Effect size is Cram\u00e9r's V and Direction the rank correlation of the groups.</p></details>
  <h4>Single bits</h4>${bits.length ? table(bits, 0) : '<p class=m>none</p>'}<h4>Other Market ID properties (low digits, mod 2^k, offset inside the system, \u2026)</h4>${rest.length ? table(rest, bits.length) : '<p class=m>none</p>'}`;
}
async function psRun() {
  if (PS.running) return;
  if (!F.length) { $('psstat').textContent = 'Load data first.'; return; }
  PS.running = true; PS.cancel = false; $('psrun').disabled = true; $('psres').innerHTML = '';
  const t0 = performance.now(), opt = psOpts();
  try { const res = await patternScan(opt, t => { $('psstat').textContent = t; }); psRender(res); $('psstat').textContent = `Done in ${((performance.now() - t0) / 1000).toFixed(1)} s.`; }
  catch (e) { $('psstat').textContent = 'Scan failed: ' + e.message; }
  PS.running = false; $('psrun').disabled = false;
}
/** Plot a result: the other field on x, the Market ID property on y. */
function psPlot(r) {
  const c = r.a, idKey = c.kind === 'bit' ? bitField(c.bit, 1) : c.kind === 'mk' ? 'mk' : c.kind === 'fsp' ? 'fsp' : c.kind === 'mod' ? makePairField('mk', 'mod', '#', 2 ** c.k) : 'm:' + c.key;
  const o = r.b, xKey = o.kind === 'pv' ? o.key : 'm:' + o.key;
  pc[0].s.value = xKey; pc[0].ys.value = idKey; prof();
}
function psClick(e) {
  const blk = e.target.closest('[data-blk]'), row = e.target.closest('tr[data-i]');
  if (blk) { const k = +blk.dataset.blk, B = psBandSize(); if ($('psmode').value === 'band') { $('ml').value = k * B; $('mh').value = (k + 1) * B - 1; update(); $('psstat').textContent = 'Filtered to that block.'; } return; }
  if (row) { psPlot(PS.rows[+row.dataset.i]); $('psstat').textContent = 'Plotted in the first lower plot.'; }
}

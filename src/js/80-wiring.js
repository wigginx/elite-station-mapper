/* 80-wiring.js: finds the elements defined in template.html and binds events to the module functions.
   No markup is created here. Order matters only where a later binding replaces an earlier one. */
const c3 = $('c3'), tb = $('tb'), g3 = $('g3'), dc = $('dc'), sv = $('sv'), bl = $('bl'), hb = $('hb'),
  dlg = $('help'), ad = $('ad'), pbt = $('pbt'), mlb = $('mlb'), svf = $('svf');
/** The three lower plots: x selector, y selector and canvas. */
const pc = [0, 1, 2].map(i => ({ s: $('px' + i), ys: $('py' + i), c: $('pcv' + i) }));
pc.forEach(o => Object.defineProperty(o.c, '_ym', { get: () => o.ys.value }));

/* ---- filter and display controls ---- */
const FILTER_IDS = ['dg', 'lo', 'hi', 'ml', 'mh', 'mm', 'mr'];   // typing or stepping refilters after a pause, or on Enter
for (const id of FILTER_IDS) {
  $(id).addEventListener('input', () => later('filter', update));
  $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { later('filter', update, 0); } });
}
for (const id of ['ly', 'cm', 'cf']) $(id).addEventListener('input', () => { draw(); if (id !== 'ly') prof(); });
/* Bin size and minimum only act on the bin layers, so changing one while viewing Points switches to a bin layer. */
for (const id of ['bs', 'mn']) $(id).addEventListener('input', () => later(id, () => { if ($('ly').value === 'pt') $('ly').value = 'mean'; draw(); }, 250));
$('ps').addEventListener('input', () => later('ps', () => { draw(); prof(); }, 250));
$('ff').onchange = addFieldFilter;
$('bd').onchange = e => { const [lo, hi] = (e.target.value || ',').split(','); $('ml').value = lo || ''; $('mh').value = hi || ''; update(); };
$('bg').oninput = () => later('bg', bands);
$('sn').onchange = draw;
$('sg').onchange = draw;
$('cf').addEventListener('change', () => { CFV = $('cf').value; });

/* ---- 3D view ---- */
c3.onpointerdown = e => { const pan = e.shiftKey || e.button > 0; if (!pan) anchor(); dr = [e.clientX, e.clientY, pan, e.clientX, e.clientY]; c3.setPointerCapture(e.pointerId); c3.style.cursor = 'grabbing'; };
c3.onpointerup = e => { const click = dr && Math.hypot(e.clientX - dr[3], e.clientY - dr[4]) < 4; dr = null; c3.style.cursor = 'grab'; if (click) pick(e); draw(); };
c3.onpointermove = dragView;
c3.oncontextmenu = e => e.preventDefault();
c3.addEventListener('wheel', e => { e.preventDefault(); Y.sc = Math.max(1e-5, Math.min(1e4, Y.sc * Math.exp(-e.deltaY * .0012))); draw(); }, { passive: false });
c3.ondblclick = $('rv').onclick = $('fb').onclick = () => { fit(); draw(); };
tb.querySelectorAll('button[data-v]').forEach(b => {
  b.onclick = () => { [Y.a, Y.b] = b.dataset.v.split(',').map(Number); draw(); };
  b.addEventListener('click', () => polarOn(false));
});
$('gi').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { GI = i; draw(); }; i.src = r.result; }; r.readAsDataURL(f); };
$('gs').onchange = draw;
$('ge').oninput = () => later('ge', draw);
$('gr').oninput = () => later('gr', () => { draw(); pcomp(); }, 300);
addEventListener('resize', () => { rs(); fit(); draw(); prof(); });
new ResizeObserver(() => { rs(); draw(); prof(); }).observe(c3);
new ResizeObserver(() => { rs(); draw(); prof(); }).observe(g3);

/* ---- lower plots ---- */
pc.forEach(o => { o.s.oninput = prof; o.ys.oninput = prof; o.c.onpointermove = e => { const L = near(o.c, e, 6); if (L.length) $('rd').textContent = desc(L[0]) + (L.length > 1 ? ` (+${L.length - 1} overlapping)` : ''); }; o.c.onclick = e => { const L = near(o.c, e, 8); setSel(L.length ? selOf(L[0]) : null); balloon(e, L); }; });
$('yk').onchange = () => { pc.forEach(o => { o.ys.value = $('yk').value; }); prof(); };
['lm', 'le', 'lg'].forEach(i => $(i).onchange = pcomp);
$('pk').onchange = prof;

/* ---- colours ---- */
['g0', 'g1', 'g2'].forEach(i => { $(i).oninput = () => { GC = true; gcus(); draw(); clearTimeout(PT); PT = setTimeout(prof, 250); }; });
$('gz').onclick = () => { GC = false; try { localStorage.removeItem('edme.gradient'); } catch (e) { /* storage unavailable */ } gdef(); draw(); prof(); };
{ let saved = null; try { saved = JSON.parse(localStorage.getItem('edme.gradient')); } catch (e) { /* storage unavailable */ }
  if (saved && saved.length === 3) { GC = true; ['g0', 'g1', 'g2'].forEach((i, n) => { $(i).value = saved[n]; }); gcus(); } else gdef(); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!GC) gdef(); draw(); prof(); });

/* ---- selection ---- */
bl.onclick = balloonClick;
$('sdb').onclick = detailsClick;
$('sc').onclick = copySelection;
addEventListener('keydown', e => { if (e.key === 'Escape') { bl.style.display = 'none'; setSel(null); } });

/* ---- help ---- */
/* every dialog closes with its corner button, Esc, or a click outside it */
for (const b of dlg.querySelectorAll('button:not(.dx)')) b.onclick = () => dlg.close();
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.dx'); if (b) b.closest('dialog').close(); });
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => {
  const r = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
});
$('psd').addEventListener('close', () => { PS.cancel = true; });
hb.onclick = () => { dlg.showModal(); dlg.scrollTop = 0; };

/* ---- analysis tools ---- */
$('an').ontoggle = () => { for (const id of ['da', 'db']) { const e = $(id), cur = e.value; e.length = 0; if (id === 'db') e.add(new Option('number \u2192', '#')); [...pc[0].s.options].forEach(o => e.add(new Option(o.textContent, o.value))); if (cur) e.value = cur; } };
$('dadd').onclick = addPairField;
$('badd').onclick = () => { if (S.length) bitField(Math.max(0, +$('blo').value || 0), Math.max(1, +$('bw').value || 1)); };
$('bp').onchange = applyBitPattern;
$('bmap').onclick = bitMap;
$('btab').onclick = blockTable;
ad.onclick = analysisClick;
$('ala').onclick = applyAliases;

/* ---- polar view ---- */
pbt.onclick = () => polarOn(!PL.on);
$('pc0').onchange = choosePolarCentre;
['pcx', 'pcy', 'pcz'].forEach(id => { $(id).oninput = () => { $('pc0').value = 'c'; later('pc', draw, 300); }; });
['pp', 'pa', 'pr', 'pm'].forEach(id => { $(id).onchange = () => { PL.z = 1; PL.ox = 0; PL.oy = 0; draw(); }; });
$('pst').onclick = savePolarFields;
{
  const cp = $('cp'); let drag = null;
  cp.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ox: PL.ox, oy: PL.oy, moved: false }; try { cp.setPointerCapture(e.pointerId); } catch (err) { /* no active pointer */ } });
  cp.addEventListener('pointermove', e => {
    if (drag && (drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4)) { drag.moved = true; PL.ox = drag.ox + (e.clientX - drag.x) * DPR; PL.oy = drag.oy + (e.clientY - drag.y) * DPR; cp.style.cursor = 'grabbing'; draw(); return; }
    polarCursor(e); const L = pnear(e, 6); if (L.length) $('rd').textContent = desc(L[0]) + (L.length > 1 ? ` (+${L.length - 1} overlapping)` : '');
  });
  const release = () => { PL.panned = !!(drag && drag.moved); drag = null; cp.style.cursor = ''; setTimeout(() => { PL.panned = false; }, 0); };
  cp.addEventListener('pointerup', release); cp.addEventListener('pointercancel', release);
  cp.onclick = e => { if (PL.panned) return; const L = pnear(e, 8); setSel(L.length ? selOf(L[0]) : null); balloon(e, L); };
  cp.addEventListener('wheel', e => {
    e.preventDefault(); const r = cp.getBoundingClientRect(), px = (e.clientX - r.left) * DPR, py = (e.clientY - r.top) * DPR;
    const z0 = PL.z, z1 = Math.max(.2, Math.min(200, z0 * Math.exp(-e.deltaY * .0012))), k = z1 / z0, cx = cp.width / 2 + PL.ox, cy = cp.height / 2 + PL.oy;
    PL.ox = px - (px - cx) * k - cp.width / 2; PL.oy = py - (py - cy) * k - cp.height / 2; PL.z = z1; draw();
  }, { passive: false });
  cp.ondblclick = () => { PL.z = 1; PL.ox = 0; PL.oy = 0; draw(); };
}

/* ---- pattern scan ---- */
$('psb').onclick = psOpen;
for (const id of ['psmode', 'psmin', 'psmax', 'psone']) $(id).addEventListener('input', psPreview);
$('psrun').onclick = psRun;
$('pscan').onclick = () => { PS.cancel = true; };
$('psres').onclick = psClick;

/* ---- sharing ---- */
$('shb').onclick = openShare;
$('shx').onclick = () => $('shd').close();
$('shn').oninput = () => { clearTimeout(shTimer); shTimer = setTimeout(refreshCode, 300); };
$('shcc').onclick = () => copyText($('shc').value, 'Code');
$('shcl').onclick = () => copyText(viewLink(), 'Link');
$('shap').onclick = () => applyCode($('sha').value);
const hashView = () => { if (location.hash.startsWith('#v=')) applyCode(location.hash.slice(3)); };
addEventListener('hashchange', hashView);

/* ---- first paint ---- */
initLayout();
rs(); draw(); prof(); showSel();
hashView();

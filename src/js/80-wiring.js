/* 80-wiring.js: finds the elements defined in template.html and binds events to the module functions.
   No markup is created here. Order matters only where a later binding replaces an earlier one. */
const c3 = $('c3'), tb = $('tb'), g3 = $('g3'), dc = $('dc'), sv = $('sv'), bl = $('bl'), hb = $('hb'),
  dlg = $('help'), ad = $('ad'), pbt = $('pbt'), mlb = $('mlb'), svf = $('svf');
/** The three lower plots: x selector, y selector and canvas. */
const pc = [0, 1, 2].map(i => ({ s: $('px' + i), ys: $('py' + i), c: $('pcv' + i) }));
pc.forEach(o => Object.defineProperty(o.c, '_ym', { get: () => o.ys.value }));

/* ---- filter and display controls ---- */
const DISPLAY_ONLY = ['bs', 'mn', 'ps', 'ly', 'cm', 'cf'];   // these redraw without re-filtering
document.querySelectorAll('aside input:not(#fi):not(#la),aside select').forEach(el => {
  if (el.type === 'checkbox') return;
  const disp = DISPLAY_ONLY.includes(el.id);
  el.addEventListener('input', () => disp
    ? (draw(), ['cm', 'cf'].includes(el.id) && prof(), el.id === 'ps' && (clearTimeout(PT), PT = setTimeout(prof, 300)))
    : update());
});
$('ff').onchange = addFieldFilter;
$('bd').onchange = e => { const [lo, hi] = (e.target.value || ',').split(','); $('ml').value = lo || ''; $('mh').value = hi || ''; update(); };
$('bg').oninput = bands;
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
  b.onclick = () => { anchor(); [Y.a, Y.b] = b.dataset.v.split(',').map(Number); draw(); };
  b.addEventListener('click', () => polarOn(false));
});
$('gi').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { GI = i; draw(); }; i.src = r.result; }; r.readAsDataURL(f); };
$('ge').oninput = $('gs').onchange = draw;
$('gr').oninput = () => { draw(); pcomp(); };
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
dlg.querySelector('button').onclick = () => dlg.close();
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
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
['pcx', 'pcy', 'pcz'].forEach(id => { $(id).oninput = () => { $('pc0').value = 'c'; draw(); }; });
['pp', 'pa', 'pr', 'pm'].forEach(id => { $(id).onchange = () => { PL.z = 1; draw(); }; });
$('pst').onclick = savePolarFields;
$('cp').onpointermove = e => { const L = pnear(e, 6); if (L.length) $('rd').textContent = desc(L[0]) + (L.length > 1 ? ` (+${L.length - 1} overlapping)` : ''); };
$('cp').onclick = e => { const L = pnear(e, 8); setSel(L.length ? selOf(L[0]) : null); balloon(e, L); };
$('cp').addEventListener('wheel', e => { e.preventDefault(); PL.z = Math.max(.2, Math.min(200, PL.z * Math.exp(-e.deltaY * .0012))); draw(); }, { passive: false });
$('cp').ondblclick = () => { PL.z = 1; draw(); };

/* ---- pattern scan ---- */
$('psb').onclick = () => { $('psd').showModal(); };
$('psclose').onclick = () => { PS.cancel = true; $('psd').close(); };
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

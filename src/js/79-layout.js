/* 79-layout.js: the left panel can be resized (drag the divider) and hidden. The choice is remembered
   in this browser. Canvases redraw through their resize observers; the camera is left as it is. */
const LAYOUT_KEY = 'edme.layout', SIDE_DEFAULT = 320, SIDE_MIN = 240;
const sideMax = () => Math.max(SIDE_MIN + 40, Math.min(760, innerWidth * .6));
const sideWidth = () => parseInt($('app').style.getPropertyValue('--side'), 10) || SIDE_DEFAULT;
const PLOTS_MIN = 90, plotsMax = () => Math.max(PLOTS_MIN + 40, document.querySelector('main').clientHeight - 260);
const plotsHeight = () => parseInt($('app').style.getPropertyValue('--plots'), 10) || 0;
function setPlots(px, restoring) { if (!px) $('app').style.removeProperty('--plots'); else $('app').style.setProperty('--plots', Math.round(Math.max(PLOTS_MIN, restoring ? px : Math.min(plotsMax(), px))) + 'px'); }   // CSS max-height keeps room for the 3D view
function saveLayout() {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify({ w: sideWidth(), off: $('app').classList.contains('off'), p: plotsHeight() || null })); } catch (e) { /* storage unavailable */ }
}
function setSide(px) {
  const w = Math.round(Math.max(SIDE_MIN, Math.min(sideMax(), px))), s = $('split');
  $('app').style.setProperty('--side', w + 'px');
  s.setAttribute('aria-valuenow', w); s.setAttribute('aria-valuemin', SIDE_MIN); s.setAttribute('aria-valuemax', Math.round(sideMax()));
}
function setPanelHidden(off) { $('app').classList.toggle('off', off); $('sidetog').setAttribute('aria-pressed', String(!off)); }
function initLayout() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LAYOUT_KEY)); } catch (e) { /* storage unavailable */ }
  setSide(saved && saved.w || SIDE_DEFAULT);
  setPanelHidden(!!(saved && saved.off));
  setPlots(saved && saved.p, true);
  const s = $('split');
  const move = ev => setSide(ev.clientX - grabLeft - 7);
  const release = () => { s.removeEventListener('pointermove', move); s.classList.remove('drag'); saveLayout(); };
  let grabLeft = 0;
  s.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { s.setPointerCapture(e.pointerId); } catch (err) { /* no active pointer (synthetic event) */ }
    s.classList.add('drag');
    grabLeft = document.querySelector('aside').getBoundingClientRect().left;
    s.addEventListener('pointermove', move);
  });
  s.addEventListener('pointerup', release);
  s.addEventListener('pointercancel', release);
  s.ondblclick = () => { setSide(SIDE_DEFAULT); saveLayout(); };
  s.onkeydown = e => {
    const step = e.shiftKey ? 64 : 16;
    if (e.key === 'ArrowLeft') setSide(sideWidth() - step); else if (e.key === 'ArrowRight') setSide(sideWidth() + step);
    else if (e.key === 'Home') setSide(SIDE_DEFAULT); else return;
    e.preventDefault(); saveLayout();
  };
  $('sidetog').onclick = () => { setPanelHidden(!$('app').classList.contains('off')); saveLayout(); };
  const v = $('vsplit');
  const vmove = ev => setPlots(document.getElementById('g3').getBoundingClientRect().bottom - ev.clientY - 5);
  const vrelease = () => { v.removeEventListener('pointermove', vmove); v.classList.remove('drag'); saveLayout(); };
  v.addEventListener('pointerdown', e => { e.preventDefault(); try { v.setPointerCapture(e.pointerId); } catch (err) { /* no active pointer */ } v.classList.add('drag'); v.addEventListener('pointermove', vmove); });
  v.addEventListener('pointerup', vrelease); v.addEventListener('pointercancel', vrelease);
  v.ondblclick = () => { setPlots(0); saveLayout(); };
  v.onkeydown = e => {
    const step = e.shiftKey ? 64 : 16, cur = plotsHeight() || document.getElementById('g3').getBoundingClientRect().height;
    if (e.key === 'ArrowUp') setPlots(cur + step); else if (e.key === 'ArrowDown') setPlots(cur - step); else if (e.key === 'Home') setPlots(0); else return;
    e.preventDefault(); saveLayout();
  };
}

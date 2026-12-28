/* 79-layout.js: the left panel can be resized (drag the divider) and hidden. The choice is remembered
   in this browser. Canvases redraw through their resize observers; the camera is left as it is. */
const LAYOUT_KEY = 'edme.layout', SIDE_DEFAULT = 320, SIDE_MIN = 240;
const sideMax = () => Math.max(SIDE_MIN + 40, Math.min(760, innerWidth * .6));
const sideWidth = () => parseInt($('app').style.getPropertyValue('--side'), 10) || SIDE_DEFAULT;
function saveLayout() {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify({ w: sideWidth(), off: $('app').classList.contains('off') })); } catch (e) { /* storage unavailable */ }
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
}
